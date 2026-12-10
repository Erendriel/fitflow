-- Coach companion choice (Gymbro / Gymsis) and the equipped sweatband cosmetic.
-- Both live on profiles: the row exists from sign-up, so the choice can be saved during onboarding.

alter table public.profiles
  add column coach text not null default 'bro' check (coach in ('bro', 'sis')),
  add column coach_band text;

-- A band can only be equipped if the user owns that cosmetic. Checked in a trigger because it
-- reads other tables; security definer so it can see shop_items/user_unlocks regardless of grants.
create function public._check_coach_band() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.coach_band is not null and new.coach_band is distinct from old.coach_band and not exists (
    select 1
    from public.user_unlocks u
    join public.shop_items i on i.id = u.item_id
    where u.user_id = new.id and i.kind = 'cosmetic' and i.code = new.coach_band
  ) then
    raise exception 'cosmetic_not_owned' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function public._check_coach_band() from public, anon, authenticated;

create trigger profiles_check_coach_band
  before update of coach_band on public.profiles
  for each row execute function public._check_coach_band();
