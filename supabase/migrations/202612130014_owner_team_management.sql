-- Owner-controlled location team administration. Global owner grants remain out of scope.
create or replace function public.list_location_role_assignments(p_location_id uuid)
returns table(assignment_id uuid,user_id uuid,full_name text,email text,role text,created_at timestamptz)
language plpgsql
security definer
set search_path=public
as $$
begin
 if auth.uid() is null or not public.has_location_role(p_location_id,array['owner']) then
  raise exception 'Only this location owner can view team assignments';
 end if;
 return query
 select ra.id,ra.user_id,coalesce(nullif(p.full_name,''),'Team member'),u.email::text,ra.role,ra.created_at
 from public.role_assignments ra
 join auth.users u on u.id=ra.user_id
 left join public.profiles p on p.id=ra.user_id
 where ra.location_id=p_location_id
 order by ra.created_at desc;
end;
$$;
revoke all on function public.list_location_role_assignments(uuid) from public;
grant execute on function public.list_location_role_assignments(uuid) to authenticated;

create or replace function public.find_location_user_by_email(p_location_id uuid,p_email text)
returns table(user_id uuid,full_name text,email text)
language plpgsql
security definer
set search_path=public
as $$
begin
 if auth.uid() is null or not public.has_location_role(p_location_id,array['owner']) then
  raise exception 'Only this location owner can search for team members';
 end if;
 return query
 select u.id,coalesce(nullif(p.full_name,''),'New team member'),u.email::text
 from auth.users u
 left join public.profiles p on p.id=u.id
 where lower(u.email)=lower(trim(p_email))
 limit 1;
end;
$$;
revoke all on function public.find_location_user_by_email(uuid,text) from public;
grant execute on function public.find_location_user_by_email(uuid,text) to authenticated;

create or replace function public.remove_location_role(p_assignment_id uuid)
returns void
language plpgsql
security definer
set search_path=public
as $$
declare v_location_id uuid;v_role text;v_user_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select location_id,role,user_id into v_location_id,v_role,v_user_id
 from public.role_assignments where id=p_assignment_id for update;
 if v_location_id is null then raise exception 'Role assignment not found'; end if;
 if not public.has_location_role(v_location_id,array['owner']) then raise exception 'Only the location owner can remove roles'; end if;
 if v_role='owner' then raise exception 'Owner access cannot be removed here'; end if;
 delete from public.role_assignments where id=p_assignment_id;
 insert into public.audit_log(actor_id,location_id,action,resource_type,resource_id,metadata)
 values(auth.uid(),v_location_id,'role.removed','role_assignment',v_user_id::text,jsonb_build_object('role',v_role));
end;
$$;
revoke all on function public.remove_location_role(uuid) from public;
grant execute on function public.remove_location_role(uuid) to authenticated;
