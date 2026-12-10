-- Planned training weekdays (ISO 1 = Monday .. 7 = Sunday). Drives the coach's hour-by-hour mood
-- and rest-day tips. Null = not chosen yet: the client falls back to an even spread of days_per_week.

-- Check constraints can't hold subqueries, so distinctness lives in an immutable helper.
create function public.has_distinct_items(p smallint[]) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(p) = (select count(distinct d) from unnest(p) d)
$$;

alter table public.user_preferences
  add column training_days smallint[]
    check (
      training_days is null or (
        cardinality(training_days) = days_per_week
        and training_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
        and public.has_distinct_items(training_days)
      )
    );
