-- A global member role identifies a member account, not membership at every gym.
-- Global owner/staff roles remain global; member access requires an explicit location assignment.

CREATE OR REPLACE FUNCTION public.has_location_role(
  target_location uuid,
  allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.role_assignments ra
    WHERE ra.user_id = auth.uid()
      AND ra.role = ANY(allowed_roles)
      AND (
        ra.location_id = target_location
        OR (ra.location_id IS NULL AND ra.role <> 'member')
      )
  );
$$;

REVOKE ALL ON FUNCTION public.has_location_role(uuid, text[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_location_role(uuid, text[])
  TO anon, authenticated;

-- Published workout and nutrition plans are visible to members assigned to
-- that location, not every authenticated account.
DROP POLICY IF EXISTS workout_plans_published_read ON public.workout_plans;
CREATE POLICY workout_plans_published_read
  ON public.workout_plans
  FOR SELECT TO authenticated
  USING (
    (
      is_published
      AND EXISTS (
        SELECT 1
        FROM public.role_assignments ra
        WHERE ra.user_id = auth.uid()
          AND ra.role = 'member'
          AND ra.location_id = workout_plans.location_id
      )
    )
    OR public.has_location_role(
      location_id,
      ARRAY['owner','management','trainer']::text[]
    )
  );

DROP POLICY IF EXISTS nutrition_plans_read ON public.nutrition_plans;
CREATE POLICY nutrition_plans_read
  ON public.nutrition_plans
  FOR SELECT TO authenticated
  USING (
    (
      is_published
      AND EXISTS (
        SELECT 1
        FROM public.role_assignments ra
        WHERE ra.user_id = auth.uid()
          AND ra.role = 'member'
          AND ra.location_id = nutrition_plans.location_id
      )
    )
    OR public.has_location_role(
      location_id,
      ARRAY['owner','management','trainer']::text[]
    )
  );

-- Member-only learning and support workflows require an explicit location assignment.
DROP POLICY IF EXISTS trainer_questions_member_create ON public.trainer_questions;
CREATE POLICY trainer_questions_member_create
  ON public.trainer_questions
  FOR INSERT TO authenticated
  WITH CHECK (
    member_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.role_assignments ra
      WHERE ra.user_id = auth.uid()
        AND ra.role = 'member'
        AND ra.location_id = trainer_questions.location_id
    )
  );

DROP POLICY IF EXISTS fitness_tutorials_read_published_or_team
  ON public.fitness_tutorials;
CREATE POLICY fitness_tutorials_read_published_or_team
  ON public.fitness_tutorials
  FOR SELECT TO authenticated
  USING (
    (
      status = 'published'
      AND EXISTS (
        SELECT 1
        FROM public.role_assignments ra
        WHERE ra.user_id = auth.uid()
          AND ra.role = 'member'
          AND ra.location_id = fitness_tutorials.location_id
      )
    )
    OR public.has_location_role(
      location_id,
      ARRAY['owner','management','trainer']::text[]
    )
  );

DROP POLICY IF EXISTS tutorial_favorites_self_manage
  ON public.fitness_tutorial_favorites;
CREATE POLICY tutorial_favorites_self_manage
  ON public.fitness_tutorial_favorites
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.fitness_tutorials t
      JOIN public.role_assignments ra
        ON ra.user_id = auth.uid()
       AND ra.role = 'member'
       AND ra.location_id = t.location_id
      WHERE t.id = tutorial_id
        AND t.status = 'published'
    )
  );

DROP POLICY IF EXISTS tutorial_progress_self_manage
  ON public.fitness_tutorial_progress;
CREATE POLICY tutorial_progress_self_manage
  ON public.fitness_tutorial_progress
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.fitness_tutorials t
      JOIN public.role_assignments ra
        ON ra.user_id = auth.uid()
       AND ra.role = 'member'
       AND ra.location_id = t.location_id
      WHERE t.id = tutorial_id
        AND t.status = 'published'
    )
  );

DROP POLICY IF EXISTS challenges_published_read ON public.member_challenges;
CREATE POLICY challenges_published_read
  ON public.member_challenges
  FOR SELECT TO authenticated
  USING (
    (
      is_published
      AND EXISTS (
        SELECT 1
        FROM public.role_assignments ra
        WHERE ra.user_id = auth.uid()
          AND ra.role = 'member'
          AND ra.location_id = member_challenges.location_id
      )
    )
    OR public.has_location_role(
      location_id,
      ARRAY['owner','management','trainer']::text[]
    )
  );

DROP POLICY IF EXISTS challenge_entries_self_join
  ON public.member_challenge_entries;
CREATE POLICY challenge_entries_self_join
  ON public.member_challenge_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    member_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.member_challenges c
      JOIN public.role_assignments ra
        ON ra.user_id = auth.uid()
       AND ra.role = 'member'
       AND ra.location_id = c.location_id
      WHERE c.id = challenge_id
        AND c.is_published
    )
  );

