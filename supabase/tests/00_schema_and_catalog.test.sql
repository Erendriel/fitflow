begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- RLS enabled on every public table
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0,
  'every public table has RLS enabled');
select is((select count(*)::int from pg_tables where schemaname = 'public'), 16, 'sixteen public tables exist');

-- Seed shape
select ok((select count(*) from public.exercises) between 32 and 40, '32-40 exercises seeded');
select is((select count(distinct category)::int from public.exercises), 8, 'every category has exercises');
select ok((select count(*) from public.workout_plans) between 8 and 10, '8-10 plans seeded');
select is((select count(distinct goal)::int from public.workout_plans), 5, 'every goal has a plan');
select is((select count(distinct location)::int from public.workout_plans), 3, 'every location has a plan');
select is(
  (select count(distinct level)::int from public.workout_plans
   where goal = 'general_fitness' and equipment = array['none']::public.equipment[]),
  3, 'a bodyweight general_fitness fallback plan exists for every level');
select is_empty($$
  select p.id from public.workout_plans p
  where p.sessions_per_week <> (select count(*) from public.plan_sessions s where s.plan_id = p.id)
$$, 'each plan has sessions_per_week sessions');
select is_empty($$
  select s.id from public.plan_sessions s
  where (select count(*) from public.plan_session_exercises e where e.plan_session_id = s.id) not between 4 and 7
$$, 'each plan session has 4-7 exercises');
select is_empty($$
  select p.id from public.workout_plans p
  where array(select unnest(p.equipment) order by 1)
     <> array(select distinct q from public.plan_sessions s
              join public.plan_session_exercises pse on pse.plan_session_id = s.id
              join public.exercises e on e.id = pse.exercise_id, unnest(e.equipment) q
              where s.plan_id = p.id order by 1)
$$, 'plan equipment equals the union of its exercises'' equipment');

-- Catalog access as an authenticated user
insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'catalog@test.local');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select ok((select count(*) from public.exercises) > 0, 'authenticated can read exercises');
select ok((select count(*) from public.workout_plans) > 0, 'authenticated can read workout_plans');
select ok((select count(*) from public.plan_sessions) > 0, 'authenticated can read plan_sessions');
select ok((select count(*) from public.plan_session_exercises) > 0, 'authenticated can read plan_session_exercises');
select throws_ok(
  $$insert into public.exercises (slug, name, description, category, difficulty, equipment, default_reps)
    values ('x', 'X', 'x', 'core', 'beginner', '{none}', 5)$$,
  '42501', null, 'authenticated cannot insert exercises');
select throws_ok($$update public.exercises set name = 'Hacked'$$, '42501', null, 'authenticated cannot update exercises');
select throws_ok($$delete from public.exercises$$, '42501', null, 'authenticated cannot delete exercises');
select throws_ok($$delete from public.workout_plans$$, '42501', null, 'authenticated cannot delete workout_plans');
select throws_ok($$update public.plan_session_exercises set sets = 99$$, '42501', null, 'authenticated cannot update plan_session_exercises');

-- anon has no catalog access
reset role;
set local role anon;
select throws_ok($$select * from public.exercises$$, '42501', null, 'anon cannot read exercises');
select throws_ok($$select * from public.workout_plans$$, '42501', null, 'anon cannot read workout_plans');

select * from finish();
rollback;
