-- Site administration: who is an administrator, light usage tracking, and the
-- read-only figures behind the website's /admin pages.
--
--   platform_admins   who may see /admin. No website or app user can read or
--                     change it; rows are added only from the SQL editor.
--   activity_days     one row per user, day and place (website or app).
--                     No pages, no addresses, nothing about what they did.
--   transcription_log the length of every clip sent to speech-to-text,
--                     including takes never saved. No words, no audio.
--
-- Every admin_* function checks platform_admins first. They return emails,
-- dates, counts and sizes only: never titles, stories, names, photos,
-- recordings or wishes. The normal row level security is unchanged.
-- Days are UTC throughout.

-- ---------------------------------------------------------------------------
-- Tables. Row level security is on with no policies, and access is revoked,
-- so only the functions below can reach them.
-- ---------------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.activity_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  source text not null check (source in ('web', 'app')),
  primary key (user_id, day, source)
);

create index activity_days_day_idx on public.activity_days (day);

create table public.transcription_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  duration_ms integer not null check (duration_ms >= 0),
  created_at timestamptz not null default now()
);

create index transcription_log_user_idx on public.transcription_log (user_id, created_at);

alter table public.platform_admins enable row level security;
alter table public.activity_days enable row level security;
alter table public.transcription_log enable row level security;
revoke all on public.platform_admins, public.activity_days, public.transcription_log
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Is the signed-in user an administrator? Only ever answers for the caller.
-- ---------------------------------------------------------------------------
create function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create function public.require_platform_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Administrators only.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.require_platform_admin() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tracking
-- ---------------------------------------------------------------------------

