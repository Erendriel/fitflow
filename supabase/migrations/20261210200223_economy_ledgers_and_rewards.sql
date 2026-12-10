-- Phase D economy (docs/product/v2-plan.md §10): XP/coin ledgers, levels, workout rewards,
-- weekly streak with shields and Comeback Quest, and the weekly rewards RPC.
--
-- Ledgers are append-only and written only by the security definer functions below; clients get select on
-- their own rows. Every row is unique per (user_id, reason, ref), so replays and sync retries never double-pay.
--
-- shortcut: weeks and days are computed in UTC (no user timezone is stored yet). A workout at 23:30 local
-- in UTC-3 lands on the next UTC day/week. Upgrade: store profiles.timezone and pass it to week_of()/the day cap.
--
-- shortcut: the weekly target is the CURRENT target for every past week (active plan's sessions_per_week,
-- else user_preferences.days_per_week), mirroring useWeeklyTarget() in the client. Changing plan rewrites
-- streak history (paid rewards stay paid). Upgrade: derive the target per week from plan_assignments history.

-- ---------------------------------------------------------------------------------------------------------
-- Ledgers

create table public.xp_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount int not null check (amount > 0),
  reason text not null check (reason in ('workout')),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, reason, ref)
);

create table public.coin_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount int not null check (amount <> 0),
  reason text not null check (reason in ('workout', 'workout_bonus', 'week_hit', 'comeback', 'streak_milestone', 'purchase')),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, reason, ref),
  check ((reason = 'purchase') = (amount < 0)) -- only purchases debit
);

-- Shield bought (week of purchase) and consumed (the missed week it protected). held = bought - consumed.
create table public.streak_shield_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  kind text not null check (kind in ('bought', 'consumed')),
  created_at timestamptz not null default now()
);
create unique index streak_shield_events_one_consumed_per_week on public.streak_shield_events (user_id, week_start) where kind = 'consumed';
create index streak_shield_events_user_idx on public.streak_shield_events (user_id, week_start);

alter table public.xp_ledger enable row level security;
alter table public.coin_ledger enable row level security;
alter table public.streak_shield_events enable row level security;
revoke all on public.xp_ledger, public.coin_ledger, public.streak_shield_events from anon, authenticated;
grant select on public.xp_ledger, public.coin_ledger, public.streak_shield_events to authenticated;
create policy "own rows select" on public.xp_ledger for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows select" on public.coin_ledger for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows select" on public.streak_shield_events for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------------------
-- Levels. Level n needs xp_for_level(n) = round(100 * n^1.5) total XP. Level 0 at 0 XP, level 1 at 100,
-- 2 at 283, 3 at 520, 4 at 800, 5 at 1118, 10 at 3162. level_for_xp(xp) = greatest n with xp_for_level(n) <= xp.
-- Client mirror: Math.round(100 * n ** 1.5) (same result for these non-half values).

create function public.xp_for_level(p_level int) returns int
language sql immutable set search_path = ''
as $$ select round(100 * power(greatest(p_level, 0)::numeric, 1.5))::int $$;

create function public.level_for_xp(p_xp int) returns int
language plpgsql immutable set search_path = ''
as $$
declare
  n int := floor(power(greatest(p_xp, 0) / 100.0::float8, 2.0 / 3))::int; -- estimate, then fix float error
begin
  while public.xp_for_level(n + 1) <= p_xp loop n := n + 1; end loop;
  while n > 0 and public.xp_for_level(n) > p_xp loop n := n - 1; end loop;
  return n;
end;
$$;

-- The caller's wallet. Security invoker: RLS limits the sums to their own rows.
create function public.wallet()
returns table (coins int, xp int, level int, level_xp int, next_level_xp int)
language sql stable security invoker set search_path = ''
as $$
  with t as (
    select
      (select coalesce(sum(c.amount), 0)::int from public.coin_ledger c where c.user_id = (select auth.uid())) as coins,
      (select coalesce(sum(x.amount), 0)::int from public.xp_ledger x where x.user_id = (select auth.uid())) as xp
  )
  select t.coins, t.xp, public.level_for_xp(t.xp), public.xp_for_level(public.level_for_xp(t.xp)),
    public.xp_for_level(public.level_for_xp(t.xp) + 1)
  from t;
