-- Reject NULL decisions explicitly. SQL NOT IN evaluates to NULL for NULL input,
-- which otherwise falls through the booking decision CASE expression to cancellation.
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

  SELECT *
    INTO v_booking
    FROM public.bookings
   WHERE id = p_booking_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  SELECT c.location_id
    INTO v_location_id
    FROM public.class_sessions s
    JOIN public.classes c ON c.id = s.class_id
   WHERE s.id = v_booking.session_id
   FOR UPDATE OF s;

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
      v_next_user_id := public.offer_next_waitlist_member(v_booking.session_id);
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'result', CASE WHEN p_decision = 'confirm' THEN 'confirmed' ELSE 'rejected' END,
    'waitlist_offer_created', v_next_user_id IS NOT NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.decide_class_booking(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decide_class_booking(uuid, text)
  TO authenticated;
