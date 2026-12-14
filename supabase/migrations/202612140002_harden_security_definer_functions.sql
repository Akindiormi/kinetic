-- Harden every application-owned SECURITY DEFINER function in public.
-- Empty search_path is safe here because the audited function bodies use
-- schema-qualified application objects; pg_catalog remains implicitly visible.
-- Revoke execution from all API roles first, then grant only the intended RPCs.

ALTER FUNCTION public.has_location_role(uuid, text[]) SET search_path = '';
ALTER FUNCTION public.handle_new_auth_user() SET search_path = '';
ALTER FUNCTION public.assign_location_role(uuid, uuid, text) SET search_path = '';
ALTER FUNCTION public.create_owner_location(text, text, text) SET search_path = '';
ALTER FUNCTION public.book_class_session(uuid) SET search_path = '';
ALTER FUNCTION public.cancel_class_booking(uuid) SET search_path = '';
ALTER FUNCTION public.decide_class_booking(uuid, text) SET search_path = '';
ALTER FUNCTION public.list_location_trainers(uuid) SET search_path = '';
ALTER FUNCTION public.assign_session_coach(uuid, uuid) SET search_path = '';
ALTER FUNCTION public.record_staff_checkin(uuid, text, text) SET search_path = '';
ALTER FUNCTION public.assign_workout_to_member(uuid, text) SET search_path = '';
ALTER FUNCTION public.update_membership_request(uuid, text, text) SET search_path = '';
ALTER FUNCTION public.list_location_staff(uuid) SET search_path = '';
ALTER FUNCTION public.assign_staff_task(uuid, uuid, timestamptz) SET search_path = '';
ALTER FUNCTION public.list_location_role_assignments(uuid) SET search_path = '';
ALTER FUNCTION public.find_location_user_by_email(uuid, text) SET search_path = '';
ALTER FUNCTION public.remove_location_role(uuid) SET search_path = '';
ALTER FUNCTION public.update_public_lead_status(uuid, text) SET search_path = '';
ALTER FUNCTION public.offer_next_waitlist_member(uuid) SET search_path = '';
ALTER FUNCTION public.refresh_waitlist_offers() SET search_path = '';
ALTER FUNCTION public.accept_waitlist_offer(uuid) SET search_path = '';
ALTER FUNCTION public.decline_waitlist_offer(uuid) SET search_path = '';
ALTER FUNCTION public.mark_member_notification_read(uuid) SET search_path = '';
ALTER FUNCTION public.mark_all_member_notifications_read() SET search_path = '';
ALTER FUNCTION public.create_waitlist_offer_notification() SET search_path = '';
ALTER FUNCTION public.update_member_contact_details(uuid, uuid, text, text) SET search_path = '';
ALTER FUNCTION public.list_trainer_members() SET search_path = '';
ALTER FUNCTION public.assign_nutrition_plan_to_member(uuid, text, text) SET search_path = '';
ALTER FUNCTION public.record_workout_activity() SET search_path = '';
ALTER FUNCTION public.record_food_activity() SET search_path = '';
ALTER FUNCTION public.notify_member_nutrition_assignment() SET search_path = '';
ALTER FUNCTION public.notify_members_new_challenge() SET search_path = '';
ALTER FUNCTION public.record_community_post_activity() SET search_path = '';
ALTER FUNCTION public.record_challenge_join_activity() SET search_path = '';

-- Remove implicit PUBLIC execution and any direct grants to API roles.
REVOKE ALL ON FUNCTION public.has_location_role(uuid, text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_location_role(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_owner_location(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.book_class_session(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_class_booking(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decide_class_booking(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_location_trainers(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_session_coach(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_staff_checkin(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_workout_to_member(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_membership_request(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_location_staff(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_staff_task(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_location_role_assignments(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.find_location_user_by_email(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.remove_location_role(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_public_lead_status(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.offer_next_waitlist_member(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_waitlist_offers() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_waitlist_offer(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decline_waitlist_offer(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_member_notification_read(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_all_member_notifications_read() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_waitlist_offer_notification() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_member_contact_details(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_trainer_members() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_nutrition_plan_to_member(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_workout_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_food_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_member_nutrition_assignment() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_members_new_challenge() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_community_post_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_challenge_join_activity() FROM PUBLIC, anon, authenticated;

-- Prevent newly created functions owned by this migration role from inheriting
-- broad API execution. New RPCs must receive explicit grants below their definitions.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;

-- RLS policies call this helper, and the application calls the listed RPCs.
-- Public-read RLS policies also invoke this helper. For anon, auth.uid() is NULL\n-- and the helper can only return false; no other privileged RPC is exposed.\nGRANT EXECUTE ON FUNCTION public.has_location_role(uuid, text[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_location_role(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_owner_location(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.book_class_session(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_class_booking(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_class_booking(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_location_trainers(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_session_coach(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_staff_checkin(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_workout_to_member(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_membership_request(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_location_staff(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_staff_task(uuid, uuid, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_location_role_assignments(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_location_user_by_email(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_location_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_public_lead_status(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_waitlist_offers() TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_waitlist_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_waitlist_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_member_notification_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_member_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_member_contact_details(uuid, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_trainer_members() TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_nutrition_plan_to_member(uuid, text, text) TO authenticated;
