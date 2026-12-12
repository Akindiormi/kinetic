-- Safe, policy-controlled class booking.
-- Booking is unavailable until an owner enables the class_booking policy for a location.
create or replace function public.book_class_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_class_id uuid;
  v_location_id uuid;
  v_capacity integer;
  v_starts_at timestamptz;
  v_session_status text;
  v_class_active boolean;
  v_policy_enabled boolean := false;
  v_waitlist_enabled boolean := false;
  v_require_approval boolean := false;
  v_booked_count integer := 0;
  v_waitlist_position integer;
  v_booking_id uuid;
  v_existing_status text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select s.class_id, c.location_id, coalesce(s.capacity_override, c.capacity),
         s.starts_at, s.status, c.is_active
    into v_class_id, v_location_id, v_capacity, v_starts_at, v_session_status, v_class_active
  from public.class_sessions s
  join public.classes c on c.id = s.class_id
  where s.id = p_session_id
  for update of s;

  if not found then raise exception 'Session not found'; end if;
  if v_session_status <> 'scheduled' or not v_class_active then
    raise exception 'This session is not available for booking';
  end if;
  if v_starts_at <= now() then raise exception 'Booking for this session has closed'; end if;

  select ps.enabled,
         coalesce((ps.configuration ->> 'waitlist_enabled')::boolean, false),
         coalesce((ps.configuration ->> 'require_approval')::boolean, false)
    into v_policy_enabled, v_waitlist_enabled, v_require_approval
  from public.policy_settings ps
  where ps.location_id = v_location_id and ps.policy_key = 'class_booking';

  if not coalesce(v_policy_enabled, false) then
    raise exception 'Online class booking has not been enabled by this gym';
  end if;

  select b.status into v_existing_status
  from public.bookings b
  where b.session_id = p_session_id and b.user_id = v_user_id;

  if found and v_existing_status in ('requested','confirmed','attended') then
    raise exception 'You already have an active booking for this session';
  end if;

  select count(*)::integer into v_booked_count
  from public.bookings b
  where b.session_id = p_session_id and b.status in ('requested','confirmed');

  if v_capacity is null or v_booked_count < v_capacity then
    insert into public.bookings(session_id, user_id, status, updated_at)
    values (p_session_id, v_user_id, case when v_require_approval then 'requested' else 'confirmed' end, now())
    on conflict (session_id, user_id)
    do update set status = excluded.status, updated_at = now()
    returning id into v_booking_id;

    return jsonb_build_object(
      'result', case when v_require_approval then 'requested' else 'confirmed' end,
      'booking_id', v_booking_id
    );
  end if;

  if not v_waitlist_enabled then
    raise exception 'This session is full';
  end if;

  select coalesce(max(w.position), 0) + 1 into v_waitlist_position
  from public.waitlist_entries w
  where w.session_id = p_session_id and w.status = 'waiting';

  insert into public.waitlist_entries(session_id, user_id, position, status)
  values (p_session_id, v_user_id, v_waitlist_position, 'waiting')
  on conflict (session_id, user_id)
  do update set position = excluded.position, status = 'waiting'
  returning position into v_waitlist_position;

  return jsonb_build_object('result', 'waitlisted', 'position', v_waitlist_position);
end;
$$;

drop policy if exists "bookings_self_insert" on public.bookings;
drop policy if exists "bookings_self_update" on public.bookings;
drop policy if exists "waitlist_self_insert" on public.waitlist_entries;

revoke all on function public.book_class_session(uuid) from public;
grant execute on function public.book_class_session(uuid) to authenticated;

-- Owner and management controls for publishing class types and scheduled sessions.
create policy "classes_management_insert" on public.classes
for insert to authenticated
with check (public.has_location_role(location_id, array['owner','management']));
create policy "classes_management_update" on public.classes
for update to authenticated
using (public.has_location_role(location_id, array['owner','management']))
with check (public.has_location_role(location_id, array['owner','management']));
create policy "classes_management_delete" on public.classes
for delete to authenticated
using (public.has_location_role(location_id, array['owner','management']));

create policy "sessions_management_insert" on public.class_sessions
for insert to authenticated
with check (
  exists (select 1 from public.classes c
    where c.id = class_id and public.has_location_role(c.location_id, array['owner','management']))
);
create policy "sessions_management_update" on public.class_sessions
for update to authenticated
using (exists (select 1 from public.classes c
  where c.id = class_id and public.has_location_role(c.location_id, array['owner','management'])))
with check (exists (select 1 from public.classes c
  where c.id = class_id and public.has_location_role(c.location_id, array['owner','management'])));
create policy "sessions_management_delete" on public.class_sessions
for delete to authenticated
using (exists (select 1 from public.classes c
  where c.id = class_id and public.has_location_role(c.location_id, array['owner','management'])));
