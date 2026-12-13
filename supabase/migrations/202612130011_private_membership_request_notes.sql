-- Internal staff notes must not be readable through a member's own request row.
create table if not exists public.membership_request_internal_notes (
 request_id uuid primary key references public.membership_requests(id) on delete cascade,
 note text,
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now()
);
alter table public.membership_request_internal_notes enable row level security;
create policy "membership_request_internal_notes_staff_read"
 on public.membership_request_internal_notes for select to authenticated
 using (exists (
  select 1 from public.membership_requests r
  where r.id=membership_request_internal_notes.request_id
   and public.has_location_role(r.location_id,array['owner','management','reception','staff'])
 ));
create policy "membership_request_internal_notes_staff_insert"
 on public.membership_request_internal_notes for insert to authenticated
 with check (exists (
  select 1 from public.membership_requests r
  where r.id=membership_request_internal_notes.request_id
   and public.has_location_role(r.location_id,array['owner','management','reception','staff'])
 ));
create policy "membership_request_internal_notes_staff_update"
 on public.membership_request_internal_notes for update to authenticated
 using (exists (
  select 1 from public.membership_requests r
  where r.id=membership_request_internal_notes.request_id
   and public.has_location_role(r.location_id,array['owner','management','reception','staff'])
 ))
 with check (exists (
  select 1 from public.membership_requests r
  where r.id=membership_request_internal_notes.request_id
   and public.has_location_role(r.location_id,array['owner','management','reception','staff'])
 ));
insert into public.membership_request_internal_notes(request_id,note,updated_at)
select id,staff_note,coalesce(updated_at,now()) from public.membership_requests
where staff_note is not null
on conflict(request_id) do update set note=excluded.note,updated_at=excluded.updated_at;
alter table public.membership_requests drop column if exists staff_note;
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
 set status=p_status,reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now()
 where id=p_request_id;
 insert into public.membership_request_internal_notes(request_id,note,updated_by,updated_at)
 values(p_request_id,nullif(left(trim(coalesce(p_staff_note,'')),1000),''),auth.uid(),now())
 on conflict(request_id) do update set note=excluded.note,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
end;
$$;
