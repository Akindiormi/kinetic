-- Explicit, time-limited waitlist offers.
-- A waitlisted member does not receive a booking until they accept the offer.

alter table public.waitlist_entries
  add column if not exists offered_at timestamptz,
  add column if not exists offer_expires_at timestamptz;

alter table public.waitlist_entries
  drop constraint if exists waitlist_entries_status_check;

alter table public.waitlist_entries
  add constraint waitlist_entries_status_check
  check (status in ('waiting','offered','accepted','removed','expired'));

create index if not exists waitlist_session_status_position_idx
  on public.waitlist_entries(session_id, status, position, created_at);

-- Reconcile entries created by the previous automatic-promotion implementation.
-- Those already holding an active booking are accepted; orphaned offers return to the queue.
update public.waitlist_entries w
set status = 'accepted'
where w.status = 'offered'
  and exists (
    select 1 from public.bookings b
    where b.session_id = w.session_id and b.user_id = w.user_id
      and b.status in ('requested','confirmed','attended')
  );

update public.waitlist_entries w
set status = 'waiting', offered_at = null, offer_expires_at = null
where w.status = 'offered'
  and not exists (
    select 1 from public.bookings b
    where b.session_id = w.session_id and b.user_id = w.user_id
      and b.status in ('requested','confirmed','attended')
  );

