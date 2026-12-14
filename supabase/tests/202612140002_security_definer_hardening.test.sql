BEGIN;

SELECT plan(10);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_default_acl d
    LEFT JOIN pg_catalog.pg_namespace n ON n.oid = d.defaclnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(d.defaclacl) AS privilege
    WHERE d.defaclobjtype = 'f'
      AND d.defaclrole = (SELECT r.oid FROM pg_catalog.pg_roles r WHERE r.rolname = current_user)
      AND (d.defaclnamespace = 0 OR n.nspname = 'public')
      AND privilege.privilege_type = 'EXECUTE'
      AND (
        privilege.grantee = 0
        OR privilege.grantee IN (
          SELECT r.oid
          FROM pg_catalog.pg_roles r
          WHERE r.rolname IN ('anon', 'authenticated')
        )
      )
  ),
  'default function privileges do not grant API execution'
);

SELECT ok(
  NOT pg_catalog.has_schema_privilege('anon', 'public', 'CREATE')
  AND NOT pg_catalog.has_schema_privilege('authenticated', 'public', 'CREATE'),
  'API roles cannot create objects in public ahead of pg_temp in the trusted search_path'
);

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
      ), '<unset>') <> 'public, pg_temp'
  ),
  'every public SECURITY DEFINER function uses the trusted public, pg_temp search_path'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
    ) AS privilege
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND privilege.grantee = 0
      AND privilege.privilege_type = 'EXECUTE'
  ),
  'no public SECURITY DEFINER function is executable by PUBLIC'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.oid <> 'public.has_location_role(uuid,text[])'::regprocedure
      AND pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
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
  NOT EXISTS (
    SELECT 1
    FROM unnest(ARRAY[
      'public.handle_new_auth_user()'::regprocedure,
      'public.offer_next_waitlist_member(uuid)'::regprocedure,
      'public.create_waitlist_offer_notification()'::regprocedure,
      'public.record_workout_activity()'::regprocedure,
      'public.record_food_activity()'::regprocedure,
      'public.notify_member_nutrition_assignment()'::regprocedure,
      'public.notify_members_new_challenge()'::regprocedure,
      'public.record_community_post_activity()'::regprocedure,
      'public.record_challenge_join_activity()'::regprocedure
    ]) AS internal_functions(function_oid)
    WHERE pg_catalog.has_function_privilege(
      'authenticated',
      internal_functions.function_oid,
      'EXECUTE'
    )
  ),
  'internal and trigger-only security-definer functions are not exposed as RPCs'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM unnest(ARRAY[
      'public.assign_location_role(uuid,uuid,text)'::regprocedure,
      'public.create_owner_location(text,text,text)'::regprocedure,
      'public.book_class_session(uuid)'::regprocedure,
      'public.cancel_class_booking(uuid)'::regprocedure,
      'public.decide_class_booking(uuid,text)'::regprocedure,
      'public.list_location_trainers(uuid)'::regprocedure,
      'public.assign_session_coach(uuid,uuid)'::regprocedure,
      'public.record_staff_checkin(uuid,text,text)'::regprocedure,
      'public.assign_workout_to_member(uuid,text)'::regprocedure,
      'public.update_membership_request(uuid,text,text)'::regprocedure,
      'public.list_location_staff(uuid)'::regprocedure,
      'public.assign_staff_task(uuid,uuid,timestamptz)'::regprocedure,
      'public.list_location_role_assignments(uuid)'::regprocedure,
      'public.find_location_user_by_email(uuid,text)'::regprocedure,
      'public.remove_location_role(uuid)'::regprocedure,
      'public.update_public_lead_status(uuid,text)'::regprocedure,
      'public.accept_waitlist_offer(uuid)'::regprocedure,
      'public.decline_waitlist_offer(uuid)'::regprocedure,
      'public.mark_member_notification_read(uuid)'::regprocedure,
      'public.mark_all_member_notifications_read()'::regprocedure,
      'public.update_member_contact_details(uuid,uuid,text,text)'::regprocedure,
      'public.list_trainer_members()'::regprocedure,
      'public.assign_nutrition_plan_to_member(uuid,text,text)'::regprocedure
    ]) AS rpc_functions(function_oid)
    WHERE NOT pg_catalog.has_function_privilege(
      'authenticated',
      rpc_functions.function_oid,
      'EXECUTE'
    )
  ),
  'every intended application RPC remains executable by authenticated users'
);

SELECT ok(
  pg_catalog.has_function_privilege(
    'service_role',
    'public.refresh_waitlist_offers()',
    'EXECUTE'
  ),
  'only the server role can execute the global waitlist refresh RPC'
);

SELECT * FROM finish();
ROLLBACK;