$$;
revoke execute on function public.wallet() from public, anon;
grant execute on function public.wallet() to authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Internal helpers (not callable by clients)

-- Serializes every economy write of one user (awards, streak walk, purchases) for the transaction.
create function public._lock_user(p_uid uuid) returns void
language sql volatile set search_path = ''
as $$ select pg_advisory_xact_lock(hashtextextended('fitflow.economy:' || p_uid::text, 0)) $$;

-- Monday (ISO week start) of a timestamp, in UTC (see shortcut above).
create function public.week_of(p_ts timestamptz) returns date
language sql immutable set search_path = ''
as $$ select date_trunc('week', p_ts at time zone 'UTC')::date $$;

-- Mirrors useWeeklyTarget(): active plan's sessions_per_week, else onboarding days_per_week, else null.
create function public._weekly_target(p_uid uuid) returns int
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select p.sessions_per_week from public.plan_assignments a join public.workout_plans p on p.id = a.plan_id
      where a.user_id = p_uid and a.ended_on is null),
    (select up.days_per_week from public.user_preferences up where up.user_id = p_uid));
$$;

create function public._week_workouts(p_uid uuid, p_week date) returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.workout_sessions s
  where s.user_id = p_uid and s.status = 'completed'
    and s.started_at >= (p_week::timestamp at time zone 'UTC') and s.started_at < ((p_week + 7)::timestamp at time zone 'UTC');
$$;

revoke execute on function public._lock_user(uuid), public._weekly_target(uuid), public._week_workouts(uuid, date)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Workout rewards
--
-- session-push.ts sends the session row and its session_exercises in two separate requests (two transactions),
-- so a deferred constraint trigger cannot see the exercises. Instead:
--   * workout_sessions AFTER INSERT / UPDATE OF status, active_seconds: base reward (10 coins + XP), and the
--     +5 bonus right away if exercise rows already exist (status flipped later) with none skipped.
--   * session_exercises AFTER INSERT (statement level): +5 bonus for each rewarded session in the batch that
--     has no skipped exercise. The client inserts all exercises of a session in one upsert statement.
-- A session pushed with zero exercise rows earns no bonus. Rewards are capped at 3 sessions per UTC day of
-- started_at; the bonus only follows a rewarded base.

