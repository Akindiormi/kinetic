-- Workout assignments are created through the validated staff RPC only.
-- Members and former assigners must not rewrite assignment ownership or metadata.

DROP POLICY IF EXISTS member_workouts_self_read
  ON public.member_workout_assignments;
CREATE POLICY member_workouts_self_read
  ON public.member_workout_assignments
  FOR SELECT TO authenticated
  USING (
    member_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.workout_plans wp
      WHERE wp.id = workout_plan_id
        AND public.has_location_role(
          wp.location_id,
          ARRAY['owner','management','trainer']::text[]
        )
    )
  );

DROP POLICY IF EXISTS member_workouts_coach_assign
  ON public.member_workout_assignments;
DROP POLICY IF EXISTS member_workouts_member_update
  ON public.member_workout_assignments;

REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.member_workout_assignments
  FROM PUBLIC, anon, authenticated;
