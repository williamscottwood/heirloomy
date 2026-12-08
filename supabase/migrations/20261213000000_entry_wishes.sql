-- Keepsake wishes: what should happen to an heirloom one day, and who should
-- have it. At most one per entry. A table of its own (not more columns on
-- entries) so that family sharing can later let relatives see an entry
-- without automatically seeing its wish. For now only the owner can.

create table public.entry_wishes (
  entry_id uuid primary key
    references public.entries (id) on delete cascade,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  action text not null
    check (action in ('pass_on', 'keep_in_family', 'donate', 'other')),
  recipient text
    check (recipient is null or char_length(recipient) between 1 and 120),
  note text
    check (note is null or char_length(note) between 1 and 500),
  updated_at timestamptz not null default now()
);

create index entry_wishes_user_idx on public.entry_wishes (user_id);

-- ---------------------------------------------------------------------------
-- Row level security: only the owner sees or changes a wish, and only on
-- their own entries.
-- ---------------------------------------------------------------------------
alter table public.entry_wishes enable row level security;

create policy "entry_wishes_select_own"
  on public.entry_wishes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "entry_wishes_insert_own"
  on public.entry_wishes for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.entries e
      where e.id = entry_id and e.user_id = (select auth.uid())
    )
  );

create policy "entry_wishes_update_own"
  on public.entry_wishes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "entry_wishes_delete_own"
  on public.entry_wishes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Search also finds entries by who they're wished to. The function runs with
-- the caller's rights, so only the user's own wishes are ever matched.
-- Otherwise the same as 20261212000000_recording_speaker.
-- ---------------------------------------------------------------------------
create or replace function public.search_entries(search text)
returns setof public.entries
language sql
stable
set search_path = ''
as $$
  with words as (
    select
      starts_with(token, '-') as excluded,
      btrim(ltrim(token, '-'), '"''.,;:!?()') as word
    from regexp_split_to_table(btrim(coalesce(search, '')), '\s+') as token
  ),
  terms as (
    select
      excluded,
      replace(replace(replace(word, '\', '\\'), '%', '\%'), '_', '\_') as pattern
    from words
    where word <> '' and lower(word) <> 'or'
  ),
  entries_text as (
    select
      e,
      coalesce(e.title, '') || ' ' || e.description || ' ' || coalesce(e.original_owner, '')
        || ' ' || coalesce(e.era, '') || ' ' || coalesce(e.origin, '') || ' '
        || coalesce(
             (select string_agg(r.speaker, ' ') from public.entry_recordings r
              where r.entry_id = e.id and r.speaker is not null),
             ''
           ) || ' '
        || coalesce((select w.recipient from public.entry_wishes w where w.entry_id = e.id), '')
        as all_text
    from public.entries e
  )
  select (x.e).*
  from entries_text x
  where (
      (x.e).search_tsv @@ websearch_to_tsquery('english', search)
      or (
        exists (select 1 from terms where not excluded)
        and not exists (
          select 1 from terms t
          where not t.excluded
            and x.all_text not ilike '%' || t.pattern || '%'
        )
      )
    )
    and not exists (
      select 1 from terms t
      where t.excluded
        and x.all_text ilike '%' || t.pattern || '%'
    );
$$;
