begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@test.local'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'e@test.local');
insert into public.plan_assignments (user_id, plan_id)
  values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'a0000000-0000-4000-8000-000000000003');

select function_privs_are('public', 'assign_plan', array['uuid'], 'anon', array[]::text[], 'anon cannot execute assign_plan');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","role":"authenticated"}', true);

select is((select plan_id from public.assign_plan('a0000000-0000-4000-8000-000000000001')),
  'a0000000-0000-4000-8000-000000000001'::uuid, 'first call assigns the plan');
select is((select count(*)::int from public.plan_assignments where ended_on is null), 1, 'one active assignment');

select is((select id from public.assign_plan('a0000000-0000-4000-8000-000000000001')),
  (select id from public.plan_assignments where ended_on is null), 're-assigning the same plan returns the existing row');
select is((select count(*)::int from public.plan_assignments), 1, 're-run is idempotent: no new row');

select lives_ok($$select public.assign_plan('a0000000-0000-4000-8000-000000000002')$$, 'switching plans');
select is((select plan_id from public.plan_assignments where ended_on is null),
  'a0000000-0000-4000-8000-000000000002'::uuid, 'new plan is the active one');
select is((select count(*)::int from public.plan_assignments where ended_on is not null), 1, 'old assignment ended, kept as history');

select throws_ok($$select public.assign_plan('ffffffff-0000-4000-8000-000000000000')$$, '23503', null, 'unknown plan is rejected');

-- Other users are untouched (RLS hides and protects their rows).
reset role;
select is((select count(*)::int from public.plan_assignments where user_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' and ended_on is null), 1,
  'another user''s active assignment is untouched');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok($$select public.assign_plan('a0000000-0000-4000-8000-000000000001')$$, '42501', null, 'requires a signed-in user');

select * from finish();
rollback;
