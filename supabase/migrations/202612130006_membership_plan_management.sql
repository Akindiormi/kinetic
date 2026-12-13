-- Owner/management controls for location-specific membership plan catalogues.
drop policy if exists "membership_plans_staff_manage" on public.membership_plans;
create policy "membership_plans_staff_manage" on public.membership_plans
for all to authenticated
using (
  location_id is not null
  and public.has_location_role(location_id,array['owner','management'])
)
with check (
  location_id is not null
  and public.has_location_role(location_id,array['owner','management'])
);
create index if not exists membership_plans_location_active_idx
  on public.membership_plans(location_id,is_active,created_at desc);
