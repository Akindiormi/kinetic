-- Restrict membership enquiry updates to reviewed status and internal note only.
drop policy if exists "membership_requests_staff_update" on public.membership_requests;
create or replace function public.update_membership_request(
 p_request_id uuid,
 p_status text,
 p_staff_note text
) returns void
language plpgsql
security definer
set search_path=public
as $$
declare v_location_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_status not in ('reviewing','contacted','declined') then raise exception 'Invalid request status'; end if;
 select location_id into v_location_id from public.membership_requests where id=p_request_id for update;
 if v_location_id is null then raise exception 'Membership request not found'; end if;
 if not public.has_location_role(v_location_id,array['owner','management','reception','staff']) then
  raise exception 'Not authorized to manage this request';
 end if;
 update public.membership_requests
 set status=p_status,
     staff_note=nullif(left(trim(coalesce(p_staff_note,'')),1000),''),
     reviewed_by=auth.uid(),
     reviewed_at=now(),
     updated_at=now()
 where id=p_request_id;
end;
$$;
revoke all on function public.update_membership_request(uuid,text,text) from public;
grant execute on function public.update_membership_request(uuid,text,text) to authenticated;
