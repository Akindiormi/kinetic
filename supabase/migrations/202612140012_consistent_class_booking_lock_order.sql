-- Keep class-booking mutations on one lock order: session, then booking.
-- book_class_session and waitlist acceptance already lock the session first.
-- Cancellation/review previously locked a booking before its session, allowing
-- avoidable deadlocks when concurrent booking or waitlist acceptance touched both.

CREATE OR REPLACE FUNCTION public.cancel_class_booking(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking public.bookings%rowtype;
  v_location_id uuid;
  v_starts_at timestamptz;
  v_cutoff integer := 0;
  v_waitlist_enabled boolean := false;
  v_offered_user_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock the session before its booking to match all other booking writers.
  SELECT c.location_id, s.starts_at
    INTO v_location_id, v_starts_at
    FROM public.class_sessions s
    JOIN public.classes c ON c.id = s.class_id
   WHERE s.id = p_session_id
   FOR UPDATE OF s;

  IF NOT FOUND OR v_starts_at IS NULL OR v_starts_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This session has already started or is unavailable';
  END IF;

  SELECT b.*
    INTO v_booking
    FROM public.bookings b
   WHERE b.session_id = p_session_id
     AND b.user_id = v_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.status NOT IN ('requested', 'confirmed') THEN
    RAISE EXCEPTION 'This booking cannot be cancelled';
  END IF;

  SELECT COALESCE((ps.configuration ->> 'cancellation_cutoff_hours')::integer, 0),
         COALESCE((ps.configuration ->> 'waitlist_enabled')::boolean, false)
    INTO v_cutoff, v_waitlist_enabled
    FROM public.policy_settings ps
   WHERE ps.location_id = v_location_id
     AND ps.policy_key = 'class_booking'
     AND ps.enabled = true;

  v_cutoff := COALESCE(v_cutoff, 0);
  IF pg_catalog.now() > v_starts_at - pg_catalog.make_interval(hours => v_cutoff) THEN
    RAISE EXCEPTION 'The cancellation cutoff has passed';
  END IF;

  UPDATE public.bookings
     SET status = 'cancelled',
         updated_at = pg_catalog.now()
   WHERE id = v_booking.id;

  IF COALESCE(v_waitlist_enabled, false) THEN
    v_offered_user_id := public.offer_next_waitlist_member(p_session_id);
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'result', 'cancelled',
    'waitlist_offer_created', v_offered_user_id IS NOT NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.decide_class_booking(
  p_booking_id uuid,
  p_decision text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session_id uuid;
  v_booking public.bookings%rowtype;
  v_location_id uuid;
  v_waitlist_enabled boolean := false;
  v_next_user_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('confirm', 'reject') THEN
    RAISE EXCEPTION 'Invalid booking decision';
  END IF;

  -- Read the immutable session reference, then acquire locks in canonical order.
  SELECT b.session_id
    INTO v_session_id
    FROM public.bookings b
   WHERE b.id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  SELECT c.location_id
    INTO v_location_id
    FROM public.class_sessions s
    JOIN public.classes c ON c.id = s.class_id
   WHERE s.id = v_session_id
   FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Class session not found';
  END IF;

  SELECT b.*
    INTO v_booking
    FROM public.bookings b
   WHERE b.id = p_booking_id
   FOR UPDATE;

  IF NOT FOUND OR v_booking.session_id <> v_session_id THEN
    RAISE EXCEPTION 'Booking is no longer available';
  END IF;

  IF NOT public.has_location_role(
    v_location_id,
    ARRAY['owner', 'management', 'reception', 'trainer']::text[]
  ) THEN
    RAISE EXCEPTION 'You are not allowed to manage bookings for this location';
  END IF;

  IF v_booking.status <> 'requested' THEN
    RAISE EXCEPTION 'Only requested bookings can be reviewed';
  END IF;

  UPDATE public.bookings
     SET status = CASE
                    WHEN p_decision = 'confirm' THEN 'confirmed'
                    ELSE 'cancelled'
                  END,
         updated_at = pg_catalog.now()
   WHERE id = p_booking_id;

  IF p_decision = 'reject' THEN
    SELECT COALESCE((ps.configuration ->> 'waitlist_enabled')::boolean, false)
      INTO v_waitlist_enabled
      FROM public.policy_settings ps
     WHERE ps.location_id = v_location_id
       AND ps.policy_key = 'class_booking'
       AND ps.enabled = true;

    IF COALESCE(v_waitlist_enabled, false) THEN
      v_next_user_id := public.offer_next_waitlist_member(v_session_id);
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'result', CASE WHEN p_decision = 'confirm' THEN 'confirmed' ELSE 'rejected' END,
    'waitlist_offer_created', v_next_user_id IS NOT NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_class_booking(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decide_class_booking(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_class_booking(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_class_booking(uuid, text) TO authenticated;
