-- Promote the oldest waiting member when a cancellable booking releases a seat.
-- Staff booking decisions are performed through a role-checked RPC, not direct table writes.

create or replace function public.cancel_class_booking(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking public.bookings%rowtype;
  v_location_id uuid;
  v_starts_at timestamptz;
  v_cutoff integer := 0;
  v_waitlist_enabled boolean := false;
  v_require_approval boolean := false;
  v_next_waitlist public.waitlist_entries%rowtype;
  v_promoted_booking_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select b.* into v_booking
  from public.bookings b
  where b.session_id = p_session_id and b.user_id = v_user_id
  for update;
  if not found then raise exception 'Booking not found'; end if;
  if v_booking.status not in ('requested','confirmed') then
    raise exception 'This booking cannot be cancelled';
  end if;

  select c.location_id, s.starts_at
    into v_location_id, v_starts_at
  from public.class_sessions s
  join public.classes c on c.id = s.class_id
  where s.id = p_session_id
  for update of s;
  if v_starts_at is null or v_starts_at <= now() then
    raise exception 'This session has already started';
  end if;

  select coalesce((ps.configuration ->> 'cancellation_cutoff_hours')::integer, 0),
         coalesce((ps.configuration ->> 'waitlist_enabled')::boolean, false),
         coalesce((ps.configuration ->> 'require_approval')::boolean, false)
    into v_cutoff, v_waitlist_enabled, v_require_approval
  from public.policy_settings ps
  where ps.location_id = v_location_id
    and ps.policy_key = 'class_booking' and ps.enabled = true;
  v_cutoff := coalesce(v_cutoff, 0);
  if now() > v_starts_at - make_interval(hours => v_cutoff) then
    raise exception 'The cancellation cutoff has passed';
  end if;

  update public.bookings set status = 'cancelled', updated_at = now()
  where id = v_booking.id;

  if coalesce(v_waitlist_enabled, false) then
    select w.* into v_next_waitlist
    from public.waitlist_entries w
    where w.session_id = p_session_id and w.status = 'waiting'
    order by w.position, w.created_at
    limit 1
    for update skip locked;

    if found then
      insert into public.bookings(session_id, user_id, status, updated_at)
      values (p_session_id, v_next_waitlist.user_id,
              case when coalesce(v_require_approval, false) then 'requested' else 'confirmed' end,
              now())
      on conflict (session_id, user_id)
      do update set status = excluded.status, updated_at = now()
      returning id into v_promoted_booking_id;

      update public.waitlist_entries
      set status = 'offered'
      where id = v_next_waitlist.id;
    end if;
  end if;

  return jsonb_build_object(
    'result','cancelled',
    'waitlist_promoted', v_promoted_booking_id is not null
  );
end;
$$;

create or replace function public.decide_class_booking(p_booking_id uuid, p_decision text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking public.bookings%rowtype;
  v_location_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_decision not in ('confirm','reject') then raise exception 'Invalid booking decision'; end if;

  select b.* into v_booking
  from public.bookings b
  where b.id = p_booking_id
  for update;
  if not found then raise exception 'Booking not found'; end if;

  select c.location_id into v_location_id
  from public.class_sessions s
  join public.classes c on c.id = s.class_id
  where s.id = v_booking.session_id;

  if not public.has_location_role(v_location_id, array['owner','management','reception','trainer']) then
    raise exception 'You are not allowed to manage bookings for this location';
  end if;
  if v_booking.status <> 'requested' then
    raise exception 'Only requested bookings can be reviewed';
  end if;

  update public.bookings
  set status = case when p_decision = 'confirm' then 'confirmed' else 'cancelled' end,
      updated_at = now()
  where id = p_booking_id;

  return jsonb_build_object('result', case when p_decision = 'confirm' then 'confirmed' else 'rejected' end);
end;
$$;

revoke all on function public.cancel_class_booking(uuid) from public;
revoke all on function public.decide_class_booking(uuid, text) from public;
grant execute on function public.cancel_class_booking(uuid) to authenticated;
grant execute on function public.decide_class_booking(uuid, text) to authenticated;
