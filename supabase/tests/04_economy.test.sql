begin;
create extension if not exists pgtap with schema extensions;
select plan(80);

-- Users: 1 awards/RLS, 2 claims, 3-7 and 9-11 streak cases, 8 shop, 12-13 local timezone. All have a weekly target of 2 (preferences, no plan).
insert into auth.users (id, email)
select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid, 'u' || i || '@test.local' from generate_series(1, 13) i;
insert into public.user_preferences (user_id, goal, level, days_per_week, session_minutes, location, equipment)
select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid, 'general_fitness', 'beginner', 2, 30, 'home', array['none']::public.equipment[]
from generate_series(1, 13) i;

-- n completed 10-minute sessions for user u in the week `weeks_ago` before the current one, all on its Monday
-- right after midnight UTC (never in the future, whatever day the tests run).
create function pg_temp.train(u int, weeks_ago int, n int) returns void language sql as $$
  insert into public.workout_sessions (user_id, status, started_at, ended_at, active_seconds)
  select ('00000000-0000-4000-8000-' || lpad(u::text, 12, '0'))::uuid, 'completed', t, t + interval '10 minutes', 600
  from (select ((public.week_of(now()) - 7 * weeks_ago)::timestamp at time zone 'UTC') + d * interval '1 minute' as t
        from generate_series(1, n) d) x;
$$;
create function pg_temp.wk(weeks_ago int) returns date language sql as $$ select public.week_of(now()) - 7 * weeks_ago $$;

-- ---------------------------------------------------------------- levels
select is(public.level_for_xp(0), 1, 'level 1 at 0 XP');
select is(public.level_for_xp(99), 1, 'level 1 at 99 XP');
select is(public.level_for_xp(100), 2, 'level 2 at 100 XP');
select is(public.level_for_xp(282), 2, 'level 2 at 282 XP');
select is(public.level_for_xp(283), 3, 'level 3 at 283 XP (round(100*2^1.5))');
select is(public.level_for_xp(520), 4, 'level 4 at 520 XP');
select is(public.level_for_xp(800), 5, 'level 5 at 800 XP');
select is(public.level_for_xp(2699), 9, 'level 9 at 2699 XP');
select is(public.level_for_xp(2700), 10, 'level 10 at 2700 XP');
select is(public.xp_for_level(1), 0, 'level 1 needs 0 XP');
select is(public.xp_for_level(10), 2700, 'level 10 needs 2700 XP');

-- ---------------------------------------------------------------- awards (user 1, all on 2026-11-03 UTC)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
-- Client path: insert ... on conflict do nothing, as session-push.ts does.
insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds) values
  ('10000000-0000-4000-8000-000000000001', 'completed', '2026-11-03 08:00Z', '2026-11-03 08:30Z', 600)
  on conflict (id) do nothing;
select is((select amount from public.coin_ledger where ref = '10000000-0000-4000-8000-000000000001'), 10, 'completed 600 s session earns 10 coins');
select is((select amount from public.xp_ledger where ref = '10000000-0000-4000-8000-000000000001'), 30, 'XP = 20 + 10 minutes');
insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds) values
  ('10000000-0000-4000-8000-000000000001', 'completed', '2026-11-03 08:00Z', '2026-11-03 08:30Z', 600)
  on conflict (id) do nothing;
update public.workout_sessions set active_seconds = 3000 where id = '10000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.coin_ledger where reason = 'workout'), 1, 'replay and update do not pay twice');
select is((select sum(amount)::int from public.xp_ledger), 30, 'XP unchanged after the update');

insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds) values
  ('10000000-0000-4000-8000-000000000002', 'completed', '2026-11-03 09:00Z', '2026-11-03 09:10Z', 299),
  ('10000000-0000-4000-8000-000000000003', 'cancelled', '2026-11-03 10:00Z', '2026-11-03 10:20Z', 900);
select is((select count(*)::int from public.coin_ledger), 1, 'under 300 s or cancelled earns nothing');

