BEGIN;

SELECT plan(12);

SELECT ok(
  position(
    'ra.role <> ''member'''
    IN pg_catalog.pg_get_functiondef('public.has_location_role(uuid,text[])'::regprocedure)
  ) > 0,
  'global member role does not grant location membership'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'workout_plans'
      AND p.polname = 'workout_plans_published_read'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) LIKE '%ra.location_id = workout_plans.location_id%'
  ),
  'published workout plans are scoped to explicitly assigned members'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'nutrition_plans'
      AND p.polname = 'nutrition_plans_read'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) LIKE '%ra.location_id = nutrition_plans.location_id%'
  ),
  'published nutrition plans are scoped to explicitly assigned members'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'trainer_questions'
      AND p.polname = 'trainer_questions_member_create'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%ra.location_id = trainer_questions.location_id%'
      AND lower(pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid)) NOT LIKE '%is null%'
  ),
  'member support requests require explicit location assignment'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'fitness_tutorials'
      AND p.polname = 'fitness_tutorials_read_published_or_team'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) LIKE '%ra.location_id = fitness_tutorials.location_id%'
      AND lower(pg_catalog.pg_get_expr(p.polqual, p.polrelid)) NOT LIKE '%is null%'
  ),
  'published tutorials require explicit location assignment'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'member_challenges'
      AND p.polname = 'challenges_published_read'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) LIKE '%ra.location_id = member_challenges.location_id%'
      AND lower(pg_catalog.pg_get_expr(p.polqual, p.polrelid)) NOT LIKE '%is null%'
  ),
  'published challenges require explicit location assignment'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'member_challenge_entries'
      AND p.polname = 'challenge_entries_self_join'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%ra.location_id = c.location_id%'
      AND lower(pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid)) NOT LIKE '%is null%'
  ),
  'challenge joining requires explicit location assignment'
);

SELECT ok(
  (
    SELECT pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid)
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'fitness_tutorial_favorites'
      AND p.polname = 'tutorial_favorites_self_manage'
  ) LIKE '%ra.location_id = t.location_id%'
  AND (
    SELECT pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid)
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'fitness_tutorial_progress'
      AND p.polname = 'tutorial_progress_self_manage'
  ) LIKE '%ra.location_id = t.location_id%',
  'tutorial favorites and progress require explicit location assignment'
);

SELECT ok(
  position(
    'ra.location_id = new.location_id'
    IN lower(pg_catalog.pg_get_functiondef('public.notify_members_new_challenge()'::regprocedure))
  ) > 0
  AND position(
    'ra.location_id is null'
    IN lower(pg_catalog.pg_get_functiondef('public.notify_members_new_challenge()'::regprocedure))
  ) = 0,
  'challenge notifications target only explicitly assigned members'
);

SELECT ok(
  position(
    'ra.location_id = p_location_id'
    IN pg_catalog.pg_get_functiondef('public.record_staff_checkin(uuid,text,text)'::regprocedure)
  ) > 0
  AND position(
    'ra.location_id is null'
    IN lower(pg_catalog.pg_get_functiondef('public.record_staff_checkin(uuid,text,text)'::regprocedure))
  ) = 0,
  'staff check-in only recognizes members explicitly assigned to the location'
);

SELECT ok(
  position(
    'ra.location_id = v_location_id'
    IN pg_catalog.pg_get_functiondef('public.assign_workout_to_member(uuid,text)'::regprocedure)
  ) > 0
  AND position(
    'ra.location_id is null'
    IN lower(pg_catalog.pg_get_functiondef('public.assign_workout_to_member(uuid,text)'::regprocedure))
  ) = 0,
  'workout assignment requires explicit member location assignment'
);

SELECT ok(
  position(
    'ra.location_id = v_location_id'
    IN pg_catalog.pg_get_functiondef('public.assign_nutrition_plan_to_member(uuid,text,text)'::regprocedure)
  ) > 0
  AND position(
    'ra.location_id is null'
    IN lower(pg_catalog.pg_get_functiondef('public.assign_nutrition_plan_to_member(uuid,text,text)'::regprocedure))
  ) = 0,
  'nutrition assignment requires explicit member location assignment'
);

SELECT * FROM finish();
ROLLBACK;
