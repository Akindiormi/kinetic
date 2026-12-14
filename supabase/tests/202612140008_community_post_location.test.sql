BEGIN;

SELECT plan(4);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'authenticated',
    'public.community_posts',
    'UPDATE'
  ),
  'members cannot update community posts directly'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege(
    'anon',
    'public.community_posts',
    'UPDATE'
  ),
  'anonymous users cannot update community posts'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'community_posts'
      AND p.polname = 'community_posts_author_update'
  ),
  'author update policy that allowed location changes is removed'
);

SELECT ok(
  pg_catalog.has_table_privilege(
    'authenticated',
    'public.community_posts',
    'SELECT'
  ),
  'members retain community post read access'
);

SELECT * FROM finish();
ROLLBACK;
