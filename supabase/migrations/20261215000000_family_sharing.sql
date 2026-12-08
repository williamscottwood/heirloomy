-- Family sharing, view-only. An album owner makes an invite link (a random
-- token) and sends it themselves; a signed-in relative accepts it through
-- accept_album_invite, which adds them to album_members. Members can READ
-- the owner's entries, recordings, extra photos and files, and wishes the
-- owner marked "family can see". Nothing lets a member change anything.

-- ---------------------------------------------------------------------------
-- Invites
-- ---------------------------------------------------------------------------
create table public.album_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  -- 64 hex characters from two random UUIDs (gen_random_uuid uses a strong
  -- random source). Only the owner can read it (to copy the link again).
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  -- How the family knows the owner, e.g. "Grandma Rose".
  owner_name text not null check (char_length(owner_name) between 1 and 80),
  -- Who it's for, just for the owner's list (optional).
  invitee_name text check (invitee_name is null or char_length(invitee_name) between 1 and 80),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create index album_invites_owner_idx on public.album_invites (owner_id, created_at desc);

alter table public.album_invites enable row level security;

create policy "album_invites_select_own"
  on public.album_invites for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "album_invites_insert_own"
  on public.album_invites for insert
  to authenticated
  with check ((select auth.uid()) = owner_id and accepted_by is null and accepted_at is null);

-- Cancelling an invite deletes it. No updates: accepting goes through
-- accept_album_invite below.
create policy "album_invites_delete_own"
  on public.album_invites for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------------
-- Members: who can view whose album
-- ---------------------------------------------------------------------------
create table public.album_members (
  owner_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references auth.users (id) on delete cascade,
  -- Copied from the invite: what the member sees ("Grandma Rose's album").
  owner_name text not null check (char_length(owner_name) between 1 and 80),
  -- For the owner's list: the invite's "who it's for", and the email the
  -- relative signed in with.
  member_name text check (member_name is null or char_length(member_name) between 1 and 80),
  member_email text,
  created_at timestamptz not null default now(),
  primary key (owner_id, member_id),
  check (owner_id <> member_id)
);

create index album_members_member_idx on public.album_members (member_id);

alter table public.album_members enable row level security;

-- Both sides can see the membership; the owner can remove it and the member
-- can leave. Rows are only added by accept_album_invite.
create policy "album_members_select_own"
  on public.album_members for select
  to authenticated
  using ((select auth.uid()) in (owner_id, member_id));

create policy "album_members_delete_own"
  on public.album_members for delete
  to authenticated
  using ((select auth.uid()) in (owner_id, member_id));

-- ---------------------------------------------------------------------------
-- Is the signed-in user a member of this owner's album? Security definer so
-- policies on other tables can ask without running into album_members' own
-- policies; it only ever answers for the caller.
-- ---------------------------------------------------------------------------
create function public.can_view_album(album_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.album_members m
    where m.owner_id = album_owner and m.member_id = (select auth.uid())
  );
$$;

revoke all on function public.can_view_album(uuid) from public, anon;
grant execute on function public.can_view_album(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Looking at an invite before accepting it: the owner's name and whether it
-- can still be used. Never returns the owner's id or anything else.
-- status: valid, member (already a member), own, used, expired; no row if
-- the token is unknown.
-- ---------------------------------------------------------------------------
create function public.get_album_invite(invite_token text)
returns table (owner_name text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.owner_name,
    case
      when i.owner_id = (select auth.uid()) then 'own'
      when exists (
        select 1 from public.album_members m
        where m.owner_id = i.owner_id and m.member_id = (select auth.uid())
      ) then 'member'
      when i.accepted_at is not null then 'used'
      when i.expires_at < now() then 'expired'
      else 'valid'
    end
  from public.album_invites i
  where i.token = invite_token;
$$;

revoke all on function public.get_album_invite(text) from public, anon;
grant execute on function public.get_album_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Accepting an invite: checks it, adds the caller as a member, and marks it
-- used. Returns the album owner's id. Errors carry messages safe to show.
-- ---------------------------------------------------------------------------
create function public.accept_album_invite(invite_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite public.album_invites;
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Sign in first, then open the link again.';
  end if;

  select * into invite from public.album_invites where token = invite_token for update;
  if not found then
    raise exception 'This invite link isn''t valid. Ask for a new one.';
  end if;
  if invite.owner_id = me then
    raise exception 'This invite is for your own album. Send the link to a relative instead.';
  end if;
  if exists (select 1 from public.album_members where owner_id = invite.owner_id and member_id = me) then
    return invite.owner_id; -- already a member: nothing to do, link stays unused
  end if;
  if invite.accepted_at is not null then
    raise exception 'This invite link has already been used. Ask for a new one.';
  end if;
  if invite.expires_at < now() then
    raise exception 'This invite link has expired. Ask for a new one.';
  end if;

  insert into public.album_members (owner_id, member_id, owner_name, member_name, member_email)
  values (
    invite.owner_id,
    me,
    invite.owner_name,
    invite.invitee_name,
    (select u.email from auth.users u where u.id = me)
  );
  update public.album_invites set accepted_by = me, accepted_at = now() where id = invite.id;
  return invite.owner_id;
end;
$$;

revoke all on function public.accept_album_invite(text) from public, anon;
grant execute on function public.accept_album_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Wishes: hidden from family unless the owner says otherwise, per wish.
-- ---------------------------------------------------------------------------
alter table public.entry_wishes
  add column family_can_see boolean not null default false;

-- ---------------------------------------------------------------------------
-- Members can read (never change) the owner's things. These add to the
-- existing "own" policies (policies of the same kind are OR'd together).
-- ---------------------------------------------------------------------------
create policy "entries_select_family"
  on public.entries for select
  to authenticated
  using (public.can_view_album(user_id));

create policy "entry_recordings_select_family"
  on public.entry_recordings for select
  to authenticated
  using (public.can_view_album(user_id));

create policy "entry_photos_rows_select_family"
  on public.entry_photos for select
  to authenticated
  using (public.can_view_album(user_id));

create policy "entry_wishes_select_family"
  on public.entry_wishes for select
  to authenticated
  using (family_can_see and public.can_view_album(user_id));

-- Files: the first folder is the owner's id. Only a well-formed id is cast,
-- so an odd folder name can't make the check fail.
create policy "album_files_select_family"
  on storage.objects for select
  to authenticated
  using (
    bucket_id in ('entry-photos', 'entry-audio')
    and case
      when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then public.can_view_album(((storage.foldername(name))[1])::uuid)
      else false
    end
  );
