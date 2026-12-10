begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@test.local');

select throws_ok($$insert into public.exercises (slug, name, description, category, difficulty, equipment, default_reps, default_seconds)
  values ('both', 'Both', 'x', 'core', 'beginner', '{none}', 10, 30)$$, '23514', null, 'exercise with reps and seconds is rejected');
select throws_ok($$insert into public.exercises (slug, name, description, category, difficulty, equipment)
  values ('neither', 'Neither', 'x', 'core', 'beginner', '{none}')$$, '23514', null, 'exercise with neither reps nor seconds is rejected');
select throws_ok($$insert into public.exercises (slug, name, description, category, difficulty, equipment, default_reps)
  values ('noequip', 'No equip', 'x', 'core', 'beginner', '{}', 10)$$, '23514', null, 'exercise with empty equipment is rejected');
select throws_ok($$insert into public.plan_session_exercises (plan_session_id, exercise_id, position, sets, reps, seconds, rest_seconds)
  values ('b0000000-0000-4000-8000-000001000100', 'e0000000-0000-4000-8000-000000000006', 99, 3, 10, 30, 60)$$, '23514', null, 'plan exercise with reps and seconds is rejected');

select lives_ok($$insert into public.plan_assignments (user_id, plan_id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'a0000000-0000-4000-8000-000000000001')$$, 'first active assignment');
select throws_ok($$insert into public.plan_assignments (user_id, plan_id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'a0000000-0000-4000-8000-000000000002')$$, '23505', null, 'second active assignment is rejected');
select lives_ok($$update public.plan_assignments set ended_on = current_date where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  insert into public.plan_assignments (user_id, plan_id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'a0000000-0000-4000-8000-000000000002')$$, 'new active assignment after ending the old one');

select throws_ok($$insert into public.user_preferences (user_id, goal, level, days_per_week, session_minutes, location, equipment)
  values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'stay_active', 'beginner', 8, 30, 'home', '{none}')$$, '23514', null, 'days_per_week > 7 is rejected');
select throws_ok($$insert into public.user_preferences (user_id, goal, level, days_per_week, session_minutes, location, equipment)
  values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'stay_active', 'beginner', 3, 30, 'home', '{}')$$, '23514', null, 'empty preference equipment is rejected');
select throws_ok($$update public.profiles set age = 12 where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'$$, '23514', null, 'age under 13 is rejected');
select throws_ok($$insert into public.workout_sessions (user_id, status, started_at, ended_at)
  values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'completed', now(), now() - interval '1 minute')$$, '23514', null, 'ended_at before started_at is rejected');
select throws_ok($$insert into public.user_achievements (user_id, code) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'unknown_code')$$, '23514', null, 'unknown achievement code is rejected');

select * from finish();
rollback;
