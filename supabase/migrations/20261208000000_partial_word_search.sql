-- Partial-word search: "tea" finds "teacup", and so does "cup".
--
-- An entry matches when EITHER
--   * the full-text index matches (whole words, word endings ignored, so
--     "teacups" still finds "teacup"; "quoted phrases", -exclusions and `or`
--     work as before), OR
--   * every typed word appears somewhere inside the description, any case.
-- Words typed with a leading minus (-navy) exclude entries containing them
-- either way.
--
-- SECURITY INVOKER (the default): row level security still applies, so
-- people only ever search their own entries. No extra index: RLS narrows the
-- scan to one person's entries, which stays fast at album sizes.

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
    -- Escape LIKE wildcards so "50%" or "a_b" are matched literally.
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

comment on function public.search_entries(text) is
  'The caller''s entries matching a search box query: whole words (full text) or partial words (substring).';
