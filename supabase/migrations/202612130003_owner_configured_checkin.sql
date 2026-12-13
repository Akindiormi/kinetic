-- Owner-controlled front-desk check-in with privacy-preserving member lookup.
create or replace function public.record_staff_checkin(
  p_location_id uuid,
  p_member_email text,
  p_method text default 'staff_search'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member_id uuid;
  v_enabled boolean := false;
  v_methods jsonb := '[]'::jsonb;
  v_checkin_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_location_role(p_location_id, array['owner','management','reception','staff']) then
    raise exception 'You are not allowed to record attendance at this location';
  end if;
  if p_method not in ('staff_search','manual') then
    raise exception 'Unsupported staff check-in method';
  end if;

  select ps.enabled, coalesce(ps.configuration -> 'enabled_methods', '[]'::jsonb)
    into v_enabled, v_methods
  from public.policy_settings ps
  where ps.location_id = p_location_id and ps.policy_key = 'check_in';

  if not coalesce(v_enabled, false) or not (coalesce(v_methods, '[]'::jsonb) ? p_method) then
    raise exception 'This check-in method is not enabled by the gym';
  end if;

  select u.id into v_member_id
  from auth.users u
  join public.role_assignments ra on ra.user_id = u.id
  where lower(u.email) = lower(trim(p_member_email))
    and ra.role = 'member'
    and (ra.location_id = p_location_id or ra.location_id is null)
  limit 1;

  if v_member_id is null then raise exception 'No member account found for that email at this location'; end if;

  insert into public.check_ins(user_id, location_id, method, checked_in_by)
  values (v_member_id, p_location_id, p_method, auth.uid())
  returning id into v_checkin_id;

  insert into public.audit_log(actor_id, location_id, action, resource_type, resource_id, metadata)
  values (auth.uid(), p_location_id, 'member.checked_in', 'check_in', v_checkin_id::text,
    jsonb_build_object('method', p_method));

  return jsonb_build_object('result','checked_in','check_in_id',v_checkin_id);
end;
$$;

revoke all on function public.record_staff_checkin(uuid, text, text) from public;
grant execute on function public.record_staff_checkin(uuid, text, text) to authenticated;

create index if not exists check_ins_member_time_idx
on public.check_ins(user_id, checked_in_at desc);

-- Force attendance writes through the policy-checked security-definer RPC.
drop policy if exists "check_ins_staff_insert" on public.check_ins;

-- Front-desk staff can review attendance at locations where they are assigned.
drop policy if exists "check_ins_self_or_staff_read" on public.check_ins;
drop policy if exists "check_ins_self_or_staff" on public.check_ins;
create policy "check_ins_self_or_staff_read" on public.check_ins
for select using (
  user_id = auth.uid()
  or public.has_location_role(location_id, array['staff','reception','management','owner'])
);
