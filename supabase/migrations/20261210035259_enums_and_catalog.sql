-- Enums and the read-only workout catalog (docs/architecture.md §4).

create type public.fitness_goal as enum ('lose_weight', 'build_muscle', 'improve_endurance', 'stay_active', 'general_fitness');
create type public.experience_level as enum ('beginner', 'intermediate', 'advanced');
create type public.training_location as enum ('home', 'gym', 'outdoors');
create type public.equipment as enum ('none', 'dumbbells', 'resistance_bands', 'full_gym');
create type public.exercise_category as enum ('full_body', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio');
create type public.session_status as enum ('completed', 'cancelled');

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 100),
  description text not null,
  instructions text[] not null default '{}',
  tips text[] not null default '{}',
  category public.exercise_category not null,
  muscle_groups text[] not null default '{}',
  difficulty public.experience_level not null,
  equipment public.equipment[] not null check (cardinality(equipment) > 0),
  image_url text,
  video_url text,
  default_reps int check (default_reps > 0),
  default_seconds int check (default_seconds > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercises_reps_xor_seconds check ((default_reps is null) <> (default_seconds is null))
);
create index exercises_category_idx on public.exercises (category);
create index exercises_equipment_gin_idx on public.exercises using gin (equipment);

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  description text not null,
  goal public.fitness_goal not null,
  level public.experience_level not null,
  weeks int not null check (weeks between 1 and 52),
  sessions_per_week int not null check (sessions_per_week between 1 and 7),
  location public.training_location not null,
  equipment public.equipment[] not null check (cardinality(equipment) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plan_sessions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.workout_plans (id) on delete cascade,
  position int not null check (position >= 1),
  name text not null check (char_length(name) between 1 and 100),
  est_minutes int not null check (est_minutes between 1 and 240),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, position)
);

create table public.plan_session_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_session_id uuid not null references public.plan_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  position int not null check (position >= 1),
  sets int not null check (sets >= 1),
  reps int check (reps > 0),
  seconds int check (seconds > 0),
  rest_seconds int not null default 60 check (rest_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_session_exercises_reps_xor_seconds check ((reps is null) <> (seconds is null)),
  unique (plan_session_id, position) -- also serves the (plan_session_id, position) lookup index
);
create index plan_session_exercises_exercise_idx on public.plan_session_exercises (exercise_id);
