-- Who is telling the story in each recording ("Aunt Mary"). Optional: null
-- when not given.

alter table public.entry_recordings
  add column speaker text
    check (speaker is null or char_length(speaker) between 1 and 80);

-- Recordings could only be added or deleted. Now the speaker's name can be
-- changed afterwards, and nothing else: the update privilege covers that one
-- column, and the policy limits it to the user's own recordings.
revoke update on public.entry_recordings from authenticated, anon;
grant update (speaker) on public.entry_recordings to authenticated;

create policy "entry_recordings_update_speaker_own"
  on public.entry_recordings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- For "names used before": the user's speakers, newest first.
create index entry_recordings_user_speaker_idx
  on public.entry_recordings (user_id, created_at desc)
  where speaker is not null;

-- Search also finds entries by who told them: speaker names are part of the
-- text matched word by word. Otherwise the same as
-- 20261210000000_entry_title_details.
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
           ) as all_text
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
