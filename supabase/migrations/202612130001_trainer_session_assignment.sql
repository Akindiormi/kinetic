-- Coach assignment is restricted to trainers assigned to the class location (or global trainers).
create or replace function public.list_location_trainers(p_location_id uuid)
returns table(user_id uuid, full_name text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_location_role(p_location_id, array['owner','management']) then
    raise exception 'You are not allowed to manage this location';
  end if;
  return query
    select distinct p.id, coalesce(nullif(p.full_name,''), 'Trainer')
    from public.role_assignments ra
    join public.profiles p on p.id = ra.user_id
    where ra.role = 'trainer'
      and (ra.location_id = p_location_id or ra.location_id is null)
    order by 2, 1;
end;
$$;

create or replace function public.assign_session_coach(p_session_id uuid, p_coach_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_location_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select c.location_id into v_location_id
  from public.class_sessions s
  join public.classes c on c.id = s.class_id
  where s.id = p_session_id
  for update of s;
  if not found then raise exception 'Session not found'; end if;
  if not public.has_location_role(v_location_id, array['owner','management']) then
    raise exception 'You are not allowed to manage this location';
  end if;
  if p_coach_id is not null and not exists (
    select 1 from public.role_assignments ra
    where ra.user_id = p_coach_id and ra.role = 'trainer'
      and (ra.location_id = v_location_id or ra.location_id is null)
  ) then
    raise exception 'Selected user is not an assigned trainer for this location';
  end if;
  update public.class_sessions set coach_id = p_coach_id where id = p_session_id;
  return jsonb_build_object('result','assigned');
end;
$$;

revoke all on function public.list_location_trainers(uuid) from public;
revoke all on function public.assign_session_coach(uuid, uuid) from public;
grant execute on function public.list_location_trainers(uuid) to authenticated;
grant execute on function public.assign_session_coach(uuid, uuid) to authenticated;
