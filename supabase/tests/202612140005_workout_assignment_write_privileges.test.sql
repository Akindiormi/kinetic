BEGIN;

SELECT plan(8);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.member_workout_assignments',
    'INSERT'
  ),
  'members cannot create workout assignments directly'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.member_workout_assignments',
    'UPDATE'
  ),
  'members cannot rewrite workout assignment metadata or status'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.member_workout_assignments',
    'DELETE'
  ),
  'members cannot delete workout assignments directly'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege('anon', 'public.member_workout_assignments', 'INSERT')
  AND NOT pg_catalog.has_table_privilege('anon', 'public.member_workout_assignments', 'UPDATE')
  AND NOT pg_catalog.has_table_privilege('anon', 'public.member_workout_assignments', 'DELETE'),
  'anonymous users cannot write workout assignments'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'member_workout_assignments'
      AND p.polname IN (
        'member_workouts_coach_assign',
        'member_workouts_member_update'
      )
  ),
  'direct workout-assignment write policies are removed'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'member_workout_assignments'
      AND p.polname = 'member_workouts_self_read'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) NOT LIKE '%assigned_by%'
  ),
  'former assigners do not retain assignment read access'
);

SELECT ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'public.assign_workout_to_member(uuid,text)',
    'EXECUTE'
  ),
  'staff can continue assigning workouts through the validated RPC'
);

SELECT ok(
  NOT pg_catalog.has_function_privilege(
    'anon',
    'public.assign_workout_to_member(uuid,text)',
    'EXECUTE'
  ),
  'anonymous users cannot call the workout assignment RPC'
);

SELECT * FROM finish();
ROLLBACK;
