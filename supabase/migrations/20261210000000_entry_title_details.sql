-- A short title for each entry ("Grandma Rose's teacup") and optional
-- details: who it first belonged to, roughly when, and where it came from.
-- All optional: null when not filled in (the apps never save empty strings).

alter table public.entries
  add column title text
    check (title is null or char_length(title) between 1 and 80),
  add column original_owner text
    check (original_owner is null or char_length(original_owner) between 1 and 120),
  add column era text
    check (era is null or char_length(era) between 1 and 120),
  add column origin text
    check (origin is null or char_length(origin) between 1 and 120);

-- Search now covers the title and details as well as the description.
-- The old index column covered only the description, so it is replaced.
-- Plain || (not concat_ws) because generated columns need immutable functions.
alter table public.entries drop column description_tsv;

alter table public.entries
  add column search_tsv tsvector
    generated always as (
      setweight(to_tsvector('english', coalesce(title, '')), 'A')
      || to_tsvector('english', coalesce(description, ''))
      || to_tsvector('english',
           coalesce(original_owner, '') || ' ' || coalesce(era, '') || ' ' || coalesce(origin, ''))
    ) stored;

create index entries_search_tsv_idx
  on public.entries using gin (search_tsv);

-- Same matching as before (20261208000000_partial_word_search): whole words
-- through full-text search, OR every word found as part of a word, with
-- -exclusions. Now over all the text fields, and recreated so its row type
-- matches the changed table.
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
        || ' ' || coalesce(e.era, '') || ' ' || coalesce(e.origin, '') as all_text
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