-- Member-facing RPCs must not treat an unassigned global member account as
-- eligible for a location's attendance, workout or nutrition workflows.
CREATE OR REPLACE FUNCTION public.record_staff_checkin(
  p_location_id uuid,
  p_member_email text,
  p_method text DEFAULT 'staff_search'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_member_id uuid;
  v_enabled boolean := false;
  v_methods jsonb := '[]'::jsonb;
  v_checkin_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_location_role(
    p_location_id,
    ARRAY['owner','management','reception','staff']::text[]
  ) THEN
    RAISE EXCEPTION 'You are not allowed to record attendance at this location';
  END IF;

  IF p_method NOT IN ('staff_search','manual') THEN
    RAISE EXCEPTION 'Unsupported staff check-in method';
  END IF;

  SELECT ps.enabled, COALESCE(ps.configuration -> 'enabled_methods', '[]'::jsonb)
    INTO v_enabled, v_methods
  FROM public.policy_settings ps
  WHERE ps.location_id = p_location_id
    AND ps.policy_key = 'check_in';

  IF NOT COALESCE(v_enabled, false)
     OR NOT (COALESCE(v_methods, '[]'::jsonb) ? p_method) THEN
    RAISE EXCEPTION 'This check-in method is not enabled by the gym';
  END IF;

  SELECT u.id INTO v_member_id
  FROM auth.users u
  JOIN public.role_assignments ra ON ra.user_id = u.id
  WHERE lower(u.email) = lower(trim(p_member_email))
    AND ra.role = 'member'
    AND ra.location_id = p_location_id
  LIMIT 1;

  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'No member account found for that email at this location';
  END IF;

  INSERT INTO public.check_ins(user_id, location_id, method, checked_in_by)
  VALUES (v_member_id, p_location_id, p_method, auth.uid())
  RETURNING id INTO v_checkin_id;

  INSERT INTO public.audit_log(actor_id, location_id, action, resource_type, resource_id, metadata)
  VALUES (
    auth.uid(), p_location_id, 'member.checked_in', 'check_in',
    v_checkin_id::text, jsonb_build_object('method', p_method)
  );

  RETURN jsonb_build_object('result','checked_in','check_in_id',v_checkin_id);
END;
$$;

REVOKE ALL ON FUNCTION public.record_staff_checkin(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_staff_checkin(uuid, text, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_workout_to_member(
  p_workout_plan_id uuid,
  p_member_email text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_location_id uuid;
  v_member_id uuid;
  v_assignment_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT wp.location_id INTO v_location_id
  FROM public.workout_plans wp
  WHERE wp.id = p_workout_plan_id
    AND wp.is_published;

  IF v_location_id IS NULL THEN
    RAISE EXCEPTION 'Published workout not found';
  END IF;

  IF NOT public.has_location_role(
    v_location_id,
    ARRAY['owner','management','trainer']::text[]
  ) THEN
    RAISE EXCEPTION 'Not allowed to assign workouts at this location';
  END IF;

  SELECT u.id INTO v_member_id
  FROM auth.users u
  JOIN public.role_assignments ra ON ra.user_id = u.id
  WHERE lower(u.email) = lower(trim(p_member_email))
    AND ra.role = 'member'
    AND ra.location_id = v_location_id
  LIMIT 1;

  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'Member account not found at this location';
  END IF;

  INSERT INTO public.member_workout_assignments(member_id, workout_plan_id, assigned_by)
  VALUES (v_member_id, p_workout_plan_id, auth.uid())
  ON CONFLICT(member_id, workout_plan_id, starts_on)
  DO UPDATE SET status = 'active', assigned_by = auth.uid()
  RETURNING id INTO v_assignment_id;

  RETURN v_assignment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_workout_to_member(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_workout_to_member(uuid, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_nutrition_plan_to_member(
  p_nutrition_plan_id uuid,
  p_member_email text,
  p_coach_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_location_id uuid;
  v_member_id uuid;
  v_assignment_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT np.location_id INTO v_location_id
  FROM public.nutrition_plans np
  WHERE np.id = p_nutrition_plan_id
    AND np.is_published;

  IF v_location_id IS NULL THEN
    RAISE EXCEPTION 'Published nutrition plan not found';
  END IF;

  IF NOT public.has_location_role(
    v_location_id,
    ARRAY['owner','management','trainer']::text[]
  ) THEN
    RAISE EXCEPTION 'Not allowed to assign plans at this location';
  END IF;

  SELECT u.id INTO v_member_id
  FROM auth.users u
  JOIN public.role_assignments ra ON ra.user_id = u.id
  WHERE lower(u.email) = lower(trim(p_member_email))
    AND ra.role = 'member'
    AND ra.location_id = v_location_id
  LIMIT 1;

  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'Member account not found at this location';
  END IF;

  INSERT INTO public.member_nutrition_assignments(
    member_id, nutrition_plan_id, assigned_by, coach_notes
  )
  VALUES (v_member_id, p_nutrition_plan_id, auth.uid(), left(p_coach_notes, 1000))
  ON CONFLICT(member_id, nutrition_plan_id, starts_on)
  DO UPDATE SET
    status = 'active',
    assigned_by = auth.uid(),
    coach_notes = excluded.coach_notes
  RETURNING id INTO v_assignment_id;

  RETURN v_assignment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_nutrition_plan_to_member(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_nutrition_plan_to_member(uuid, text, text)
  TO authenticated;

-- Challenge notifications are sent only to members explicitly assigned to the gym.
CREATE OR REPLACE FUNCTION public.notify_members_new_challenge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.is_published THEN
    INSERT INTO public.member_notifications(
      user_id, location_id, notification_type, title, body, href, metadata
    )
    SELECT
      ra.user_id,
      NEW.location_id,
      'system',
      'A new gym challenge is live',
      'Join "' || NEW.title || '" and work towards the goal with your gym community.',
      '/app/community',
      jsonb_build_object('challenge_id', NEW.id)
    FROM public.role_assignments ra
    WHERE ra.role = 'member'
      AND ra.location_id = NEW.location_id;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_members_new_challenge()
  FROM PUBLIC, anon, authenticated;
