BEGIN;

SELECT plan(2);

SELECT ok(
  position(
    'p_decision IS NULL'
    IN pg_catalog.pg_get_functiondef('public.decide_class_booking(uuid,text)'::regprocedure)
  ) > 0,
  'booking decision RPC explicitly rejects NULL decisions before changing booking status'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.decide_class_booking(uuid,text)'::regprocedure
      AND p.prosecdef
      AND p.proconfig @> ARRAY['search_path=public, pg_temp']
  )
  AND NOT pg_catalog.has_function_privilege(
    'anon',
    'public.decide_class_booking(uuid,text)',
    'EXECUTE'
  )
  AND pg_catalog.has_function_privilege(
    'authenticated',
    'public.decide_class_booking(uuid,text)',
    'EXECUTE'
  ),
  'booking decision RPC remains SECURITY DEFINER with the trusted public, pg_temp search_path and authenticated-only execution'
);

SELECT * FROM finish();
ROLLBACK;
