-- How important an entry is to the user's family, from 1 (not important) to
-- 10 (a family treasure). Empty until the user rates it.

alter table public.entries
  add column importance smallint
    check (importance between 1 and 10);

-- Sorting by importance within one person's album.
create index entries_user_importance_idx
  on public.entries (user_id, importance desc nulls last, created_at desc);

-- search_entries returns whole entry rows; recreate it so its row type
-- includes the new column (same body as 20261208000000_partial_word_search).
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
  )
  select e.*
  from public.entries e
  where (
      e.description_tsv @@ websearch_to_tsquery('english', search)
      or (
        exists (select 1 from terms where not excluded)
        and not exists (
          select 1 from terms t
          where not t.excluded
            and e.description not ilike '%' || t.pattern || '%'
        )
      )
    )
    and not exists (
      select 1 from terms t
      where t.excluded
        and e.description ilike '%' || t.pattern || '%'
    );
$$;
