begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000c1', 'coach@test.local');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);

select is((select coach from public.profiles where id = auth.uid()), 'bro', 'coach defaults to Gymbro');
select lives_ok($$update public.profiles set coach = 'sis' where id = auth.uid()$$, 'owner can pick Gymsis');
select throws_ok($$update public.profiles set coach = 'owl' where id = auth.uid()$$, '23514', null, 'unknown coach rejected');
select throws_ok($$update public.profiles set coach_band = 'band-coral' where id = auth.uid()$$, 'P0001', 'cosmetic_not_owned', 'cannot equip an unowned band');

reset role;
insert into public.user_unlocks (user_id, item_id)
select '00000000-0000-4000-8000-0000000000c1', id from public.shop_items where code = 'band-coral';
set local role authenticated;
select lives_ok($$update public.profiles set coach_band = 'band-coral' where id = auth.uid()$$, 'owned band can be equipped');
select lives_ok($$update public.profiles set coach_band = null where id = auth.uid()$$, 'band can be removed');

select throws_ok($$update public.profiles set coach_outfit = 'outfit-boxer' where id = auth.uid()$$, 'P0001', 'cosmetic_not_owned', 'cannot equip an unowned outfit');
reset role;
insert into public.user_unlocks (user_id, item_id)
select '00000000-0000-4000-8000-0000000000c1', id from public.shop_items where code = 'outfit-boxer';
set local role authenticated;
select lives_ok($$update public.profiles set coach_outfit = 'outfit-boxer' where id = auth.uid()$$, 'owned outfit can be equipped');
select lives_ok($$update public.profiles set name = 'Coach fan' where id = auth.uid()$$, 'other profile edits are unaffected');

insert into public.user_preferences (user_id, goal, level, days_per_week, session_minutes, location, equipment, training_days)
values (auth.uid(), 'general_fitness', 'beginner', 3, 30, 'home', array['none']::public.equipment[], array[1, 3, 5]::smallint[]);
select throws_ok($$update public.user_preferences set training_days = array[1, 3]::smallint[] where user_id = auth.uid()$$, '23514', null, 'training days must match days per week');
select throws_ok($$update public.user_preferences set training_days = array[1, 1, 3]::smallint[] where user_id = auth.uid()$$, '23514', null, 'training days must be distinct');
select lives_ok($$update public.user_preferences set training_days = array[2, 4, 6]::smallint[] where user_id = auth.uid()$$, 'valid training days are saved');

select * from finish();
rollback;