-- Bonus: exercises come in a later statement, like the push.
insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds) values
  ('10000000-0000-4000-8000-000000000004', 'completed', '2026-11-03 11:00Z', '2026-11-03 12:30Z', 5000),
  ('10000000-0000-4000-8000-000000000005', 'completed', '2026-11-03 13:00Z', '2026-11-03 13:20Z', 900);
insert into public.session_exercises (session_id, exercise_id, position, skipped)
select '10000000-0000-4000-8000-000000000004', id, row_number() over (order by slug), false from public.exercises order by slug limit 3;
insert into public.session_exercises (session_id, exercise_id, position, skipped)
select '10000000-0000-4000-8000-000000000005', id, row_number() over (order by slug), row_number() over (order by slug) = 2
from public.exercises order by slug limit 3;
select is((select amount from public.coin_ledger where reason = 'workout_bonus' and ref = '10000000-0000-4000-8000-000000000004'), 5, 'no skipped exercise: +5 bonus');
select is((select count(*)::int from public.coin_ledger where reason = 'workout_bonus' and ref = '10000000-0000-4000-8000-000000000005'), 0, 'a skipped exercise: no bonus');
select is((select amount from public.xp_ledger where ref = '10000000-0000-4000-8000-000000000004'), 80, 'XP caps at 20 + 60');

insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds) values
  ('10000000-0000-4000-8000-000000000006', 'completed', '2026-11-03 18:00Z', '2026-11-03 18:20Z', 900);
insert into public.session_exercises (session_id, exercise_id, position)
select '10000000-0000-4000-8000-000000000006', id, 1 from public.exercises order by slug limit 1;
select is((select count(*)::int from public.coin_ledger where ref = '10000000-0000-4000-8000-000000000006'), 0, '4th workout of the day earns nothing (cap 3), bonus included');
insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds) values
  ('10000000-0000-4000-8000-000000000007', 'completed', '2026-11-04 08:00Z', '2026-11-04 08:20Z', 900);
select is((select count(*)::int from public.coin_ledger where ref = '10000000-0000-4000-8000-000000000007'), 1, 'next day earns again');

insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds) values
  ('10000000-0000-4000-8000-000000000008', 'cancelled', '2026-11-05 08:00Z', '2026-11-05 08:20Z', 900);
update public.workout_sessions set status = 'completed' where id = '10000000-0000-4000-8000-000000000008';
select is((select count(*)::int from public.coin_ledger where ref = '10000000-0000-4000-8000-000000000008'), 1, 'status flipped to completed earns');

select is((select coins from public.wallet()), 55, 'wallet: 5 x 10 coins + 5 bonus');
select is((select xp from public.wallet()), 30 + 80 + 35 + 35 + 35, 'wallet: XP sum');
select is((select level from public.wallet()), 2, 'wallet: level from XP (215 XP)');
select is((select next_level_xp from public.wallet()), 283, 'wallet: next level threshold');

-- ---------------------------------------------------------------- RLS
select throws_ok($$insert into public.coin_ledger (user_id, amount, reason, ref) values (auth.uid(), 999, 'workout', 'x')$$,
  '42501', null, 'clients cannot insert coins');
select throws_ok($$insert into public.xp_ledger (user_id, amount, reason, ref) values (auth.uid(), 999, 'workout', 'x')$$,
  '42501', null, 'clients cannot insert XP');
select throws_ok($$update public.coin_ledger set amount = 999$$, '42501', null, 'clients cannot update coins');
select throws_ok($$insert into public.streak_shield_events (user_id, week_start, kind) values (auth.uid(), '2026-11-02', 'bought')$$,
  '42501', null, 'clients cannot grant themselves shields');
select throws_ok($$insert into public.user_unlocks (user_id, item_id) select auth.uid(), id from public.shop_items limit 1$$,
  '42501', null, 'clients cannot unlock items directly');
