-- Align the economy SQL with the client services (src/features/retention/services/levels.ts, weekly-streak.ts).
--
-- Levels: total XP required to BE at level n (n >= 1) = round(100 * (n - 1)^1.5).
-- Level 1 = 0 XP, 2 = 100, 3 = 283, 4 = 520, 5 = 800, 10 = 2700. A new user is level 1.
--
-- Weekly streak: _streak_walk already follows weekly-streak.ts rules 1-7 (see the rule block in
-- 20261210200223). This migration adds rule 1's "future sessions are ignored" (sessions starting after
-- today, UTC) to both the week counts and the first week of the timeline.
-- Where shields get consumed: only _streak_walk inserts 'consumed' events, under the user's economy lock.
-- It runs from weekly_streak(), claim_week_rewards() and purchase_item() (shield purchases), so a shield is
-- spent the first time the client asks the server about the streak after a missed week has finished.

create or replace function public.xp_for_level(p_level int) returns int
language sql immutable set search_path = ''
as $$ select round(100 * power(greatest(p_level - 1, 0)::numeric, 1.5))::int $$;

create or replace function public.level_for_xp(p_xp int) returns int
language plpgsql immutable set search_path = ''
as $$
declare
  n int := 1 + floor(power(greatest(p_xp, 0) / 100.0::float8, 2.0 / 3))::int; -- estimate, then fix float error
begin
  while public.xp_for_level(n + 1) <= p_xp loop n := n + 1; end loop;
  while n > 1 and public.xp_for_level(n) > p_xp loop n := n - 1; end loop;
  return n;
end;
$$;

create or replace function public._week_workouts(p_uid uuid, p_week date) returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.workout_sessions s
  where s.user_id = p_uid and s.status = 'completed'
    and s.started_at >= (p_week::timestamp at time zone 'UTC') and s.started_at < ((p_week + 7)::timestamp at time zone 'UTC')
    and s.started_at < date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '1 day';
$$;

create or replace function public._streak_walk(p_uid uuid)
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
  from public.workout_sessions s where s.user_id = p_uid and s.status = 'completed'
    and s.started_at < date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '1 day';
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
