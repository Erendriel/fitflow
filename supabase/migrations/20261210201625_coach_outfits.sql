-- Coach outfits: equipped like the sweatband, null = the free starter outfit.
-- Replaces the band-only ownership check with one that covers both cosmetic slots.

alter table public.profiles add column coach_outfit text;

create or replace function public._check_coach_band() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  foreach v_code in array array[
    case when new.coach_band is distinct from old.coach_band then new.coach_band end,
    case when new.coach_outfit is distinct from old.coach_outfit then new.coach_outfit end
  ] loop
    if v_code is not null and not exists (
      select 1
      from public.user_unlocks u
      join public.shop_items i on i.id = u.item_id
      where u.user_id = new.id and i.kind = 'cosmetic' and i.code = v_code
    ) then
      raise exception 'cosmetic_not_owned' using errcode = 'P0001';
    end if;
  end loop;
  return new;
end $$;

drop trigger profiles_check_coach_band on public.profiles;
create trigger profiles_check_coach_cosmetics
  before update of coach_band, coach_outfit on public.profiles
  for each row execute function public._check_coach_band();
