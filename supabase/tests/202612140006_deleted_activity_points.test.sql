BEGIN;

SELECT plan(6);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
    WHERE tgrelid = 'public.member_food_logs'::regclass
      AND tgname = 'member_food_activity_revoke'
      AND NOT tgisinternal
  ),
  'deleting a food log invokes activity-point cleanup'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
    WHERE tgrelid = 'public.community_posts'::regclass
      AND tgname = 'community_post_activity_revoke'
      AND NOT tgisinternal
  ),
  'deleting a community post invokes activity-point cleanup'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
    WHERE tgrelid = 'public.member_challenge_entries'::regclass
      AND tgname = 'challenge_join_activity_revoke'
      AND NOT tgisinternal
  ),
  'deleting a challenge entry invokes activity-point cleanup'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'remove_food_log_activity',
        'remove_community_post_activity',
        'remove_challenge_join_activity'
      )
      AND (
        pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
        OR pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE')
      )
  ),
  'activity cleanup trigger functions are not exposed as RPCs'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'remove_food_log_activity',
        'remove_community_post_activity',
        'remove_challenge_join_activity'
      )
      AND COALESCE(pg_catalog.trim(both '"' from (
        SELECT o.option_value
        FROM pg_catalog.pg_options_to_table(p.proconfig) AS o
        WHERE o.option_name = 'search_path'
      )), '<unset>') <> ''
  ),
  'activity cleanup trigger functions pin an empty search_path'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'remove_food_log_activity',
        'remove_community_post_activity',
        'remove_challenge_join_activity'
      )
      AND EXISTS (
        SELECT 1
        FROM pg_catalog.aclexplode(
          COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
        ) AS acl
        WHERE acl.grantee = 0
          AND acl.privilege_type = 'EXECUTE'
      )
  ),
  'activity cleanup trigger functions have no PUBLIC execute grant'
);

SELECT * FROM finish();
ROLLBACK;
