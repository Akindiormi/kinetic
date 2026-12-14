-- Repair waitlist RPCs after the SECURITY DEFINER hardening migration.
-- These functions were pinned to an empty search_path but still used unqualified
-- relations, which makes their table references fail at runtime.
-- The global refresh job is server-only: authenticated gym members/staff must
-- never be able to refresh offers across every tenant.

CREATE OR REPLACE FUNCTION public.offer_next_waitlist_member(p_session_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next public.waitlist_entries%rowtype;
  v_offer_hours integer := 12;
  v_location_id uuid;
  v_capacity integer;
  v_booked_count integer := 0;
  v_waitlist_enabled boolean := false;
BEGIN
  SELECT c.location_id, COALESCE(s.capacity_override, c.capacity)
    INTO v_location_id, v_capacity
    FROM public.class_sessions s
    JOIN public.classes c ON c.id = s.class_id
   WHERE s.id = p_session_id
     AND s.status = 'scheduled'
     AND s.starts_at > pg_catalog.now()
   FOR UPDATE OF s;

  IF NOT FOUND OR v_location_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT pg_catalog.count(*)::integer
    INTO v_booked_count
    FROM public.bookings b
   WHERE b.session_id = p_session_id
     AND b.status IN ('requested', 'confirmed');

  IF v_capacity IS NOT NULL AND v_booked_count >= v_capacity THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE((ps.configuration ->> 'waitlist_enabled')::boolean, false),
         COALESCE((ps.configuration ->> 'waitlist_offer_hours')::integer, 12)
    INTO v_waitlist_enabled, v_offer_hours
    FROM public.policy_settings ps
   WHERE ps.location_id = v_location_id
     AND ps.policy_key = 'class_booking'
     AND ps.enabled = true;

  IF NOT COALESCE(v_waitlist_enabled, false) THEN
    RETURN NULL;
  END IF;

  v_offer_hours := pg_catalog.greatest(1, pg_catalog.least(COALESCE(v_offer_hours, 12), 72));

  -- A malformed legacy offer without an expiry must not remain in limbo.
  UPDATE public.waitlist_entries
     SET status = 'expired'
   WHERE session_id = p_session_id
     AND status = 'offered'
     AND (offer_expires_at IS NULL OR offer_expires_at <= pg_catalog.now());

  IF EXISTS (
    SELECT 1
      FROM public.waitlist_entries w
     WHERE w.session_id = p_session_id
       AND w.status = 'offered'
       AND w.offer_expires_at > pg_catalog.now()
  ) THEN
    RETURN NULL;
  END IF;

  SELECT w.*
    INTO v_next
    FROM public.waitlist_entries w
   WHERE w.session_id = p_session_id
     AND w.status = 'waiting'
     AND NOT EXISTS (
       SELECT 1
         FROM public.bookings b
        WHERE b.session_id = w.session_id
          AND b.user_id = w.user_id
          AND b.status IN ('requested', 'confirmed', 'attended')
     )
   ORDER BY w.position, w.created_at
   LIMIT 1
   FOR UPDATE OF w SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  UPDATE public.waitlist_entries
     SET status = 'offered',
         offered_at = pg_catalog.now(),
         offer_expires_at = pg_catalog.now() + pg_catalog.make_interval(hours => v_offer_hours)
   WHERE id = v_next.id;

  RETURN v_next.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.refresh_waitlist_offers()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session record;
  v_created integer := 0;
  v_user_id uuid;
BEGIN
  -- This function is reserved for a trusted scheduler/service-role worker.
  -- Do not accept a user JWT here: the operation spans all gym locations.
  FOR v_session IN
    SELECT DISTINCT w.session_id
      FROM public.waitlist_entries w
      JOIN public.class_sessions s ON s.id = w.session_id
     WHERE s.status = 'scheduled'
       AND s.starts_at > pg_catalog.now()
       AND (
         EXISTS (
           SELECT 1 FROM public.waitlist_entries x
            WHERE x.session_id = w.session_id AND x.status = 'waiting'
         )
         OR EXISTS (
           SELECT 1 FROM public.waitlist_entries x
            WHERE x.session_id = w.session_id
              AND x.status = 'offered'
              AND (x.offer_expires_at IS NULL OR x.offer_expires_at <= pg_catalog.now())
         )
       )
     ORDER BY w.session_id
  LOOP
    v_user_id := public.offer_next_waitlist_member(v_session.session_id);
    IF v_user_id IS NOT NULL THEN
      v_created := v_created + 1;
    END IF;
  END LOOP;

  RETURN v_created;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_waitlist_offer(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_entry public.waitlist_entries%rowtype;
  v_location_id uuid;
  v_capacity integer;
  v_require_approval boolean := false;
  v_booked_count integer := 0;
  v_booking_id uuid;
  v_booking_status text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- All booking/waitlist mutations acquire the session lock first.
  SELECT c.location_id, COALESCE(s.capacity_override, c.capacity)
    INTO v_location_id, v_capacity
    FROM public.class_sessions s
    JOIN public.classes c ON c.id = s.class_id
   WHERE s.id = p_session_id
     AND s.status = 'scheduled'
     AND s.starts_at > pg_catalog.now()
   FOR UPDATE OF s;

  IF NOT FOUND OR v_location_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('result', 'session_unavailable');
  END IF;

  SELECT w.*
    INTO v_entry
    FROM public.waitlist_entries w
   WHERE w.session_id = p_session_id
     AND w.user_id = v_user_id
   FOR UPDATE OF w;

  IF NOT FOUND OR v_entry.status <> 'offered' THEN
    RETURN pg_catalog.jsonb_build_object('result', 'no_active_offer');
  END IF;

  IF v_entry.offer_expires_at IS NULL OR v_entry.offer_expires_at <= pg_catalog.now() THEN
    UPDATE public.waitlist_entries SET status = 'expired' WHERE id = v_entry.id;
    PERFORM public.offer_next_waitlist_member(p_session_id);
    RETURN pg_catalog.jsonb_build_object('result', 'offer_expired');
  END IF;

  SELECT pg_catalog.count(*)::integer
    INTO v_booked_count
    FROM public.bookings b
   WHERE b.session_id = p_session_id
     AND b.status IN ('requested', 'confirmed');

  IF v_capacity IS NOT NULL AND v_booked_count >= v_capacity THEN
    UPDATE public.waitlist_entries SET status = 'expired' WHERE id = v_entry.id;
    PERFORM public.offer_next_waitlist_member(p_session_id);
    RETURN pg_catalog.jsonb_build_object('result', 'place_unavailable');
  END IF;

  SELECT COALESCE((ps.configuration ->> 'require_approval')::boolean, false)
    INTO v_require_approval
    FROM public.policy_settings ps
   WHERE ps.location_id = v_location_id
     AND ps.policy_key = 'class_booking'
     AND ps.enabled = true;

  v_booking_status := CASE
    WHEN COALESCE(v_require_approval, false) THEN 'requested'
    ELSE 'confirmed'
  END;

  INSERT INTO public.bookings(session_id, user_id, status, updated_at)
  VALUES (p_session_id, v_user_id, v_booking_status, pg_catalog.now())
  ON CONFLICT (session_id, user_id)
  DO UPDATE SET status = EXCLUDED.status, updated_at = pg_catalog.now()
  RETURNING id INTO v_booking_id;

  UPDATE public.waitlist_entries
     SET status = 'accepted'
   WHERE id = v_entry.id;

  RETURN pg_catalog.jsonb_build_object(
    'result', v_booking_status,
    'booking_id', v_booking_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_waitlist_offer(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_entry public.waitlist_entries%rowtype;
  v_next_user_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  PERFORM 1
    FROM public.class_sessions s
   WHERE s.id = p_session_id
     AND s.status = 'scheduled'
     AND s.starts_at > pg_catalog.now()
   FOR UPDATE OF s;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('result', 'session_unavailable');
  END IF;

  SELECT w.*
    INTO v_entry
    FROM public.waitlist_entries w
   WHERE w.session_id = p_session_id
     AND w.user_id = v_user_id
   FOR UPDATE OF w;

  IF NOT FOUND OR v_entry.status <> 'offered' THEN
    RETURN pg_catalog.jsonb_build_object('result', 'no_active_offer');
  END IF;

  IF v_entry.offer_expires_at IS NULL OR v_entry.offer_expires_at <= pg_catalog.now() THEN
    UPDATE public.waitlist_entries SET status = 'expired' WHERE id = v_entry.id;
    v_next_user_id := public.offer_next_waitlist_member(p_session_id);
    RETURN pg_catalog.jsonb_build_object(
      'result', 'offer_expired',
      'next_offer_created', v_next_user_id IS NOT NULL
    );
  END IF;

  UPDATE public.waitlist_entries SET status = 'removed' WHERE id = v_entry.id;

  v_next_user_id := public.offer_next_waitlist_member(p_session_id);
  RETURN pg_catalog.jsonb_build_object(
    'result', 'declined',
    'next_offer_created', v_next_user_id IS NOT NULL
  );
END;
$$;

-- The scheduler is the only public API role allowed to refresh every tenant.
REVOKE ALL ON FUNCTION public.offer_next_waitlist_member(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.refresh_waitlist_offers() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.accept_waitlist_offer(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.decline_waitlist_offer(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.accept_waitlist_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_waitlist_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_waitlist_offers() TO service_role;
