-- Location-scoped staff directory and safe task assignment.
create or replace function public.list_location_staff(p_location_id uuid)
returns table(user_id uuid, full_name text, role text)
language plpgsql
security definer
set search_path=public
as $$
begin
 if auth.uid() is null or not public.has_location_role(p_location_id,array['owner','management']) then
  raise exception 'Not authorized to view staff directory';
 end if;
 return query
 select ra.user_id,coalesce(nullif(p.full_name,''),'Team member'),ra.role
 from public.role_assignments ra
 left join public.profiles p on p.id=ra.user_id
 where ra.location_id=p_location_id
   and ra.role in ('trainer','reception','staff','management','owner')
 order by p.full_name nulls last,ra.role;
end;
$$;
revoke all on function public.list_location_staff(uuid) from public;
grant execute on function public.list_location_staff(uuid) to authenticated;

create or replace function public.assign_staff_task(p_task_id uuid,p_assignee_id uuid,p_due_at timestamptz)
returns void
language plpgsql
security definer
set search_path=public
as $$
declare v_location_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select location_id into v_location_id from public.staff_tasks where id=p_task_id for update;
 if v_location_id is null then raise exception 'Task not found'; end if;
 if not public.has_location_role(v_location_id,array['owner','management']) then
  raise exception 'Not authorized to assign this task';
 end if;
 if p_assignee_id is not null and not exists(
  select 1 from public.role_assignments ra
  where ra.user_id=p_assignee_id and ra.location_id=v_location_id
   and ra.role in ('trainer','reception','staff','management','owner')
 ) then raise exception 'Assignee is not staff at this location'; end if;
 if p_due_at is not null and p_due_at < now() then raise exception 'Due date must be in the future'; end if;
 update public.staff_tasks set assigned_to=p_assignee_id,due_at=p_due_at,updated_at=now() where id=p_task_id;
end;
$$;
revoke all on function public.assign_staff_task(uuid,uuid,timestamptz) from public;
grant execute on function public.assign_staff_task(uuid,uuid,timestamptz) to authenticated;
