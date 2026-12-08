-- Three for Free: the three heirlooms a user picks for the challenge, one per
-- slot (1 to 3). Progress (told why, wish set) isn't stored: it is worked out
-- from the entry's recordings and wish. Deleting an entry frees its slot.

create table public.challenge_picks (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  entry_id uuid not null unique
    references public.entries (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, slot)
);

-- ---------------------------------------------------------------------------
-- Row level security: only the owner sees or changes their picks, and only
-- with their own entries.
-- ---------------------------------------------------------------------------
alter table public.challenge_picks enable row level security;

create policy "challenge_picks_select_own"
  on public.challenge_picks for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "challenge_picks_insert_own"
  on public.challenge_picks for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.entries e
      where e.id = entry_id and e.user_id = (select auth.uid())
    )
  );

create policy "challenge_picks_update_own"
  on public.challenge_picks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.entries e
      where e.id = entry_id and e.user_id = (select auth.uid())
    )
  );

create policy "challenge_picks_delete_own"
  on public.challenge_picks for delete
  to authenticated
  using ((select auth.uid()) = user_id);
