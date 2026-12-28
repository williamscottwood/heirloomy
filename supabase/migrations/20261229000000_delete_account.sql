-- "Delete my account". The delete-account Edge Function checks the password,
-- removes the files these rules list, clears the rows that would otherwise
-- keep a trace, then deletes the sign-in; everything else goes with it
-- (foreign keys to auth.users: on delete cascade).
-- Kept on purpose: email_log (user_id becomes null; addresses are hashes) and
-- email_stops, which must outlast the account to work.

-- ---------------------------------------------------------------------------
-- What will go, as counts, for the page that asks "are you sure?".
-- ---------------------------------------------------------------------------
create function public.account_summary()
returns table (
  heirlooms bigint,
  photos bigint,
  recordings bigint,
  family_memories bigint,
  memories_elsewhere bigint,
  people_losing_access bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.entries e where e.user_id = me.id),
    (select count(*) from public.entries e where e.user_id = me.id)
      + (select count(*) from public.entry_photos p where p.user_id = me.id),
    (select count(*) from public.entry_recordings r where r.user_id = me.id and r.added_by = me.id),
    -- Relatives' recordings on my heirlooms, and mine on theirs.
    (select count(*) from public.entry_recordings r where r.user_id = me.id and r.added_by <> me.id),
    (select count(*) from public.entry_recordings r where r.added_by = me.id and r.user_id <> me.id),
    (select count(*) from (
      select m.member_id from public.album_members m where m.owner_id = me.id
      union
      select i.accepted_by from public.entry_invites i where i.owner_id = me.id and i.accepted_by is not null
    ) people)
  from (select (select auth.uid()) as id) me
  where me.id is not null;
$$;

revoke all on function public.account_summary() from public, anon;
grant execute on function public.account_summary() to authenticated;

-- ---------------------------------------------------------------------------
-- The next files to remove: everything in the person's own folders (relatives'
-- memories included), and what they uploaded to other people's. Goes by who
-- uploaded a file, never by the paths in entry_recordings: a relative could
-- have pointed a memory at one of the owner's own recordings.
-- ---------------------------------------------------------------------------
create function public.account_files(for_user uuid)
returns table (bucket text, path text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where o.bucket_id in ('entry-photos', 'entry-audio')
    and (split_part(o.name, '/', 1) = for_user::text or o.owner_id = for_user::text)
  order by o.bucket_id, o.name
  limit 500;
$$;

revoke all on function public.account_files(uuid) from public, anon, authenticated;
grant execute on function public.account_files(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Other people's invitations that hold this person's name or email address.
-- Deleting the account alone would only blank who accepted them.
-- ---------------------------------------------------------------------------
create function public.clear_account_traces(for_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.entry_invites i
  where i.accepted_by = for_user
    or i.email = (select lower(btrim(u.email)) from auth.users u where u.id = for_user);
  delete from public.album_invites i where i.accepted_by = for_user;
$$;

revoke all on function public.clear_account_traces(uuid) from public, anon, authenticated;
grant execute on function public.clear_account_traces(uuid) to service_role;
