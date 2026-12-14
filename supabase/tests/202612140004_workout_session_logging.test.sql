BEGIN;

SELECT plan(6);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.member_workout_sessions',
    'INSERT'
  ),
  'members cannot insert workout sessions directly'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'anon',
    'public.member_workout_sessions',
    'INSERT'
  ),
  'anonymous users cannot insert workout sessions'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'member_workout_sessions'
      AND p.polname = 'member_workout_sessions_member_insert'
  ),
  'direct member workout-session insert policy is removed'
);

SELECT ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'public.log_member_workout_session(uuid,integer,integer,text)',
    'EXECUTE'
  ),
  'authenticated members can use the validated workout logging RPC'
);

SELECT ok(
  NOT pg_catalog.has_function_privilege(
    'anon',
    'public.log_member_workout_session(uuid,integer,integer,text)',
    'EXECUTE'
  ),
  'anonymous users cannot call the workout logging RPC'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.oid = 'public.log_member_workout_session(uuid,integer,integer,text)'::regprocedure
      AND COALESCE((
        SELECT o.option_value
        FROM pg_catalog.pg_options_to_table(p.proconfig) AS o
        WHERE o.option_name = 'search_path'
      ), '<unset>') <> 'public, pg_temp'
  ),
  'workout logging RPC uses the trusted public, pg_temp search_path'
);

SELECT * FROM finish();
ROLLBACK;
