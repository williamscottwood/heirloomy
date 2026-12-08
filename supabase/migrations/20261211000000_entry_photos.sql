-- Extra photos for an entry (a maker's mark, the back of a frame...). The
-- main photo stays on entries.image_path; these are shown under it, in
-- `position` order. Files live in the private `entry-photos` bucket under
-- <user_id>/<entry_id>/<file>.jpg, which the existing storage policies
-- already allow (the first folder must be the user's own id).

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table public.entry_photos (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null
    references public.entries (id) on delete cascade,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  image_path text not null,
  caption text
    check (caption is null or char_length(caption) between 1 and 80),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index entry_photos_entry_idx
  on public.entry_photos (entry_id, position);

-- ---------------------------------------------------------------------------
-- At most 8 extra photos per entry, enforced here rather than trusting the
-- apps. The count only sees the user's own rows (RLS), which is all an entry
-- can have.
-- ---------------------------------------------------------------------------
create function public.entry_photos_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.entry_photos where entry_id = new.entry_id) >= 8 then
    raise exception 'An entry can have at most 8 extra photos.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger entry_photos_limit
  before insert on public.entry_photos
  for each row execute function public.entry_photos_limit();

-- ---------------------------------------------------------------------------
-- Row level security: users can only touch their own photos, attached to
-- their own entries, with files inside their own storage folder.
-- ---------------------------------------------------------------------------
alter table public.entry_photos enable row level security;

create policy "entry_photos_rows_select_own"
  on public.entry_photos for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "entry_photos_rows_insert_own"
  on public.entry_photos for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and image_path like (select auth.uid())::text || '/%'
    and exists (
      select 1 from public.entries e
      where e.id = entry_id and e.user_id = (select auth.uid())
    )
  );

-- Updates are for captions; the path must stay in the user's own folder.
create policy "entry_photos_rows_update_own"
  on public.entry_photos for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and image_path like (select auth.uid())::text || '/%'
  );

create policy "entry_photos_rows_delete_own"
  on public.entry_photos for delete
  to authenticated
  using ((select auth.uid()) = user_id);
