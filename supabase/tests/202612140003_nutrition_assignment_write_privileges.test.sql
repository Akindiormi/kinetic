BEGIN;

SELECT plan(6);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.member_nutrition_assignments',
    'INSERT'
  ),
  'authenticated users cannot insert nutrition assignments directly'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.member_nutrition_assignments',
    'UPDATE'
  ),
  'members cannot rewrite assignment status, coach notes or assignee fields'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.member_nutrition_assignments',
    'DELETE'
  ),
  'authenticated users cannot delete nutrition assignments directly'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'anon',
    'public.member_nutrition_assignments',
    'INSERT'
  )
  AND NOT pg_catalog.has_table_privilege(
    'anon',
    'public.member_nutrition_assignments',
    'UPDATE'
  )
  AND NOT pg_catalog.has_table_privilege(
    'anon',
    'public.member_nutrition_assignments',
    'DELETE'
  ),
  'anonymous users cannot write nutrition assignments'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'member_nutrition_assignments'
      AND p.polname = 'nutrition_assignments_member_trainer_read'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) NOT LIKE '%assigned_by%'
  ),
  'assignment visibility no longer persists for former assigners'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'member_nutrition_assignments'
      AND p.polname IN (
        'nutrition_assignments_coach_insert',
        'nutrition_assignments_member_update'
      )
  ),
  'direct-write assignment policies are removed'
);

SELECT * FROM finish();
ROLLBACK;
