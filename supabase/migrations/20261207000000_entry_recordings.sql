-- Voice recordings saved with an entry. An entry can have several (one per
-- take); they play back in `position` order. Audio files live in the private
-- `entry-audio` bucket under <user_id>/..., like photos.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table public.entry_recordings (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null
    references public.entries (id) on delete cascade,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  audio_path text not null,
  duration_ms integer not null default 0 check (duration_ms >= 0),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index entry_recordings_entry_idx
  on public.entry_recordings (entry_id, position);

-- ---------------------------------------------------------------------------
-- Row level security: users can only touch their own recordings, attached to
-- their own entries, with files inside their own storage folder.
-- ---------------------------------------------------------------------------
alter table public.entry_recordings enable row level security;

create policy "entry_recordings_select_own"
  on public.entry_recordings for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "entry_recordings_insert_own"
  on public.entry_recordings for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and audio_path like (select auth.uid())::text || '/%'
    and exists (
      select 1 from public.entries e
      where e.id = entry_id and e.user_id = (select auth.uid())
    )
  );

-- No update policy: recordings are added or deleted, never edited.

create policy "entry_recordings_delete_own"
  on public.entry_recordings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Storage: private bucket for audio
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'entry-audio',
  'entry-audio',
  false,
  5242880, -- 5 MB; a 2-minute mono clip is about 1 MB
  array['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac', 'audio/mpeg', 'audio/webm']
)
on conflict (id) do nothing;

create policy "entry_audio_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'entry-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "entry_audio_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'entry-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "entry_audio_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'entry-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
