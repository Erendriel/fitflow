-- assign_plan: switch the caller's active plan in one transaction.
-- security invoker, so RLS on plan_assignments still applies; it only ever touches auth.uid()'s rows.
-- Idempotent: re-assigning the plan that is already active returns the existing row unchanged,
-- so a double tap or a retry after a network error never leaves two active assignments.

create function public.assign_plan(p_plan_id uuid) returns public.plan_assignments
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  result public.plan_assignments;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- Serialize concurrent calls for the same user (two devices, double tap) on their profile row.
  perform 1 from public.profiles where id = uid for update;

  select * into result from public.plan_assignments
  where user_id = uid and ended_on is null and plan_id = p_plan_id;
  if found then
    return result;
  end if;

  update public.plan_assignments set ended_on = current_date
  where user_id = uid and ended_on is null;

  insert into public.plan_assignments (user_id, plan_id) values (uid, p_plan_id)
  returning * into result;
  return result;
end;
$$;

revoke execute on function public.assign_plan(uuid) from public, anon;
grant execute on function public.assign_plan(uuid) to authenticated;
