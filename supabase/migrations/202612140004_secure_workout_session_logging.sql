-- Members may self-report completion of an active assigned workout, but writes
-- must use server-stamped timestamps and cannot target another member's assignment.
DROP POLICY IF EXISTS member_workout_sessions_member_insert
  ON public.member_workout_sessions;

REVOKE INSERT ON TABLE public.member_workout_sessions
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.log_member_workout_session(
  p_assignment_id uuid,
  p_duration_minutes integer DEFAULT NULL,
  p_effort_rating integer DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_assignment_id IS NULL THEN
    RAISE EXCEPTION 'Workout assignment is required';
  END IF;

  IF p_duration_minutes IS NOT NULL
     AND p_duration_minutes NOT BETWEEN 1 AND 600 THEN
    RAISE EXCEPTION 'Duration must be between 1 and 600 minutes';
  END IF;

  IF p_effort_rating IS NOT NULL
     AND p_effort_rating NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'Effort rating must be between 1 and 10';
  END IF;

  IF p_notes IS NOT NULL AND char_length(p_notes) > 1000 THEN
    RAISE EXCEPTION 'Workout notes are too long';
  END IF;

  PERFORM 1
  FROM public.member_workout_assignments mwa
  WHERE mwa.id = p_assignment_id
    AND mwa.member_id = auth.uid()
    AND mwa.status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active workout assignment not found';
  END IF;

  INSERT INTO public.member_workout_sessions (
    assignment_id,
    member_id,
    completed_at,
    duration_minutes,
    effort_rating,
    notes
  )
  VALUES (
    p_assignment_id,
    auth.uid(),
    pg_catalog.now(),
    p_duration_minutes,
    p_effort_rating,
    NULLIF(pg_catalog.btrim(COALESCE(p_notes, '')), '')
  )
  RETURNING id INTO v_session_id;

  RETURN v_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.log_member_workout_session(uuid, integer, integer, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_member_workout_session(uuid, integer, integer, text)
  TO authenticated;
