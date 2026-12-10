-- Local days and weeks. profiles.timezone (IANA name, written by the client from
-- Intl.DateTimeFormat().resolvedOptions().timeZone) replaces the UTC shortcut of 20261210200223:
-- the daily reward cap, week counts, the streak walk's current week / "today", claim_week_rewards' future-week
-- check and the week of a shield purchase all use the session owner's local calendar.
-- A local day is [local midnight, next local midnight) so DST days of 23/25 hours are handled by Postgres.
-- Changing the timezone re-buckets history on the next evaluation (paid rewards and consumed shields stay).

-- Only names Postgres lists in pg_timezone_names: rejects abbreviations-as-offsets and POSIX strings like
-- 'UTC+6' (whose sign is inverted vs ISO 8601), which `at time zone` would otherwise silently accept.
create function public.is_valid_timezone(p_tz text) returns boolean
language sql stable set search_path = ''
as $$ select exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) $$;

alter table public.profiles add column timezone text not null default 'UTC'
  constraint profiles_timezone_valid check (public.is_valid_timezone(timezone));
-- profiles already has "own profile update" RLS and an update grant for authenticated, so owners can set it.

create function public._user_tz(p_uid uuid) returns text
language sql stable security definer set search_path = ''
as $$ select coalesce((select p.timezone from public.profiles p where p.id = p_uid), 'UTC') $$;

-- The instant a local calendar day starts for the user.
create function public._local_midnight(p_uid uuid, p_day date) returns timestamptz
language sql stable security definer set search_path = ''
as $$ select p_day::timestamp at time zone public._user_tz(p_uid) $$;

create function public._local_today(p_uid uuid) returns date
language sql stable security definer set search_path = ''
as $$ select (now() at time zone public._user_tz(p_uid))::date $$;

-- Monday of the user's local week containing p_ts.
create function public._local_week(p_uid uuid, p_ts timestamptz default now()) returns date
language sql stable security definer set search_path = ''
as $$ select date_trunc('week', p_ts at time zone public._user_tz(p_uid))::date $$;

revoke execute on function public._user_tz(uuid), public._local_midnight(uuid, date), public._local_today(uuid),
  public._local_week(uuid, timestamptz) from public, anon, authenticated;

create or replace function public._week_workouts(p_uid uuid, p_week date) returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.workout_sessions s
  where s.user_id = p_uid and s.status = 'completed'
    and s.started_at >= public._local_midnight(p_uid, p_week) and s.started_at < public._local_midnight(p_uid, p_week + 7)
    and s.started_at < public._local_midnight(p_uid, public._local_today(p_uid) + 1); -- future sessions never count
$$;

create or replace function public._award_workout() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_local date := (new.started_at at time zone public._user_tz(new.user_id))::date;
  v_from timestamptz := public._local_midnight(new.user_id, v_local);
  v_to timestamptz := public._local_midnight(new.user_id, v_local + 1);
begin
  perform public._lock_user(new.user_id);
  if exists (select 1 from public.coin_ledger l where l.user_id = new.user_id and l.reason = 'workout' and l.ref = new.id::text) then
    return null;
  end if;
  -- shortcut: the cap counts rewarded sessions that still exist, so deleting a rewarded session frees a slot
  -- (its coins stay). Client sessions are trusted anyway (v2-plan §10). Upgrade: store the reward day on the ledger.
  if (select count(*) from public.workout_sessions s
      where s.user_id = new.user_id and s.started_at >= v_from and s.started_at < v_to
        and exists (select 1 from public.coin_ledger l where l.user_id = s.user_id and l.reason = 'workout' and l.ref = s.id::text)
     ) >= 3 then
    return null;
  end if;

  insert into public.coin_ledger (user_id, amount, reason, ref) values (new.user_id, 10, 'workout', new.id::text);
  insert into public.xp_ledger (user_id, amount, reason, ref)
    values (new.user_id, 20 + least(new.active_seconds / 60, 60), 'workout', new.id::text)
    on conflict do nothing;
  if exists (select 1 from public.session_exercises e where e.session_id = new.id)
     and not exists (select 1 from public.session_exercises e where e.session_id = new.id and e.skipped) then
    insert into public.coin_ledger (user_id, amount, reason, ref) values (new.user_id, 5, 'workout_bonus', new.id::text)
      on conflict do nothing;
  end if;
  return null;
end;
$$;

create or replace function public._streak_walk(p_uid uuid)
returns table (week_start date, workouts int, outcome text, streak int, comeback_for date)
language plpgsql security definer set search_path = ''
as $$
declare
  v_target int := public._weekly_target(p_uid);
  v_current date := public._local_week(p_uid);
  v_first date;
  v_streak int := 0;
  v_missed date; -- the missed week a Comeback Quest is running for
  v_held int;
  w date;
  n int;
