begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

-- Two users; the sign-up trigger creates their profiles.
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.local', '{"name":"Alice"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@test.local', '{}');

select is((select name from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'Alice', 'profile auto-created with name from metadata');
select ok(exists (select 1 from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and name is null), 'profile auto-created without a name');

-- Fixture rows for B, written as postgres (bypasses RLS).
insert into public.user_preferences (user_id, goal, level, days_per_week, session_minutes, location, equipment)
  values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'stay_active', 'beginner', 2, 20, 'home', '{none}');
insert into public.workout_sessions (id, user_id, status, started_at, ended_at, active_seconds)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'completed', now() - interval '30 minutes', now(), 1500);
insert into public.session_exercises (session_id, exercise_id, position, sets_done, reps_done)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000006', 1, 3, 10);
insert into public.user_favorites (user_id, exercise_id) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'e0000000-0000-4000-8000-000000000006');
insert into public.user_achievements (user_id, code) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'first_step');
insert into public.plan_assignments (user_id, plan_id) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'a0000000-0000-4000-8000-000000000001');

-- anon sees nothing of the user tables
set local role anon;
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read profiles');
select throws_ok($$select * from public.user_preferences$$, '42501', null, 'anon cannot read user_preferences');
select throws_ok($$select * from public.workout_sessions$$, '42501', null, 'anon cannot read workout_sessions');
select throws_ok($$select * from public.session_exercises$$, '42501', null, 'anon cannot read session_exercises');
reset role;

-- Act as user A
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}', true);

-- A: CRUD on own rows (user_id comes from the auth.uid() default)
select lives_ok($$insert into public.user_preferences (goal, level, days_per_week, session_minutes, location, equipment)
  values ('build_muscle', 'intermediate', 4, 45, 'gym', '{full_gym,dumbbells}')$$, 'A inserts own preferences');
select lives_ok($$update public.user_preferences set days_per_week = 5$$, 'A updates own preferences');
select is((select days_per_week from public.user_preferences), 5, 'A reads only own preferences (updated)');
select lives_ok($$insert into public.workout_sessions (id, status, started_at, ended_at, active_seconds)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'completed', now() - interval '20 minutes', now(), 1100)$$, 'A inserts own session with client id');
select lives_ok($$insert into public.session_exercises (session_id, exercise_id, position, sets_done, seconds_done)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000030', 1, 3, 30)$$, 'A inserts own session_exercises');
select lives_ok($$update public.session_exercises set skipped = true$$, 'A updates own session_exercises');
select lives_ok($$insert into public.user_favorites (exercise_id) values ('e0000000-0000-4000-8000-000000000030')$$, 'A adds a favorite');
select lives_ok($$insert into public.user_achievements (code) values ('first_step')$$, 'A unlocks an achievement');
select lives_ok($$insert into public.plan_assignments (plan_id) values ('a0000000-0000-4000-8000-000000000006')$$, 'A assigns a plan');
select lives_ok($$update public.profiles set name = 'Alice A', age = 30$$, 'A updates own profile');

-- A sees only own rows
select is((select count(*)::int from public.profiles), 1, 'A sees only own profile');
select is((select count(*)::int from public.workout_sessions), 1, 'A sees only own sessions');
select is((select count(*)::int from public.session_exercises where skipped), 1, 'A sees only own session_exercises');
select is((select count(*)::int from public.user_favorites), 1, 'A sees only own favorites');
select is((select count(*)::int from public.user_achievements), 1, 'A sees only own achievements');
select is((select count(*)::int from public.plan_assignments), 1, 'A sees only own plan assignment');

-- A cannot write rows for B
select throws_ok($$insert into public.workout_sessions (user_id, status, started_at, ended_at)
  values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'completed', now(), now())$$, '42501', null, 'A cannot insert a session for B');
select throws_ok($$insert into public.session_exercises (session_id, exercise_id, position)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000006', 2)$$, '42501', null, 'A cannot add exercises to B''s session');
select throws_ok($$insert into public.user_favorites (user_id, exercise_id)
  values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'e0000000-0000-4000-8000-000000000001')$$, '42501', null, 'A cannot insert a favorite for B');
select throws_ok($$insert into public.user_achievements (user_id, code)
  values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'dedicated')$$, '42501', null, 'A cannot insert an achievement for B');
select throws_ok($$update public.workout_sessions set user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$, '42501', null, 'A cannot move own session to B');

-- A's updates/deletes against B's rows silently affect nothing (checked as postgres below)
update public.user_preferences set days_per_week = 7 where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.profiles set name = 'Hacked' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.session_exercises set sets_done = 99 where session_id = 'bbbbbbbb-0000-4000-8000-000000000001';
delete from public.workout_sessions where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
delete from public.user_favorites where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
delete from public.user_achievements where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
delete from public.plan_assignments where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

-- A deletes own rows
select lives_ok($$delete from public.user_favorites$$, 'A deletes own favorite');
select lives_ok($$delete from public.user_achievements$$, 'A deletes own achievement');
select lives_ok($$delete from public.session_exercises$$, 'A deletes own session_exercises');
select lives_ok($$delete from public.workout_sessions$$, 'A deletes own session');
select lives_ok($$delete from public.user_preferences$$, 'A deletes own preferences');

reset role;
select is((select days_per_week from public.user_preferences where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 2, 'B preferences untouched by A');
select ok((select name is null from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'B profile untouched by A');
select is((select sets_done from public.session_exercises where session_id = 'bbbbbbbb-0000-4000-8000-000000000001'), 3, 'B session_exercises untouched by A');
select is((select count(*)::int from public.workout_sessions where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 1, 'B session not deleted by A');
select is((select count(*)::int from public.user_favorites where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 1, 'B favorite not deleted by A');
select is((select count(*)::int from public.user_achievements where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 1, 'B achievement not deleted by A');
select is((select count(*)::int from public.plan_assignments where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 1, 'B assignment not deleted by A');
select is((select count(*)::int from public.workout_sessions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0, 'A own session really deleted');

select * from finish();
rollback;
