-- Family memories: relatives an album is shared with can add their own voice
-- recordings to the owner's heirlooms. Such a recording belongs to the
-- album (user_id = the owner, files in the owner's folder, so the owner's
-- clean-up keeps working) and records who made it in added_by. Its words
-- are kept in transcript (the owner's own words go in the description).

alter table public.entry_recordings
  add column added_by uuid references auth.users (id) on delete cascade,
  add column transcript text
    check (transcript is null or char_length(transcript) between 1 and 2000);

-- Every existing recording was made by the album owner.
update public.entry_recordings set added_by = user_id where added_by is null;

alter table public.entry_recordings
  alter column added_by set default auth.uid(),
  alter column added_by set not null;

create index entry_recordings_added_by_idx on public.entry_recordings (added_by);

-- ---------------------------------------------------------------------------
-- The owner's own inserts must say they made them (no pretending a relative
-- did). Otherwise the same as before.
-- ---------------------------------------------------------------------------
drop policy "entry_recordings_insert_own" on public.entry_recordings;

create policy "entry_recordings_insert_own"
  on public.entry_recordings for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and added_by = (select auth.uid())
    and audio_path like (select auth.uid())::text || '/%'
    and exists (
      select 1 from public.entries e
      where e.id = entry_id and e.user_id = (select auth.uid())
    )
  );

-- A member adds a memory to an heirloom of an album shared with them. The
-- file must sit in that heirloom's folder of the owner's album.
create policy "entry_recordings_insert_family"
  on public.entry_recordings for insert
  to authenticated
  with check (
    added_by = (select auth.uid())
    and user_id <> (select auth.uid())
    and public.can_view_album(user_id)
    and exists (
      select 1 from public.entries e
      where e.id = entry_id and e.user_id = entry_recordings.user_id
    )
    and audio_path like user_id::text || '/' || entry_id::text || '/%'
  );

-- Members can take back their own memories (the owner can already delete
-- any recording on their heirlooms) and change who is telling them.
create policy "entry_recordings_delete_added_by"
  on public.entry_recordings for delete
  to authenticated
  using (added_by = (select auth.uid()));

create policy "entry_recordings_update_speaker_added_by"
  on public.entry_recordings for update
  to authenticated
  using (added_by = (select auth.uid()))
  with check (added_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- At most 10 memories per relative per heirloom (the owner's own takes
-- aren't limited here).
-- ---------------------------------------------------------------------------
create function public.family_memories_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.added_by <> new.user_id and (
    select count(*) from public.entry_recordings
    where entry_id = new.entry_id and added_by = new.added_by
  ) >= 10 then
    raise exception 'You can add up to 10 memories to one heirloom.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger family_memories_limit
  before insert on public.entry_recordings
  for each row execute function public.family_memories_limit();

-- ---------------------------------------------------------------------------
-- Files: a member may upload into <owner_id>/<entry_id>/ when that heirloom
-- is in an album shared with them, and delete files they uploaded.
-- ---------------------------------------------------------------------------
create function public.can_add_family_memory_file(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and (storage.foldername(object_name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then exists (
      select 1
      from public.entries e
      join public.album_members m on m.owner_id = e.user_id
      where e.id = ((storage.foldername(object_name))[2])::uuid
        and e.user_id = ((storage.foldername(object_name))[1])::uuid
        and m.member_id = (select auth.uid())
    )
    else false
  end;
$$;

revoke all on function public.can_add_family_memory_file(text) from public, anon;
grant execute on function public.can_add_family_memory_file(text) to authenticated;

create policy "entry_audio_insert_family"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'entry-audio' and public.can_add_family_memory_file(name));

create policy "entry_audio_delete_uploader"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'entry-audio' and owner_id = (select auth.uid())::text);
