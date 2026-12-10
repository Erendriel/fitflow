-- updated_at maintenance and profile creation on sign-up.

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['exercises', 'workout_plans', 'plan_sessions', 'plan_session_exercises', 'profiles',
    'user_preferences', 'plan_assignments', 'workout_sessions', 'session_exercises', 'user_favorites', 'user_achievements'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

create function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, nullif(left(trim(new.raw_user_meta_data ->> 'name'), 100), ''));
  return new;
end;
$$;

-- Only the auth trigger may call it.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