reset role;
insert into public.coin_ledger (user_id, amount, reason, ref) values ('00000000-0000-4000-8000-000000000002', 7, 'week_hit', 'test');
set local role authenticated;
select is((select count(*)::int from public.coin_ledger where user_id <> auth.uid()), 0, 'other users'' coins are invisible');
select is((select count(*)::int from public.xp_ledger where user_id <> auth.uid()), 0, 'other users'' XP is invisible');
reset role;
delete from public.coin_ledger where ref = 'test';

-- ---------------------------------------------------------------- claim_week_rewards (user 2)
select pg_temp.train(2, 1, 2);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select row(week_hit, coins_awarded)::text from public.claim_week_rewards(pg_temp.wk(1))), '(t,30)', 'hit week pays 30');
select is((select row(week_hit, coins_awarded)::text from public.claim_week_rewards(pg_temp.wk(1))), '(t,0)', 'claim is idempotent');
select is((select count(*)::int from public.coin_ledger where reason = 'week_hit'), 1, 'one week_hit row');
select is((select row(week_hit, coins_awarded)::text from public.claim_week_rewards(pg_temp.wk(0))), '(f,0)', 'current week not hit yet: nothing');
select is((select row(week_hit, coins_awarded)::text from public.claim_week_rewards(pg_temp.wk(2))), '(f,0)', 'missed week: nothing');
select throws_ok(format('select * from public.claim_week_rewards(%L)', pg_temp.wk(-1)), 'P0001', 'week_not_claimable', 'future week is refused');
select throws_ok(format('select * from public.claim_week_rewards(%L)', pg_temp.wk(1) + 2), 'P0001', 'invalid_week', 'week must start on Monday');
reset role;
select pg_temp.train(2, 0, 2);
set local role authenticated;
select is((select row(week_hit, coins_awarded)::text from public.claim_week_rewards(pg_temp.wk(0))), '(t,30)', 'current week pays once hit');

-- ---------------------------------------------------------------- streak
reset role;
-- user 3: four hit weeks in a row, the last one being the current week
select pg_temp.train(3, 3, 2), pg_temp.train(3, 2, 2), pg_temp.train(3, 1, 2), pg_temp.train(3, 0, 2);
-- user 4: hit, missed with a shield bought earlier, hit
select pg_temp.train(4, 3, 2), pg_temp.train(4, 1, 2);
insert into public.streak_shield_events (user_id, week_start, kind) values ('00000000-0000-4000-8000-000000000004', pg_temp.wk(3), 'bought');
-- user 5: hit, missed, repaired with target + 1
select pg_temp.train(5, 3, 2), pg_temp.train(5, 1, 3);
-- user 6: hit, hit, missed, only the plain target the week after -> reset, that week starts a new streak
select pg_temp.train(6, 4, 2), pg_temp.train(6, 3, 2), pg_temp.train(6, 1, 2);
-- user 7: hit, missed last week, comeback quest open this week
select pg_temp.train(7, 2, 2);
-- user 9 (rule 4, run 0): hit, missed (quest), quest failed with 0 workouts -> run 0; shield bought in that
-- failed week; the next miss happens at run 0, so the shield is kept.
select pg_temp.train(9, 4, 2);
insert into public.streak_shield_events (user_id, week_start, kind) values ('00000000-0000-4000-8000-000000000009', pg_temp.wk(2), 'bought');
-- user 10 (rule 5): hit, missed last week, current week has the plain target only (repair needs target + 1)
select pg_temp.train(10, 2, 2), pg_temp.train(10, 0, 2);
-- user 11 (rule 7): a server 'consumed' event spends the shield even though the week was hit;
-- a shield bought in the missed week itself protects that week.
select pg_temp.train(11, 4, 2), pg_temp.train(11, 2, 2), pg_temp.train(11, 1, 2);
insert into public.streak_shield_events (user_id, week_start, kind) values
  ('00000000-0000-4000-8000-000000000011', pg_temp.wk(2), 'bought'),
  ('00000000-0000-4000-8000-000000000011', pg_temp.wk(3), 'bought'),
  ('00000000-0000-4000-8000-000000000011', pg_temp.wk(2), 'consumed');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is((select streak from public.weekly_streak()), 4, 'hit chain including the current week');
