BEGIN;

SELECT plan(5);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND COALESCE((
        SELECT o.option_value
        FROM pg_catalog.pg_options_to_table(p.proconfig) AS o
        WHERE o.option_name = 'search_path'
      ), '<unset>') <> ''
  ),
  'every public SECURITY DEFINER function pins an empty search_path'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.oid <> 'public.has_location_role(uuid,text[])'::regprocedure\n      AND pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  'anonymous role cannot execute public SECURITY DEFINER functions'
);

SET LOCAL ROLE anon;
SELECT is(
  public.has_location_role('00000000-0000-0000-0000-000000000000'::uuid, ARRAY['owner']::text[]),
  false,
  'anonymous role receives no location-role elevation'
);
RESET ROLE;

SELECT ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'public.has_location_role(uuid,text[])',
    'EXECUTE'
  ),
  'authenticated role can execute the RLS role-check helper'
);

SELECT ok(
  NOT pg_catalog.has_function_privilege(
    'authenticated',
    'public.record_community_post_activity()',
    'EXECUTE'
  )
  AND NOT pg_catalog.has_function_privilege(
    'authenticated',
    'public.record_challenge_join_activity()',
    'EXECUTE'
  )
  AND NOT pg_catalog.has_function_privilege(
    'authenticated',
    'public.notify_members_new_challenge()',
    'EXECUTE'
  ),
  'trigger-only security-definer functions are not exposed as RPCs'
);

SELECT * FROM finish();
ROLLBACK;
