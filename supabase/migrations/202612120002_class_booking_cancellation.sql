-- Member cancellation is performed through a transaction-safe RPC.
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

  if v_starts_at <= now() then raise exception 'This session has already started'; end if;

  select coalesce((ps.configuration ->> 'cancellation_cutoff_hours')::integer, 0)
    into v_cutoff
  from public.policy_settings ps
  where ps.location_id = v_location_id and ps.policy_key = 'class_booking' and ps.enabled = true;

  if v_cutoff is null then v_cutoff := 0; end if;
  if now() > v_starts_at - make_interval(hours => v_cutoff) then
    raise exception 'The cancellation cutoff has passed';
  end if;

  update public.bookings
  set status = 'cancelled', updated_at = now()
  where id = v_booking.id;

  return jsonb_build_object('result','cancelled');
end;
$$;

revoke all on function public.cancel_class_booking(uuid) from public;
grant execute on function public.cancel_class_booking(uuid) to authenticated;