-- "I was here today", for the caller only and always dated today.
create function public.record_activity(activity_source text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.activity_days (user_id, source)
  select (select auth.uid()), activity_source
  where (select auth.uid()) is not null
  on conflict do nothing;
$$;

revoke all on function public.record_activity(text) from public, anon;
grant execute on function public.record_activity(text) to authenticated;

-- Called by the transcribe Edge Function with the project's secret key.
create function public.log_transcription(for_user uuid, clip_ms integer)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.transcription_log (user_id, duration_ms)
  values (for_user, greatest(0, clip_ms));
$$;

revoke all on function public.log_transcription(uuid, integer) from public, anon, authenticated;
grant execute on function public.log_transcription(uuid, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Every clip we paid to transcribe, as far as we know: the log, and for the
-- time before it existed, the recordings that were saved (takes discarded
-- back then left no trace).
-- ---------------------------------------------------------------------------
create view public.transcribed_clips
with (security_invoker = true)
as
  select l.user_id, l.duration_ms, l.created_at from public.transcription_log l
  union all
  select r.added_by, r.duration_ms, r.created_at
  from public.entry_recordings r
  where r.created_at < coalesce(
    (select min(l.created_at) from public.transcription_log l), 'infinity'::timestamptz
  );

revoke all on public.transcribed_clips from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- One summary per user, as a JSON array. `period` holds the same kinds of
-- figures for from_day <= day < to_day only (used when a chart is clicked).
-- Files count towards the album they sit in; transcription towards whoever
-- recorded the clip.
-- ---------------------------------------------------------------------------
create function public.admin_users(
  from_day date default null,
  to_day date default null,
  only_user uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t_from timestamptz := coalesce(from_day::timestamp at time zone 'utc', '-infinity');
  t_to timestamptz := coalesce(to_day::timestamp at time zone 'utc', 'infinity');
  d_from date := coalesce(from_day, '-infinity');
  d_to date := coalesce(to_day, 'infinity');
  month_ago date := (now() at time zone 'utc')::date - 29;
begin
  perform public.require_platform_admin();

  return (
    with e as (
      select user_id, count(*) n,
        count(*) filter (where source = 'voice') voice,
        count(*) filter (where created_at >= t_from and created_at < t_to) period_n,
        sum(pg_column_size(x.*)) bytes
      from public.entries x group by user_id
    ),
    r as (
      select user_id,
        count(*) filter (where added_by = user_id) own,
        count(*) filter (where added_by <> user_id) family,
        coalesce(sum(duration_ms), 0) ms,
        coalesce(sum(duration_ms) filter (where created_at >= t_from and created_at < t_to), 0) period_ms,
        sum(pg_column_size(x.*)) bytes
      from public.entry_recordings x group by user_id
    ),
    given as (
      select added_by user_id, count(*) n
      from public.entry_recordings where added_by <> user_id group by added_by
    ),
    p as (
      select user_id, count(*) n, sum(pg_column_size(x.*)) bytes
      from public.entry_photos x group by user_id
    ),
    w as (
      select user_id, count(*) n, sum(pg_column_size(x.*)) bytes
      from public.entry_wishes x group by user_id
    ),
    c as (select user_id, count(*) n from public.challenge_picks group by user_id),
    m as (select owner_id user_id, count(*) n from public.album_members group by owner_id),
    f as (
      select split_part(name, '/', 1) folder,
        coalesce(sum((metadata ->> 'size')::bigint) filter (where bucket_id = 'entry-photos'), 0) photo_bytes,
        coalesce(sum((metadata ->> 'size')::bigint) filter (where bucket_id = 'entry-audio'), 0) audio_bytes,
        coalesce(sum((metadata ->> 'size')::bigint) filter (where created_at >= t_from and created_at < t_to), 0) period_bytes
      from storage.objects
      where bucket_id in ('entry-photos', 'entry-audio')
      group by 1
    ),
    a as (
      select user_id, max(day) last_day,
        count(distinct day) filter (where day >= month_ago) days_30,
        count(distinct day) filter (where day >= d_from and day < d_to) period_days
      from public.activity_days group by user_id
    ),
    t as (
      select user_id, count(*) n, sum(duration_ms) ms,
        coalesce(sum(duration_ms) filter (where created_at >= t_from and created_at < t_to), 0) period_ms
      from public.transcribed_clips group by user_id
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id,
      'email', u.email,
      'joined_at', u.created_at,
      'last_sign_in_at', u.last_sign_in_at,
      'last_active_day', a.last_day,
      'active_days_30', coalesce(a.days_30, 0),
      'heirlooms', coalesce(e.n, 0),
      'heirlooms_voice', coalesce(e.voice, 0),
      'recordings', coalesce(r.own, 0),
      'family_memories', coalesce(r.family, 0),
      'memories_given', coalesce(given.n, 0),
      'recorded_ms', coalesce(r.ms, 0),
      'extra_photos', coalesce(p.n, 0),
      'wishes', coalesce(w.n, 0),
      'challenge_picks', coalesce(c.n, 0),
      'family_members', coalesce(m.n, 0),
      'photo_bytes', coalesce(f.photo_bytes, 0),
      'audio_bytes', coalesce(f.audio_bytes, 0),
      'database_bytes', coalesce(e.bytes, 0) + coalesce(r.bytes, 0) + coalesce(p.bytes, 0) + coalesce(w.bytes, 0),
      'transcribed_clips', coalesce(t.n, 0),
      'transcribed_ms', coalesce(t.ms, 0),
      'period', jsonb_build_object(
        'joined', u.created_at >= t_from and u.created_at < t_to,
        'heirlooms', coalesce(e.period_n, 0),
        'recorded_ms', coalesce(r.period_ms, 0),
        'file_bytes', coalesce(f.period_bytes, 0),
        'active_days', coalesce(a.period_days, 0),
        'transcribed_ms', coalesce(t.period_ms, 0)
      )
    ) order by u.created_at desc), '[]'::jsonb)
    from auth.users u
    left join e on e.user_id = u.id
    left join r on r.user_id = u.id
    left join given on given.user_id = u.id
    left join p on p.user_id = u.id
    left join w on w.user_id = u.id
    left join c on c.user_id = u.id
    left join m on m.user_id = u.id
    left join f on f.folder = u.id::text
    left join a on a.user_id = u.id
    left join t on t.user_id = u.id
    where only_user is null or u.id = only_user
  );
end;
$$;

revoke all on function public.admin_users(date, date, uuid) from public, anon;
grant execute on function public.admin_users(date, date, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Figures over time, one JSON object per day, week or month from from_day
-- (or the first sign-up) to today, for everyone or one user.
-- ---------------------------------------------------------------------------
create function public.admin_series(
  bucket text,
  from_day date default null,
  only_user uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  first_day date;
  step interval;
begin
  perform public.require_platform_admin();
  if bucket is null or bucket not in ('day', 'week', 'month') then
    raise exception 'bucket must be day, week or month';
  end if;
  step := ('1 ' || bucket)::interval;
  first_day := date_trunc(bucket, coalesce(
    from_day,
    (select min(created_at) at time zone 'utc' from auth.users where only_user is null or id = only_user),
    today
  )::timestamp)::date;
  -- A guard against an enormous answer; the pages never ask for this much.
  if today - first_day > 400 and bucket = 'day' then
    raise exception 'Too many days; use weeks or months.';
  end if;

  return (
    with days as (
      select g::date as start_day, (g + step)::date as end_day
      from generate_series(first_day::timestamp, today::timestamp, step) g
    ),
    joined as (
      select date_trunc(bucket, created_at at time zone 'utc')::date d, count(*) n
      from auth.users where only_user is null or id = only_user group by 1
    ),
    e as (
      select date_trunc(bucket, created_at at time zone 'utc')::date d,
        count(*) filter (where source = 'typed') typed,
        count(*) filter (where source = 'voice') voice
      from public.entries where only_user is null or user_id = only_user group by 1
    ),
    r as (
      select date_trunc(bucket, created_at at time zone 'utc')::date d,
        coalesce(sum(duration_ms) filter (where added_by = user_id), 0) own_ms,
        coalesce(sum(duration_ms) filter (where added_by <> user_id), 0) family_ms
      from public.entry_recordings where only_user is null or user_id = only_user group by 1
    ),
    f as (
      select date_trunc(bucket, created_at at time zone 'utc')::date d,
        coalesce(sum((metadata ->> 'size')::bigint) filter (where bucket_id = 'entry-photos'), 0) photo_bytes,
        coalesce(sum((metadata ->> 'size')::bigint) filter (where bucket_id = 'entry-audio'), 0) audio_bytes
      from storage.objects
      where bucket_id in ('entry-photos', 'entry-audio')
        and (only_user is null or split_part(name, '/', 1) = only_user::text)
      group by 1
    ),
    a as (
      select date_trunc(bucket, day::timestamp)::date d,
        count(distinct user_id) users, count(distinct day) days
      from public.activity_days where only_user is null or user_id = only_user group by 1
    ),
    t as (
      select date_trunc(bucket, created_at at time zone 'utc')::date d, sum(duration_ms) ms
      from public.transcribed_clips where only_user is null or user_id = only_user group by 1
    )
    select jsonb_build_object(
      'activity_since', (select min(day) from public.activity_days),
      'transcription_since', (select min(created_at) from public.transcription_log),
      'points', coalesce(jsonb_agg(jsonb_build_object(
        'from', days.start_day,
        'to', days.end_day,
        'signups', coalesce(joined.n, 0),
        'typed', coalesce(e.typed, 0),
        'voice', coalesce(e.voice, 0),
        'own_ms', coalesce(r.own_ms, 0),
        'family_ms', coalesce(r.family_ms, 0),
        'photo_bytes', coalesce(f.photo_bytes, 0),
        'audio_bytes', coalesce(f.audio_bytes, 0),
        'active_users', coalesce(a.users, 0),
        'active_days', coalesce(a.days, 0),
        'transcribed_ms', coalesce(t.ms, 0)
      ) order by days.start_day), '[]'::jsonb)
    )
    from days
    left join joined on joined.d = days.start_day
    left join e on e.d = days.start_day
    left join r on r.d = days.start_day
    left join f on f.d = days.start_day
    left join a on a.d = days.start_day
    left join t on t.d = days.start_day
  );
end;
$$;

revoke all on function public.admin_series(text, date, uuid) from public, anon;
grant execute on function public.admin_series(text, date, uuid) to authenticated;
