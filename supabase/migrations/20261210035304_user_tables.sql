-- Per-user tables. Every user_id defaults to auth.uid() and cascades from profiles.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text check (char_length(name) between 1 and 100),
  age int check (age between 13 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  goal public.fitness_goal not null,
  level public.experience_level not null,
  days_per_week int not null check (days_per_week between 1 and 7),
  session_minutes int not null check (session_minutes between 10 and 120),
  location public.training_location not null,
  equipment public.equipment[] not null check (cardinality(equipment) > 0),
  onboarded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plan_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  plan_id uuid not null references public.workout_plans (id),
  started_on date not null default current_date,
  ended_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_on is null or ended_on >= started_on)
);
create unique index plan_assignments_one_active_per_user on public.plan_assignments (user_id) where ended_on is null;
create index plan_assignments_user_idx on public.plan_assignments (user_id, started_on desc);
create index plan_assignments_plan_idx on public.plan_assignments (plan_id);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(), -- normally supplied by the client (offline outbox)
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  plan_session_id uuid references public.plan_sessions (id) on delete set null,
  status public.session_status not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  active_seconds int not null default 0 check (active_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at >= started_at)
);
create index workout_sessions_user_started_idx on public.workout_sessions (user_id, started_at desc);
create index workout_sessions_plan_session_idx on public.workout_sessions (plan_session_id);

create table public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  position int not null check (position >= 1),
  sets_done int not null default 0 check (sets_done >= 0),
  reps_done int check (reps_done >= 0),
  seconds_done int check (seconds_done >= 0),
  skipped boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, position) -- also serves the session_id lookup index
);
create index session_exercises_exercise_idx on public.session_exercises (exercise_id);

create table public.user_favorites (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);
create index user_favorites_exercise_idx on public.user_favorites (exercise_id);

create table public.user_achievements (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  code text not null check (code in ('first_step', 'consistency', 'one_week_strong', 'getting_stronger', 'dedicated')),
  unlocked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, code)
);