create function public._award_workout() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_day timestamptz := date_trunc('day', new.started_at at time zone 'UTC') at time zone 'UTC';
begin
  perform public._lock_user(new.user_id);
  if exists (select 1 from public.coin_ledger l where l.user_id = new.user_id and l.reason = 'workout' and l.ref = new.id::text) then
    return null;
  end if;
  -- shortcut: the cap counts rewarded sessions that still exist, so deleting a rewarded session frees a slot
  -- (its coins stay). Client sessions are trusted anyway (v2-plan §10). Upgrade: store the reward day on the ledger.
  if (select count(*) from public.workout_sessions s
      where s.user_id = new.user_id and s.started_at >= v_day and s.started_at < v_day + interval '1 day'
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

create trigger award_workout
  after insert or update of status, active_seconds on public.workout_sessions
  for each row when (new.status = 'completed' and new.active_seconds >= 300)
  execute function public._award_workout();

create function public._award_no_skip_bonus() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.coin_ledger (user_id, amount, reason, ref)
  select s.user_id, 5, 'workout_bonus', s.id::text
  from public.workout_sessions s
  where s.id in (select n.session_id from new_rows n)
    and exists (select 1 from public.coin_ledger l where l.user_id = s.user_id and l.reason = 'workout' and l.ref = s.id::text)
    and not exists (select 1 from public.session_exercises e where e.session_id = s.id and e.skipped)
  on conflict do nothing;
  return null;
end;
$$;

create trigger award_no_skip_bonus
  after insert on public.session_exercises
  referencing new table as new_rows
  for each statement execute function public._award_no_skip_bonus();

revoke execute on function public._award_workout(), public._award_no_skip_bonus() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Weekly streak (v2-plan §10). Weeks are Mon-Sun. target = _weekly_target(). Walk every week from the first
-- week with a completed workout up to the current week, in order:
--
--   1. Comeback week (the previous week was 'missed'):
--        workouts >= target + 1  -> 'repaired': streak + 1 (the missed week is bridged, it adds nothing)
--        current, not there yet  -> 'open': quest still running, streak shown unchanged
--        finished, failed        -> 'reset': streak = 0, or 1 if this week still reached the plain target
--   2. workouts >= target        -> 'hit': streak + 1
--   3. current week, not hit     -> 'open': streak unchanged (it only counts once hit)
--   4. finished, not hit:
--        a shield was already consumed for this week       -> 'protected' (streak unchanged)
--        streak = 0                                        -> 'none' (nothing to protect, no shield used)
--        shields held at this week > 0                     -> consume one (recorded), 'protected'
--        otherwise                                         -> 'missed': a Comeback Quest opens next week
--      held at week w = shields bought in weeks <= w - shields consumed for weeks < w
--      (a shield bought after the missed week ended cannot protect it).
--
-- Rewards (paid by claim_week_rewards): 'repaired' -> 40 coins, ref 'comeback:<missed week>';
-- a 'hit'/'repaired' week whose streak becomes 4/12/26/52 -> 50/150/300/600, ref 'streak:<n>:<week>'.
-- The walk records shield consumption, so it is volatile and runs under the user's economy lock.

create function public._streak_walk(p_uid uuid)
returns table (week_start date, workouts int, outcome text, streak int, comeback_for date)
language plpgsql security definer set search_path = ''
as $$
declare
  v_target int := public._weekly_target(p_uid);
  v_current date := public.week_of(now());
  v_first date;
  v_streak int := 0;
  v_missed date; -- the missed week a Comeback Quest is running for
  v_held int;
  w date;
  n int;
begin
  if v_target is null then return; end if;
  perform public._lock_user(p_uid);
  select public.week_of(min(s.started_at)) into v_first
  from public.workout_sessions s where s.user_id = p_uid and s.status = 'completed';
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

create function public._shields_held(p_uid uuid) returns int
language sql stable security definer set search_path = ''
as $$
  select (count(*) filter (where e.kind = 'bought') - count(*) filter (where e.kind = 'consumed'))::int
  from public.streak_shield_events e where e.user_id = p_uid;
$$;

revoke execute on function public._streak_walk(uuid), public._shields_held(uuid) from public, anon, authenticated;

-- The caller's streak now. comeback_week = the missed week whose Comeback Quest is open this week (else null).
-- Volatile: it records shield consumption for finished missed weeks.
create function public.weekly_streak()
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
  week_workouts := public._week_workouts(uid, public.week_of(now()));
  weekly_target := public._weekly_target(uid);
  return next;
end;
$$;
revoke execute on function public.weekly_streak() from public, anon;
grant execute on function public.weekly_streak() to authenticated;

-- Claims the rewards of one week (Monday date): 30 coins if it was hit, plus any comeback/milestone rewards the
-- streak walk finds. Only finished weeks, or the current week once hit. Idempotent: coins_awarded counts only
-- rows this call inserted. Errors: 'invalid_week' (not a Monday / null), 'week_not_claimable' (future week).
create function public.claim_week_rewards(p_week_start date)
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
  if p_week_start > public.week_of(now()) then raise exception 'week_not_claimable'; end if;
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
revoke execute on function public.claim_week_rewards(date) from public, anon;
grant execute on function public.claim_week_rewards(date) to authenticated;
