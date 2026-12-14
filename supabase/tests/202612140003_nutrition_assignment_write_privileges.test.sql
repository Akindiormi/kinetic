BEGIN;

SELECT plan(4);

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