select is((select coins_awarded from public.claim_week_rewards(pg_temp.wk(0))), 30 + 50, 'week + 4-week milestone');
select is((select ref from public.coin_ledger where reason = 'streak_milestone'), 'streak:4:' || pg_temp.wk(0), 'milestone ref');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select is((select row(streak, shields_held, comeback_week)::text from public.weekly_streak()), '(2,0,)', 'shield protects the missed week');
select is((select week_start from public.streak_shield_events where kind = 'consumed'), pg_temp.wk(2), 'consumption recorded for the missed week');
select is((select streak from public.weekly_streak()), 2, 'recomputing does not consume again');
select is((select count(*)::int from public.streak_shield_events where kind = 'consumed'), 1, 'one consumed event');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
select is((select row(streak, comeback_week)::text from public.weekly_streak()), '(2,)', 'comeback repaired the missed week');
select is((select coins_awarded from public.claim_week_rewards(pg_temp.wk(1))), 30 + 40, 'week + comeback reward');
select is((select ref from public.coin_ledger where reason = 'comeback'), 'comeback:' || pg_temp.wk(2), 'comeback ref is the missed week');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select is((select streak from public.weekly_streak()), 1, 'failed comeback resets; the plain-target week starts a new streak');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000007","role":"authenticated"}', true);
select is((select row(streak, comeback_week)::text from public.weekly_streak()), format('(1,%s)', pg_temp.wk(1)), 'comeback quest open for last week');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000009","role":"authenticated"}', true);
select is((select row(streak, shields_held, comeback_week)::text from public.weekly_streak()), '(0,1,)', 'a miss at run 0 spends no shield and opens no quest');
select is((select count(*)::int from public.streak_shield_events where kind = 'consumed'), 0, 'no consumption at run 0');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000010","role":"authenticated"}', true);
select is((select row(streak, comeback_week)::text from public.weekly_streak()), format('(1,%s)', pg_temp.wk(1)), 'repair week at plain target: quest still open, run unchanged');
reset role;
select pg_temp.train(10, 0, 1);
set local role authenticated;
select is((select row(streak, comeback_week)::text from public.weekly_streak()), '(2,)', 'target + 1 in the current week repairs (+1)');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000011","role":"authenticated"}', true);
select is((select row(streak, shields_held)::text from public.weekly_streak()), '(3,0)', 'consumed event on a hit week still spends a shield; same-week shield protects the miss');
select is((select week_start from public.streak_shield_events where kind = 'consumed' and week_start <> pg_temp.wk(2)), pg_temp.wk(3), 'the week-3 miss consumed the shield bought that week');

-- ---------------------------------------------------------------- timezone (users 12, 13: America/Mexico_City, UTC-6)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000012","role":"authenticated"}', true);
select is((select timezone from public.profiles), 'UTC', 'timezone defaults to UTC');
select throws_ok($$update public.profiles set timezone = 'UTC+6'$$, '23514', null, 'POSIX offsets are rejected');
select throws_ok($$update public.profiles set timezone = 'Mars/Olympus'$$, '23514', null, 'unknown zones are rejected');
update public.profiles set timezone = 'America/Mexico_City';
select is((select timezone from public.profiles), 'America/Mexico_City', 'owner sets an IANA timezone');
reset role;
update public.profiles set timezone = 'America/Mexico_City' where id = '00000000-0000-4000-8000-000000000013';
-- user 12: Saturday 10:00 and Sunday 23:00 local of last week (Sunday 23:00 local = Monday 05:00 UTC, this week).
insert into public.workout_sessions (user_id, status, started_at, ended_at, active_seconds)
select '00000000-0000-4000-8000-000000000012', 'completed', t, t + interval '20 minutes', 900
from (values ((pg_temp.wk(1) + 5)::timestamp + interval '10 hours'), ((pg_temp.wk(1) + 6)::timestamp + interval '23 hours')) v(l),
  lateral (select l at time zone 'America/Mexico_City' as t) x;
