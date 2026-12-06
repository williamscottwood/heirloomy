-- Initial schema: entries table, row level security, private photo bucket.
-- Place in: supabase/migrations/20261206000000_init_entries.sql
-- Storage path convention: <user_id>/<filename>

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  image_path text not null,
  description text not null default '',
  source text not null default 'typed'
    check (source in ('typed', 'voice')),
  created_at timestamptz not null default now(),
  -- Full-text search over descriptions
  description_tsv tsvector
    generated always as (to_tsvector('english', coalesce(description, ''))) stored
);

create index entries_user_created_idx
  on public.entries (user_id, created_at desc);

create index entries_description_tsv_idx
  on public.entries using gin (description_tsv);

-- ---------------------------------------------------------------------------
-- Row level security: users can only touch their own rows
-- ---------------------------------------------------------------------------
alter table public.entries enable row level security;

create policy "entries_select_own"
  on public.entries for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- image_path must live inside the user's own storage folder
create policy "entries_insert_own"
  on public.entries for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and image_path like (select auth.uid())::text || '/%'
  );

create policy "entries_update_own"
  on public.entries for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and image_path like (select auth.uid())::text || '/%'
  );

create policy "entries_delete_own"
  on public.entries for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Storage: private bucket for photos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'entry-photos',
  'entry-photos',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;

-- Users can only access files inside a folder named after their user id
create policy "entry_photos_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'entry-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "entry_photos_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'entry-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "entry_photos_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'entry-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'entry-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "entry_photos_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'entry-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