begin
  if v_target is null then return; end if;
  perform public._lock_user(p_uid);
  select public._local_week(p_uid, min(s.started_at)) into v_first
  from public.workout_sessions s where s.user_id = p_uid and s.status = 'completed'
    and s.started_at < public._local_midnight(p_uid, public._local_today(p_uid) + 1);
  if v_first is null then return; end if;

  for w in select g::date from generate_series(v_first::timestamp, v_current::timestamp, interval '7 days') g loop
    n := public._week_workouts(p_uid, w);
    comeback_for := null;
    if v_missed is not null then
      comeback_for := v_missed;
      if n >= v_target + 1 then
        v_streak := v_streak + 1; outcome := 'repaired'; v_missed := null;
      elsif w = v_current then
        outcome := 'open';
      else
        v_streak := case when n >= v_target then 1 else 0 end; outcome := 'reset'; v_missed := null;
      end if;
    elsif n >= v_target then
      v_streak := v_streak + 1; outcome := 'hit';
    elsif w = v_current then
      outcome := 'open';
    elsif exists (select 1 from public.streak_shield_events e where e.user_id = p_uid and e.kind = 'consumed' and e.week_start = w) then
      outcome := 'protected';
    elsif v_streak = 0 then
      outcome := 'none';
    else
      select count(*) filter (where e.kind = 'bought' and e.week_start <= w)
           - count(*) filter (where e.kind = 'consumed' and e.week_start < w)
        into v_held
      from public.streak_shield_events e where e.user_id = p_uid;
      if v_held > 0 then
        insert into public.streak_shield_events (user_id, week_start, kind) values (p_uid, w, 'consumed');
        outcome := 'protected';
      else
        outcome := 'missed'; v_missed := w;
      end if;
    end if;
    week_start := w; workouts := n; streak := v_streak;
    return next;
  end loop;
end;
$$;

create or replace function public.weekly_streak()
returns table (streak int, shields_held int, comeback_week date, week_workouts int, weekly_target int)
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select * into r from public._streak_walk(uid) x order by x.week_start desc limit 1;
  streak := coalesce(r.streak, 0);
  shields_held := public._shields_held(uid);
  comeback_week := case when r.outcome = 'open' then r.comeback_for end;
  week_workouts := public._week_workouts(uid, public._local_week(uid));
  weekly_target := public._weekly_target(uid);
  return next;
end;
$$;

create or replace function public.claim_week_rewards(p_week_start date)
returns table (week_hit boolean, coins_awarded int, streak int, shields_held int, comeback_week date, balance int)
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_target int;
  v_inserted int;
  r record;
  v_streak int := 0;
  v_outcome text;
  v_comeback date;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_week_start is null or extract(isodow from p_week_start) <> 1 then raise exception 'invalid_week'; end if;
  if p_week_start > public._local_week(uid) then raise exception 'week_not_claimable'; end if;
  perform public._lock_user(uid);

  v_target := public._weekly_target(uid);
  week_hit := v_target is not null and public._week_workouts(uid, p_week_start) >= v_target;
  coins_awarded := 0;
  if week_hit then
    insert into public.coin_ledger (user_id, amount, reason, ref) values (uid, 30, 'week_hit', 'week:' || p_week_start)
      on conflict do nothing;
    get diagnostics v_inserted = row_count;
    coins_awarded := coins_awarded + 30 * v_inserted;
  end if;

  for r in select * from public._streak_walk(uid) x order by x.week_start loop
    if r.outcome = 'repaired' then
      insert into public.coin_ledger (user_id, amount, reason, ref) values (uid, 40, 'comeback', 'comeback:' || r.comeback_for)
        on conflict do nothing;
      get diagnostics v_inserted = row_count;
      coins_awarded := coins_awarded + 40 * v_inserted;
    end if;
    if r.outcome in ('hit', 'repaired') and r.streak in (4, 12, 26, 52) then
      insert into public.coin_ledger (user_id, amount, reason, ref)
        values (uid, case r.streak when 4 then 50 when 12 then 150 when 26 then 300 else 600 end,
                'streak_milestone', 'streak:' || r.streak || ':' || r.week_start)
        on conflict do nothing;
      get diagnostics v_inserted = row_count;
      coins_awarded := coins_awarded + v_inserted * case r.streak when 4 then 50 when 12 then 150 when 26 then 300 else 600 end;
    end if;
    v_streak := r.streak; v_outcome := r.outcome; v_comeback := r.comeback_for;
  end loop;

  streak := v_streak;
  shields_held := public._shields_held(uid);
  comeback_week := case when v_outcome = 'open' then v_comeback end;
  select coalesce(sum(c.amount), 0)::int into balance from public.coin_ledger c where c.user_id = uid;
  return next;
end;
$$;

create or replace function public.purchase_item(p_item_id uuid, p_request_id uuid default null) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  item public.shop_items;
  v_ref text;
  v_balance int;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select * into item from public.shop_items where id = p_item_id and active;
  if not found then raise exception 'item_not_found'; end if;
  v_ref := item.code || ':' || coalesce(p_request_id, gen_random_uuid());

  perform public._lock_user(uid);
  select coalesce(sum(c.amount), 0)::int into v_balance from public.coin_ledger c where c.user_id = uid;
  if exists (select 1 from public.coin_ledger c where c.user_id = uid and c.reason = 'purchase' and c.ref = v_ref) then
    return v_balance; -- replay of a request that already went through
  end if;

  if item.kind = 'streak_shield' then
    perform count(*) from public._streak_walk(uid); -- record shields consumed by missed weeks first
    if public._shields_held(uid) >= 2 then raise exception 'shield_limit'; end if;
  elsif exists (select 1 from public.user_unlocks u where u.user_id = uid and u.item_id = item.id) then
    raise exception 'already_owned';
  end if;
  if v_balance < item.price then raise exception 'insufficient_coins'; end if;

  insert into public.coin_ledger (user_id, amount, reason, ref) values (uid, -item.price, 'purchase', v_ref);
  if item.kind = 'streak_shield' then
    insert into public.streak_shield_events (user_id, week_start, kind) values (uid, public._local_week(uid), 'bought');
  else
    insert into public.user_unlocks (user_id, item_id) values (uid, item.id);
  end if;
  return v_balance - item.price;
end;
$$;