-- user 13: three workouts on the morning of 2026-11-03 local, one at 20:00 local (02:00 UTC on 11-04), one the next local morning.
insert into public.workout_sessions (id, user_id, status, started_at, ended_at, active_seconds) values
  ('13000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000013', 'completed', '2026-11-03 08:00-06', '2026-11-03 08:20-06', 900),
  ('13000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000013', 'completed', '2026-11-03 09:00-06', '2026-11-03 09:20-06', 900),
  ('13000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000013', 'completed', '2026-11-03 10:00-06', '2026-11-03 10:20-06', 900),
  ('13000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000013', 'completed', '2026-11-03 20:00-06', '2026-11-03 20:20-06', 900),
  ('13000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000013', 'completed', '2026-11-04 08:00-06', '2026-11-04 08:20-06', 900);
select is((select count(*)::int from public.coin_ledger where ref = '13000000-0000-4000-8000-000000000004'), 0, 'daily cap uses the local day (20:00 local is still 11-03)');
select is((select count(*)::int from public.coin_ledger where ref = '13000000-0000-4000-8000-000000000005'), 1, 'next local morning earns again');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000012","role":"authenticated"}', true);
select is((select row(week_hit, coins_awarded)::text from public.claim_week_rewards(pg_temp.wk(1))), '(t,30)', 'Sunday 23:00 local counts in that local week');
reset role;

-- ---------------------------------------------------------------- shop (user 8)
reset role;
-- The MVP ships cosmetics inactive; this test is about the purchase mechanics.
update public.shop_items set active = true where id in ('b0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000003');
insert into public.coin_ledger (user_id, amount, reason, ref) values ('00000000-0000-4000-8000-000000000008', 500, 'week_hit', 'test:1');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000008","role":"authenticated"}', true);
select is(public.purchase_item('b0000000-0000-4000-8000-000000000002'), 440, 'cosmetic bought, new balance returned');
select throws_ok($$select public.purchase_item('b0000000-0000-4000-8000-000000000002')$$, 'P0001', 'already_owned', 'cannot buy twice');
select is(public.purchase_item('b0000000-0000-4000-8000-000000000001'), 340, 'first shield');
select is(public.purchase_item('b0000000-0000-4000-8000-000000000001'), 240, 'second shield');
select throws_ok($$select public.purchase_item('b0000000-0000-4000-8000-000000000001')$$, 'P0001', 'shield_limit', 'max 2 shields held');
select is(public.purchase_item('b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001'), 160, 'request id purchase');
select is(public.purchase_item('b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001'), 160, 'same request id is a no-op');
select throws_ok($$select public.purchase_item(gen_random_uuid())$$, 'P0001', 'item_not_found', 'unknown item');

-- assign_plan: the first assignment (onboarding) may be a priced plan; later switches need the unlock.
select lives_ok($$select public.assign_plan('a0000000-0000-4000-8000-000000000006')$$, 'onboarding may assign a priced plan');
select lives_ok($$select public.assign_plan('a0000000-0000-4000-8000-000000000001')$$, 'switch to a free plan');
select throws_ok($$select public.assign_plan('a0000000-0000-4000-8000-000000000010')$$, 'P0001', 'plan_locked', 'locked plan is refused');
select throws_ok($$select public.purchase_item('b0000000-0000-4000-8000-000000000110')$$, 'P0001', 'insufficient_coins', 'not enough coins');
reset role;
insert into public.coin_ledger (user_id, amount, reason, ref) values ('00000000-0000-4000-8000-000000000008', 100, 'week_hit', 'test:2');
set local role authenticated;
select is(public.purchase_item('b0000000-0000-4000-8000-000000000110'), 10, 'program unlocked');
select lives_ok($$select public.assign_plan('a0000000-0000-4000-8000-000000000010')$$, 'unlocked plan can be assigned');

select * from finish();
rollback;
