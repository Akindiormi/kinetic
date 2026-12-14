BEGIN;

SELECT plan(11);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'membership_plans'
      AND p.polname = 'membership_plans_staff_manage'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) LIKE '%has_location_role%'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%has_location_role%'
  ),
  'membership plan management is guarded by location-scoped owner/management policy'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'membership_requests'
      AND p.polname = 'membership_requests_member_create'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%auth.uid()%'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%status%'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%is_active%'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%role%'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) LIKE '%location_id%'
  ),
  'member enrolment requests require the signed-in member, an active plan and explicit gym assignment'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'membership_requests'
      AND p.polcmd IN ('w', '*')
  ),
  'membership request status cannot be changed through the removed direct staff update policy'
);

SELECT ok(
  position('has_location_role' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0
  AND position('auth.uid()' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0
  AND position('for update' IN lower(pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure))) > 0,
  'membership request updates use an authenticated, location-authorized, row-locked RPC'
);

SELECT ok(
  position('reviewing' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0
  AND position('contacted' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0
  AND position('declined' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0,
  'membership request RPC accepts only the supported review outcomes'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = 'public.membership_request_internal_notes'::regclass),
  'internal membership notes have row-level security enabled'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'membership_request_internal_notes'
      AND p.polname = 'membership_request_internal_notes_staff_read'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) LIKE '%has_location_role%'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'membership_request_internal_notes'
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) NOT LIKE '%has_location_role%'
  ),
  'internal notes are readable only through location-authorized staff policy'
);

SELECT ok(
  position('membership_request_internal_notes' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0,
  'the authorized request-update RPC writes internal notes separately from member-visible requests'
);

SELECT ok(
  position('public.membership_requests' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0
  AND position('public.has_location_role' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0
  AND position('public.membership_request_internal_notes' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0
  AND EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.update_membership_request(uuid,text,text)'::regprocedure
      AND p.proconfig @> ARRAY['search_path=public, pg_temp']
  ),
  'membership request RPC qualifies database objects and uses the trusted public, pg_temp search_path'
);


SELECT ok(
  position('p_status IS NULL' IN pg_catalog.pg_get_functiondef('public.update_membership_request(uuid,text,text)'::regprocedure)) > 0,
  'membership request RPC explicitly rejects NULL status values'
);


SELECT ok(
  (
    SELECT p.prosecdef
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.update_membership_request(uuid,text,text)'::regprocedure
  )
  AND NOT pg_catalog.has_function_privilege(
    'anon',
    'public.update_membership_request(uuid,text,text)',
    'EXECUTE'
  )
  AND pg_catalog.has_function_privilege(
    'authenticated',
    'public.update_membership_request(uuid,text,text)',
    'EXECUTE'
  ),
  'membership request RPC is SECURITY DEFINER and executable only by authenticated API users'
);

SELECT * FROM finish();
ROLLBACK;
