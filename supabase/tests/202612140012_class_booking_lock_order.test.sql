BEGIN;

SELECT plan(4);

SELECT ok(
  position('FOR UPDATE OF s' IN pg_catalog.pg_get_functiondef('public.cancel_class_booking(uuid)'::regprocedure)) > 0
  AND position('FOR UPDATE OF s' IN pg_catalog.pg_get_functiondef('public.cancel_class_booking(uuid)'::regprocedure))
      < position('FOR UPDATE;' IN pg_catalog.pg_get_functiondef('public.cancel_class_booking(uuid)'::regprocedure)),
  'booking cancellation locks the session before locking the member booking'
);

SELECT ok(
  position('FOR UPDATE OF s' IN pg_catalog.pg_get_functiondef('public.decide_class_booking(uuid,text)'::regprocedure)) > 0
  AND position('FOR UPDATE OF s' IN pg_catalog.pg_get_functiondef('public.decide_class_booking(uuid,text)'::regprocedure))
      < position('FOR UPDATE;' IN pg_catalog.pg_get_functiondef('public.decide_class_booking(uuid,text)'::regprocedure)),
  'staff booking decisions lock the session before locking the booking'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.cancel_class_booking(uuid)'::regprocedure
      AND p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
  )
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.decide_class_booking(uuid,text)'::regprocedure
      AND p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
  ),
  'both booking mutation RPCs remain SECURITY DEFINER with the trusted public, pg_temp search_path'
);

SELECT ok(
  NOT pg_catalog.has_function_privilege('anon','public.cancel_class_booking(uuid)','EXECUTE')
  AND pg_catalog.has_function_privilege('authenticated','public.cancel_class_booking(uuid)','EXECUTE')
  AND NOT pg_catalog.has_function_privilege('anon','public.decide_class_booking(uuid,text)','EXECUTE')
  AND pg_catalog.has_function_privilege('authenticated','public.decide_class_booking(uuid,text)','EXECUTE'),
  'only authenticated users can execute the booking mutation RPCs'
);

SELECT * FROM finish();
ROLLBACK;
