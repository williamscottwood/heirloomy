-- "Let them know": an heirloom's owner emails the person named in its wish an
-- invitation to see that one heirloom (never the rest of the album). Sending
-- goes through the send-invite Edge Function, the only caller of
-- create_entry_invite and log_email; the person accepts with accept_entry_invite.

-- ---------------------------------------------------------------------------
-- Invites: at most one per heirloom. "Stop sharing" deletes the row, which
-- also ends the person's access.
-- ---------------------------------------------------------------------------
create table public.entry_invites (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null unique references public.entries (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  -- 64 random hex characters. Only ever in the email: owners can't read it.
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  -- How the person knows the owner, e.g. "Grandma Rose".
  owner_name text not null check (char_length(owner_name) between 1 and 80),
  recipient_name text not null check (char_length(recipient_name) between 1 and 80),
  email text not null check (char_length(email) between 3 and 254),
  -- Who the wish named when this was sent. If the owner later names someone
  -- else, this person no longer sees the wish (can_view_wish).
  wish_recipient text not null,
  -- Null until the email provider has taken the email.
  sent_at timestamptz,
  expires_at timestamptz not null default now() + interval '30 days',
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create index entry_invites_owner_idx on public.entry_invites (owner_id);
create index entry_invites_accepted_by_idx on public.entry_invites (accepted_by);

alter table public.entry_invites enable row level security;

revoke all on table public.entry_invites from anon, authenticated;
grant select (id, entry_id, owner_id, owner_name, recipient_name, email, wish_recipient,
  sent_at, expires_at, accepted_at, created_at) on table public.entry_invites to authenticated;
grant delete on table public.entry_invites to authenticated;

create policy "entry_invites_select_own"
  on public.entry_invites for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "entry_invites_delete_own"
  on public.entry_invites for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------------
-- Every email sent for a user (to limit them), and addresses that asked for
-- no more. Addresses are kept only as a hash. No one reads these directly.
-- ---------------------------------------------------------------------------
create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  recipient_hash text not null,
  -- In the email's "don't email me again" link.
  stop_token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

create index email_log_created_idx on public.email_log (created_at);

create table public.email_stops (
  recipient_hash text primary key,
  created_at timestamptz not null default now()
);

alter table public.email_log enable row level security;
alter table public.email_stops enable row level security;
revoke all on table public.email_log, public.email_stops from anon, authenticated;

create function public.email_hash(address text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(lower(btrim(address)), 'UTF8')), 'hex');
$$;

revoke all on function public.email_hash(text) from public, anon, authenticated;

-- Counts an email against the limits and returns its stop token. Raises
-- P0001 with a message that is safe to show the user.
create function public.log_email(for_user uuid, to_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  hash text := public.email_hash(to_email);
  result text;
begin
  -- One at a time, so two requests can't both take the last place.
  perform pg_advisory_xact_lock(hashtext('heirloomy.email_log'));
  if exists (select 1 from public.email_stops where recipient_hash = hash) then
    raise exception 'This person has asked not to get emails from Heirloomy.';
  end if;
  if (select count(*) from public.email_log
      where user_id = for_user and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You''ve sent 10 emails today, the most allowed. Try again tomorrow.';
  end if;
  -- Below the email provider's free limit of 100 a day.
  if (select count(*) from public.email_log
      where created_at > now() - interval '1 day') >= 80 then
    raise exception 'Heirloomy can''t send any more emails today. Try again tomorrow.';
  end if;
  insert into public.email_log (user_id, recipient_hash) values (for_user, hash)
    returning stop_token into result;
  return result;
end;
$$;

revoke all on function public.log_email(uuid, text) from public, anon, authenticated;
grant execute on function public.log_email(uuid, text) to service_role;

-- The "don't email me again" button. Works signed out: the token is the proof.
create function public.stop_emails(token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  hash text;
begin
  select l.recipient_hash into hash from public.email_log l where l.stop_token = token;
  if hash is null then
    return false;
  end if;
  insert into public.email_stops (recipient_hash) values (hash) on conflict do nothing;
  return true;
end;
$$;

revoke all on function public.stop_emails(text) from public;
grant execute on function public.stop_emails(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Making an invite (send-invite only). Checks the heirloom is the user's and
-- its wish names someone, and counts the email.
-- ---------------------------------------------------------------------------
create function public.create_entry_invite(
  for_user uuid,
  for_entry uuid,
  to_email text,
  from_name text,
  to_name text
)
returns table (invite_id uuid, invite_token text, stop_token text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  named text;
  stop text;
begin
  -- Locks the heirloom, so two sends at once can't both make an invite.
  perform 1 from public.entries e where e.id = for_entry and e.user_id = for_user for update;
  if not found then
    raise exception 'That heirloom no longer exists.';
  end if;
  select w.recipient into named from public.entry_wishes w
    where w.entry_id = for_entry and w.action in ('pass_on', 'keep_in_family');
  if named is null then
    raise exception 'Add a wish that names someone first.';
  end if;
  -- One that was never sent, or ran out unused, makes way for a new one.
  delete from public.entry_invites i
    where i.entry_id = for_entry and i.accepted_at is null
      and (i.sent_at is null or i.expires_at < now());
  if exists (select 1 from public.entry_invites i where i.entry_id = for_entry) then
    raise exception 'This heirloom is already shared with someone. Stop sharing it first.';
  end if;
  stop := public.log_email(for_user, to_email);
  return query
    insert into public.entry_invites (entry_id, owner_id, owner_name, recipient_name, email, wish_recipient)
    values (for_entry, for_user, from_name, to_name, lower(btrim(to_email)), named)
    returning id, token, stop;
end;
$$;

revoke all on function public.create_entry_invite(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.create_entry_invite(uuid, uuid, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Opening the link. status: valid, viewer (already accepted by the caller),
-- own, used, expired; no row if unknown. entry_id only once it may be seen.
-- ---------------------------------------------------------------------------
create function public.get_entry_invite(invite_token text)
returns table (owner_name text, status text, entry_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.owner_name,
    case
      when i.owner_id = (select auth.uid()) then 'own'
      when i.accepted_by = (select auth.uid()) then 'viewer'
      when i.accepted_at is not null then 'used'
      when i.expires_at < now() then 'expired'
      else 'valid'
    end,
    case when (select auth.uid()) in (i.owner_id, i.accepted_by) then i.entry_id end
  from public.entry_invites i
  where i.token = invite_token;
$$;

revoke all on function public.get_entry_invite(text) from public, anon;
grant execute on function public.get_entry_invite(text) to authenticated;

create function public.accept_entry_invite(invite_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite public.entry_invites;
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Sign in first, then open the link again.';
  end if;
  select * into invite from public.entry_invites where token = invite_token for update;
  if not found then
    raise exception 'This link isn''t valid any more. Ask for a new one.';
  end if;
  if invite.owner_id = me or invite.accepted_by = me then
    return invite.entry_id;
  end if;
  if invite.accepted_at is not null then
    raise exception 'This link has already been used. Ask for a new one.';
  end if;
  if invite.expires_at < now() then
    raise exception 'This link has expired. Ask for a new one.';
  end if;
  update public.entry_invites set accepted_by = me, accepted_at = now() where id = invite.id;
  return invite.entry_id;
end;
$$;

revoke all on function public.accept_entry_invite(text) from public, anon;
grant execute on function public.accept_entry_invite(text) to authenticated;

-- Heirlooms shared one by one with the caller, for their home screen.
create function public.shared_heirlooms()
returns table (entry_id uuid, title text, owner_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select i.entry_id, e.title, i.owner_name
  from public.entry_invites i
  join public.entries e on e.id = i.entry_id
  where i.accepted_by = (select auth.uid())
  order by i.accepted_at desc;
$$;

revoke all on function public.shared_heirlooms() from public, anon;
grant execute on function public.shared_heirlooms() to authenticated;

-- ---------------------------------------------------------------------------
-- What the person may read: that heirloom, its recordings, extra photos and
-- files, and the wish while it still names them. Read-only.
-- ---------------------------------------------------------------------------
create function public.can_view_entry(for_entry uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.entry_invites i
    where i.entry_id = for_entry and i.accepted_by = (select auth.uid())
  );
$$;

create function public.can_view_wish(for_entry uuid, wish_action text, wish_recipient text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select wish_action in ('pass_on', 'keep_in_family') and exists (
    select 1 from public.entry_invites i
    where i.entry_id = for_entry
      and i.accepted_by = (select auth.uid())
      and i.wish_recipient = can_view_wish.wish_recipient
  );
$$;

-- A file counts only if the heirloom uses it and it is in the owner's own
-- folder, so pointing an entry at someone else's file reveals nothing.
create function public.can_view_entry_file(bucket text, object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.entry_invites i
    join public.entries e on e.id = i.entry_id
    where i.accepted_by = (select auth.uid())
      and split_part(object_name, '/', 1) = e.user_id::text
      and case bucket
        when 'entry-photos' then e.image_path = object_name or exists (
          select 1 from public.entry_photos p where p.entry_id = e.id and p.image_path = object_name)
        when 'entry-audio' then exists (
          select 1 from public.entry_recordings r where r.entry_id = e.id and r.audio_path = object_name)
        else false
      end
  );
$$;

revoke all on function public.can_view_entry(uuid) from public, anon;
revoke all on function public.can_view_wish(uuid, text, text) from public, anon;
revoke all on function public.can_view_entry_file(text, text) from public, anon;
grant execute on function public.can_view_entry(uuid) to authenticated;
grant execute on function public.can_view_wish(uuid, text, text) to authenticated;
grant execute on function public.can_view_entry_file(text, text) to authenticated;

create policy "entries_select_invited"
  on public.entries for select
  to authenticated
  using (public.can_view_entry(id));

create policy "entry_recordings_select_invited"
  on public.entry_recordings for select
  to authenticated
  using (public.can_view_entry(entry_id));

create policy "entry_photos_rows_select_invited"
  on public.entry_photos for select
  to authenticated
  using (public.can_view_entry(entry_id));

create policy "entry_wishes_select_invited"
  on public.entry_wishes for select
  to authenticated
  using (public.can_view_wish(entry_id, action, recipient));

create policy "entry_files_select_invited"
  on storage.objects for select
  to authenticated
  using (bucket_id in ('entry-photos', 'entry-audio') and public.can_view_entry_file(bucket_id, name));
