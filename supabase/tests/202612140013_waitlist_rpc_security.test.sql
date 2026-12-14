BEGIN;

SELECT plan(9);

SELECT ok(
  (SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
     FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.offer_next_waitlist_member(uuid)'::regprocedure),
  'offer creation is SECURITY DEFINER with the trusted public, pg_temp search_path'
);

SELECT ok(
  (SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
     FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.refresh_waitlist_offers()'::regprocedure),
  'offer refresh is SECURITY DEFINER with the trusted public, pg_temp search_path'
);

SELECT ok(
  (SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
     FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.accept_waitlist_offer(uuid)'::regprocedure),
  'offer acceptance is SECURITY DEFINER with the trusted public, pg_temp search_path'
);

SELECT ok(
  (SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
     FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.decline_waitlist_offer(uuid)'::regprocedure),
  'offer decline is SECURITY DEFINER with the trusted public, pg_temp search_path'
);

SELECT ok(
  NOT pg_catalog.has_function_privilege('anon','public.refresh_waitlist_offers()','EXECUTE')
  AND NOT pg_catalog.has_function_privilege('authenticated','public.refresh_waitlist_offers()','EXECUTE')
  AND pg_catalog.has_function_privilege('service_role','public.refresh_waitlist_offers()','EXECUTE'),
  'global waitlist refresh is restricted to the trusted service role'
);

SELECT ok(
  NOT pg_catalog.has_function_privilege('anon','public.accept_waitlist_offer(uuid)','EXECUTE')
  AND pg_catalog.has_function_privilege('authenticated','public.accept_waitlist_offer(uuid)','EXECUTE')
  AND NOT pg_catalog.has_function_privilege('service_role','public.accept_waitlist_offer(uuid)','EXECUTE'),
  'waitlist acceptance is available only to authenticated members'
);

SELECT ok(
  NOT pg_catalog.has_function_privilege('anon','public.decline_waitlist_offer(uuid)','EXECUTE')
  AND pg_catalog.has_function_privilege('authenticated','public.decline_waitlist_offer(uuid)','EXECUTE')
  AND NOT pg_catalog.has_function_privilege('service_role','public.decline_waitlist_offer(uuid)','EXECUTE'),
  'waitlist decline is available only to authenticated members'
);

SELECT ok(
  position('offer_expires_at IS NULL' IN pg_catalog.pg_get_functiondef('public.offer_next_waitlist_member(uuid)'::regprocedure)) > 0,
  'malformed offered rows without an expiry are expired before issuing another offer'
);

SELECT ok(
  position('FOR UPDATE OF s' IN pg_catalog.pg_get_functiondef('public.accept_waitlist_offer(uuid)'::regprocedure))
    < position('FOR UPDATE OF w' IN pg_catalog.pg_get_functiondef('public.accept_waitlist_offer(uuid)'::regprocedure))
  AND position('FOR UPDATE OF s' IN pg_catalog.pg_get_functiondef('public.decline_waitlist_offer(uuid)'::regprocedure))
    < position('FOR UPDATE OF w' IN pg_catalog.pg_get_functiondef('public.decline_waitlist_offer(uuid)'::regprocedure)),
  'acceptance and decline acquire the session lock before the waitlist-entry lock'
);

SELECT * FROM finish();
ROLLBACK;
