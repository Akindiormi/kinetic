-- Secure, location-scoped member contact edits with an audit trail.
-- Only full_name and phone are mutable through this workflow.
create or replace function public.update_member_contact_details(
  p_member_id uuid,
  p_location_id uuid,
  p_full_name text,
  p_phone text
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text := nullif(trim(coalesce(p_full_name, '')), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_member_id is null or p_location_id is null then
    raise exception 'Member and location are required';
  end if;

  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Name must be between 2 and 120 characters';
  end if;

  if v_phone is not null and char_length(v_phone) > 40 then
    raise exception 'Phone number is too long';
  end if;

  if not public.has_location_role(p_location_id, array['owner','management']) then
    raise exception 'Not authorized to manage members at this location';
  end if;

  if not exists (
    select 1 from public.role_assignments
    where user_id = p_member_id
      and location_id = p_location_id
      and role = 'member'
  ) then
    raise exception 'Member is not assigned to this location';
  end if;

  update public.profiles
  set full_name = v_name,
      phone = v_phone,
      updated_at = now()
  where id = p_member_id;

  if not found then
    raise exception 'Member profile not found';
  end if;

  insert into public.audit_log (
    actor_id, location_id, action, resource_type, resource_id, metadata
  ) values (
    auth.uid(),
    p_location_id,
    'member_contact_updated',
    'profile',
    p_member_id::text,
    jsonb_build_object('changed_fields', jsonb_build_array('full_name','phone'))
  );
end;
$$;

revoke all on function public.update_member_contact_details(uuid,uuid,text,text) from public;
grant execute on function public.update_member_contact_details(uuid,uuid,text,text) to authenticated;
