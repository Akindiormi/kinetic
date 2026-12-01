-- Bootstrap the first gym location for an already-provisioned global owner.
-- The owner role is assigned to the new location in the same transaction.

create or replace function public.create_owner_location(
  p_name text,
  p_timezone text default 'America/New_York',
  p_phone text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_location_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.role_assignments
    where user_id = auth.uid()
      and role = 'owner'
      and location_id is null
  ) then
    raise exception 'Global owner access required to create a location';
  end if;

  if nullif(trim(p_name), '') is null then
    raise exception 'Gym location name is required';
  end if;

  if not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception 'Choose a valid timezone';
  end if;

  insert into public.locations (name, timezone, phone)
  values (trim(p_name), p_timezone, nullif(trim(p_phone), ''))
  returning id into new_location_id;

  insert into public.role_assignments (user_id, location_id, role)
  values (auth.uid(), new_location_id, 'owner')
  on conflict (user_id, location_id, role) do nothing;

  insert into public.audit_log (
    actor_id, location_id, action, resource_type, resource_id, metadata
  )
  values (
    auth.uid(),
    new_location_id,
    'location.created',
    'location',
    new_location_id::text,
    jsonb_build_object('name', trim(p_name), 'timezone', p_timezone)
  );

  return new_location_id;
end;
$$;

revoke all on function public.create_owner_location(text, text, text) from public;
grant execute on function public.create_owner_location(text, text, text) to authenticated;
