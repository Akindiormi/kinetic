-- Keep nutrition assignment writes behind the validated SECURITY DEFINER RPC.
-- Members can read their own assignment; currently authorized location staff can
-- read assignments for locations they manage. A former assigner does not retain access.

DROP POLICY IF EXISTS nutrition_assignments_member_trainer_read
  ON public.member_nutrition_assignments;
CREATE POLICY nutrition_assignments_member_trainer_read
  ON public.member_nutrition_assignments
  FOR SELECT TO authenticated
  USING (
    member_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.nutrition_plans np
      WHERE np.id = nutrition_plan_id
        AND public.has_location_role(
          np.location_id,
          ARRAY['owner','management','trainer']::text[]
        )
    )
  );

-- No application workflow writes this table directly; assignment creation uses
-- assign_nutrition_plan_to_member(), which validates the plan, location and member.
DROP POLICY IF EXISTS nutrition_assignments_coach_insert
  ON public.member_nutrition_assignments;
DROP POLICY IF EXISTS nutrition_assignments_member_update
  ON public.member_nutrition_assignments;

REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.member_nutrition_assignments
  FROM PUBLIC, anon, authenticated;