create or replace function public.offer_next_waitlist_member(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next public.waitlist_entries%rowtype;
  v_offer_hours integer := 12;
  v_location_id uuid;
  v_capacity integer;
  v_booked_count integer := 0;
  v_waitlist_enabled boolean := false;
begin
  select c.location_id, coalesce(s.capacity_override, c.capacity)
    into v_location_id, v_capacity
  from public.class_sessions s
  join public.classes c on c.id = s.class_id
  where s.id = p_session_id and s.status = 'scheduled' and s.starts_at > now()
  for update of s;

  if v_location_id is null then return null; end if;

  select count(*)::integer into v_booked_count
  from public.bookings
  where session_id = p_session_id and status in ('requested','confirmed');
  if v_capacity is not null and v_booked_count >= v_capacity then return null; end if;

  select coalesce((ps.configuration ->> 'waitlist_enabled')::boolean, false),
         coalesce((ps.configuration ->> 'waitlist_offer_hours')::integer, 12)
    into v_waitlist_enabled, v_offer_hours
  from public.policy_settings ps
  where ps.location_id = v_location_id
    and ps.policy_key = 'class_booking' and ps.enabled = true;

  if not coalesce(v_waitlist_enabled, false) then return null; end if;
  v_offer_hours := greatest(1, least(coalesce(v_offer_hours, 12), 72));

  update public.waitlist_entries
  set status = 'expired'
  where session_id = p_session_id
    and status = 'offered'
    and offer_expires_at is not null
    and offer_expires_at <= now();

  if exists (
    select 1 from public.waitlist_entries
    where session_id = p_session_id and status = 'offered'
      and offer_expires_at > now()
  ) then
    return null;
  end if;

  select * into v_next
  from public.waitlist_entries
  where session_id = p_session_id and status = 'waiting'
    and not exists (
      select 1 from public.bookings b
      where b.session_id = public.waitlist_entries.session_id
        and b.user_id = public.waitlist_entries.user_id
        and b.status in ('requested','confirmed','attended')
    )
  order by position, created_at
  limit 1
  for update skip locked;

  if not found then return null; end if;

  update public.waitlist_entries
  set status = 'offered',
      offered_at = now(),
      offer_expires_at = now() + make_interval(hours => v_offer_hours)
  where id = v_next.id;

  return v_next.user_id;
end;
$$;

create or replace function public.refresh_waitlist_offers()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
  v_created integer := 0;
  v_user_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  for v_session in
    select distinct w.session_id
    from public.waitlist_entries w
    join public.class_sessions s on s.id = w.session_id
    where s.status = 'scheduled' and s.starts_at > now()
      and (
        exists (select 1 from public.waitlist_entries x
          where x.session_id = w.session_id and x.status = 'waiting')
        or exists (select 1 from public.waitlist_entries x
          where x.session_id = w.session_id and x.status = 'offered'
            and x.offer_expires_at <= now())
      )
  loop
    v_user_id := public.offer_next_waitlist_member(v_session.session_id);
    if v_user_id is not null then v_created := v_created + 1; end if;
  end loop;

  return v_created;
end;
$$;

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
  v_offered_user_id uuid;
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
         coalesce((ps.configuration ->> 'waitlist_enabled')::boolean, false)
    into v_cutoff, v_waitlist_enabled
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
    v_offered_user_id := public.offer_next_waitlist_member(p_session_id);
  end if;

  return jsonb_build_object(
    'result','cancelled',
    'waitlist_offer_created', v_offered_user_id is not null
  );
end;
$$;

create or replace function public.accept_waitlist_offer(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_entry public.waitlist_entries%rowtype;
  v_location_id uuid;
  v_capacity integer;
  v_require_approval boolean := false;
  v_booked_count integer := 0;
  v_booking_id uuid;
  v_booking_status text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select c.location_id, coalesce(s.capacity_override, c.capacity)
    into v_location_id, v_capacity
  from public.class_sessions s
  join public.classes c on c.id = s.class_id
  where s.id = p_session_id and s.status = 'scheduled' and s.starts_at > now()
  for update of s;

  if v_location_id is null then
    return jsonb_build_object('result','session_unavailable');
  end if;

  select * into v_entry
  from public.waitlist_entries
  where session_id = p_session_id and user_id = v_user_id
  for update;

  if not found or v_entry.status <> 'offered' then
    return jsonb_build_object('result','no_active_offer');
  end if;

  if v_entry.offer_expires_at is null or v_entry.offer_expires_at <= now() then
    update public.waitlist_entries set status = 'expired'
    where id = v_entry.id;
    perform public.offer_next_waitlist_member(p_session_id);
    return jsonb_build_object('result','offer_expired');
  end if;

  select count(*)::integer into v_booked_count
  from public.bookings
  where session_id = p_session_id and status in ('requested','confirmed');

  if v_capacity is not null and v_booked_count >= v_capacity then
    update public.waitlist_entries set status = 'expired'
    where id = v_entry.id;
    perform public.offer_next_waitlist_member(p_session_id);
    return jsonb_build_object('result','place_unavailable');
  end if;

  select coalesce((ps.configuration ->> 'require_approval')::boolean, false)
    into v_require_approval
  from public.policy_settings ps
  where ps.location_id = v_location_id
    and ps.policy_key = 'class_booking' and ps.enabled = true;

  v_booking_status := case when coalesce(v_require_approval, false) then 'requested' else 'confirmed' end;

  insert into public.bookings(session_id,user_id,status,updated_at)
  values (p_session_id,v_user_id,v_booking_status,now())
  on conflict (session_id,user_id)
  do update set status = excluded.status, updated_at = now()
  returning id into v_booking_id;

  update public.waitlist_entries
  set status = 'accepted'
  where id = v_entry.id;

  return jsonb_build_object('result',v_booking_status,'booking_id',v_booking_id);
end;
$$;

create or replace function public.decline_waitlist_offer(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_entry public.waitlist_entries%rowtype;
  v_next_user_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  perform 1 from public.class_sessions
  where id = p_session_id and status = 'scheduled'
  for update;

  select * into v_entry
  from public.waitlist_entries
  where session_id = p_session_id and user_id = v_user_id
  for update;

  if not found or v_entry.status <> 'offered' then
    return jsonb_build_object('result','no_active_offer');
  end if;

  update public.waitlist_entries set status = 'removed'
  where id = v_entry.id;

  v_next_user_id := public.offer_next_waitlist_member(p_session_id);
  return jsonb_build_object('result','declined','next_offer_created',v_next_user_id is not null);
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
  v_waitlist_enabled boolean := false;
  v_next_user_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_decision not in ('confirm','reject') then raise exception 'Invalid booking decision'; end if;

  select * into v_booking
  from public.bookings
  where id = p_booking_id
  for update;
  if not found then raise exception 'Booking not found'; end if;

  select c.location_id into v_location_id
  from public.class_sessions s
  join public.classes c on c.id = s.class_id
  where s.id = v_booking.session_id
  for update of s;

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

  if p_decision = 'reject' then
    select coalesce((ps.configuration ->> 'waitlist_enabled')::boolean, false)
      into v_waitlist_enabled
    from public.policy_settings ps
    where ps.location_id = v_location_id
      and ps.policy_key = 'class_booking' and ps.enabled = true;

    if coalesce(v_waitlist_enabled, false) then
      v_next_user_id := public.offer_next_waitlist_member(v_booking.session_id);
    end if;
  end if;

  return jsonb_build_object(
    'result', case when p_decision = 'confirm' then 'confirmed' else 'rejected' end,
    'waitlist_offer_created', v_next_user_id is not null
  );
end;
$$;

revoke all on function public.offer_next_waitlist_member(uuid) from public;
revoke all on function public.refresh_waitlist_offers() from public;
revoke all on function public.accept_waitlist_offer(uuid) from public;
revoke all on function public.decline_waitlist_offer(uuid) from public;
revoke all on function public.cancel_class_booking(uuid) from public;

grant execute on function public.refresh_waitlist_offers() to authenticated;
grant execute on function public.accept_waitlist_offer(uuid) to authenticated;
grant execute on function public.decline_waitlist_offer(uuid) to authenticated;
grant execute on function public.cancel_class_booking(uuid) to authenticated;
