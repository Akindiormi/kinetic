-- Allow location owners and managers to read member profiles for their own gym only.
-- Member profile access is derived from an existing membership or location-scoped member role.
drop policy if exists "profiles_location_staff_read_members" on public.profiles;
create policy "profiles_location_staff_read_members" on public.profiles
for select to authenticated
using (
  exists (
    select 1
    from public.role_assignments member_role
    where member_role.user_id = profiles.id
      and member_role.role = 'member'
      and member_role.location_id is not null
      and public.has_location_role(member_role.location_id, array['owner','management'])
  )
  or exists (
    select 1
    from public.memberships m
    where m.user_id = profiles.id
      and m.location_id is not null
      and public.has_location_role(m.location_id, array['owner','management'])
  )
);
