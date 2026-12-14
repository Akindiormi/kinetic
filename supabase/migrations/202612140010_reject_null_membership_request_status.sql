-- Reject NULL review statuses explicitly; SQL NOT IN evaluates to NULL for NULL input.
-- Keep the RPC compatible with the empty search_path hardening.
CREATE OR REPLACE FUNCTION public.update_membership_request(
  p_request_id uuid,
  p_status text,
  p_staff_note text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_location_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('reviewing', 'contacted', 'declined') THEN
    RAISE EXCEPTION 'Invalid request status';
  END IF;

  SELECT location_id
    INTO v_location_id
    FROM public.membership_requests
   WHERE id = p_request_id
   FOR UPDATE;

  IF v_location_id IS NULL THEN
    RAISE EXCEPTION 'Membership request not found';
  END IF;

  IF NOT public.has_location_role(
    v_location_id,
    ARRAY['owner', 'management', 'reception', 'staff']
  ) THEN
    RAISE EXCEPTION 'Not authorized to manage this request';
  END IF;

  UPDATE public.membership_requests
     SET status = p_status,
         reviewed_by = auth.uid(),
         reviewed_at = pg_catalog.now(),
         updated_at = pg_catalog.now()
   WHERE id = p_request_id;

  INSERT INTO public.membership_request_internal_notes (
    request_id,
    note,
    updated_by,
    updated_at
  )
  VALUES (
    p_request_id,
    CASE
      WHEN pg_catalog.btrim(COALESCE(p_staff_note, '')) = '' THEN NULL
      ELSE pg_catalog.left(pg_catalog.btrim(COALESCE(p_staff_note, '')), 1000)
    END,
    auth.uid(),
    pg_catalog.now()
  )
  ON CONFLICT (request_id) DO UPDATE
    SET note = EXCLUDED.note,
        updated_by = EXCLUDED.updated_by,
        updated_at = EXCLUDED.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.update_membership_request(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_membership_request(uuid, text, text)
  TO authenticated;
