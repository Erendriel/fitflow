-- RLS on every table. Catalog: authenticated read-only. User tables: owner only.
-- auth.uid() is wrapped in (select ...) so Postgres evaluates it once per statement.

alter table public.exercises enable row level security;
alter table public.workout_plans enable row level security;
alter table public.plan_sessions enable row level security;
alter table public.plan_session_exercises enable row level security;
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.plan_assignments enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.session_exercises enable row level security;
alter table public.user_favorites enable row level security;
alter table public.user_achievements enable row level security;

-- Grants: Supabase's default privileges give anon/authenticated everything; narrow them (defense in depth on top of RLS).
revoke all on public.exercises, public.workout_plans, public.plan_sessions, public.plan_session_exercises from anon, authenticated;
grant select on public.exercises, public.workout_plans, public.plan_sessions, public.plan_session_exercises to authenticated;

revoke all on public.profiles, public.user_preferences, public.plan_assignments, public.workout_sessions,
  public.session_exercises, public.user_favorites, public.user_achievements from anon, authenticated;
grant select, update on public.profiles to authenticated; -- rows are created by the sign-up trigger
grant select, insert, update, delete on public.user_preferences, public.plan_assignments, public.workout_sessions,
  public.session_exercises, public.user_favorites, public.user_achievements to authenticated;

-- Catalog
create policy "catalog read" on public.exercises for select to authenticated using (true);
create policy "catalog read" on public.workout_plans for select to authenticated using (true);
create policy "catalog read" on public.plan_sessions for select to authenticated using (true);
create policy "catalog read" on public.plan_session_exercises for select to authenticated using (true);

-- Profiles
create policy "own profile select" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Owner-only tables keyed by user_id
do $$
declare t text;
begin
  foreach t in array array['user_preferences', 'plan_assignments', 'workout_sessions', 'user_favorites', 'user_achievements'] loop
    execute format('create policy "own rows select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- session_exercises: through the parent workout_sessions row
create policy "own rows select" on public.session_exercises for select to authenticated using (
  exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
create policy "own rows insert" on public.session_exercises for insert to authenticated with check (
  exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
create policy "own rows update" on public.session_exercises for update to authenticated
  using (exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
create policy "own rows delete" on public.session_exercises for delete to authenticated using (
  exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
