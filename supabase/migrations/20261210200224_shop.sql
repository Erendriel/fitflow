-- Phase D shop (docs/product/v2-plan.md §10): catalog of items bought with coins, per-user unlocks,
-- coin-priced programs, purchase_item RPC, and assign_plan refusing locked programs.

create type public.shop_item_kind as enum ('streak_shield', 'program_unlock', 'cosmetic');

create table public.shop_items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind public.shop_item_kind not null,
  title text not null check (char_length(title) between 1 and 100),
  price int not null check (price > 0),
  plan_id uuid references public.workout_plans (id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'program_unlock') = (plan_id is not null))
);
create unique index shop_items_one_unlock_per_plan on public.shop_items (plan_id) where plan_id is not null;

-- Programs and cosmetics the user owns. Shields are not unlocks: they live in streak_shield_events.
create table public.user_unlocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.shop_items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index user_unlocks_item_idx on public.user_unlocks (item_id);

-- null = free. A priced plan needs an active program_unlock item to be bought through.
alter table public.workout_plans add column coin_price int check (coin_price > 0);

create trigger set_updated_at before update on public.shop_items for each row execute function public.set_updated_at();

alter table public.shop_items enable row level security;
alter table public.user_unlocks enable row level security;
revoke all on public.shop_items, public.user_unlocks from anon, authenticated;
grant select on public.shop_items, public.user_unlocks to authenticated;
create policy "catalog read" on public.shop_items for select to authenticated using (true);
create policy "own rows select" on public.user_unlocks for select to authenticated using (user_id = (select auth.uid()));

-- Buys one item for the caller and returns the new coin balance. One transaction under the user's economy lock:
-- check balance and limits, write the debit (reason 'purchase', ref '<code>:<request id>'), then the unlock or
-- the 'bought' shield event. p_request_id makes a retry of the same request a no-op (returns the balance).
-- Errors (message): 'item_not_found' (missing or inactive), 'already_owned', 'shield_limit' (2 held),
-- 'insufficient_coins'; 42501 when not signed in.
create function public.purchase_item(p_item_id uuid, p_request_id uuid default null) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  item public.shop_items;
  v_ref text;
  v_balance int;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select * into item from public.shop_items where id = p_item_id and active;
  if not found then raise exception 'item_not_found'; end if;
  v_ref := item.code || ':' || coalesce(p_request_id, gen_random_uuid());

  perform public._lock_user(uid);
  select coalesce(sum(c.amount), 0)::int into v_balance from public.coin_ledger c where c.user_id = uid;
  if exists (select 1 from public.coin_ledger c where c.user_id = uid and c.reason = 'purchase' and c.ref = v_ref) then
    return v_balance; -- replay of a request that already went through
  end if;

  if item.kind = 'streak_shield' then
    perform count(*) from public._streak_walk(uid); -- record shields consumed by missed weeks first
    if public._shields_held(uid) >= 2 then raise exception 'shield_limit'; end if;
  elsif exists (select 1 from public.user_unlocks u where u.user_id = uid and u.item_id = item.id) then
    raise exception 'already_owned';
  end if;
  if v_balance < item.price then raise exception 'insufficient_coins'; end if;

  insert into public.coin_ledger (user_id, amount, reason, ref) values (uid, -item.price, 'purchase', v_ref);
  if item.kind = 'streak_shield' then
    insert into public.streak_shield_events (user_id, week_start, kind) values (uid, public.week_of(now()), 'bought');
  else
    insert into public.user_unlocks (user_id, item_id) values (uid, item.id);
  end if;
  return v_balance - item.price;
end;
$$;
revoke execute on function public.purchase_item(uuid, uuid) from public, anon;
grant execute on function public.purchase_item(uuid, uuid) to authenticated;

-- assign_plan, now refusing a coin-priced plan the caller has not unlocked ('plan_locked').
-- Exception: the caller's very first assignment (onboarding assigns the recommended plan, which can be a
-- priced advanced plan; onboarding must never dead-end). Everything else is unchanged from 20261210040653.
create or replace function public.assign_plan(p_plan_id uuid) returns public.plan_assignments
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

  if exists (select 1 from public.workout_plans p where p.id = p_plan_id and p.coin_price is not null)
     and exists (select 1 from public.plan_assignments a where a.user_id = uid)
     and not exists (select 1 from public.user_unlocks u join public.shop_items i on i.id = u.item_id
                     where u.user_id = uid and i.plan_id = p_plan_id) then
    raise exception 'plan_locked';
  end if;

  update public.plan_assignments set ended_on = current_date
  where user_id = uid and ended_on is null;

  insert into public.plan_assignments (user_id, plan_id) values (uid, p_plan_id)
  returning * into result;
  return result;
end;
$$;
