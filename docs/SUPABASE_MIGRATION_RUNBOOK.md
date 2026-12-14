# KINETIC Supabase migration runbook

**Status: review draft — do not run against production yet.**

This runbook records the migration files currently in `supabase/migrations` and their known ordering constraints. It is not proof that any migration has been applied to the connected Supabase project. The first three core migrations were previously believed to be applied; the owner-location bootstrap status is uncertain. Confirm the remote migration history and actual schema before applying anything.

## Safety rules

1. Do not paste service-role keys into source control, chat, or client-side environment variables.
2. Back up the target database and confirm a restore path before any production migration.
3. Inspect the Supabase migration history and schema before marking any migration as applied or attempting to replay it.
4. Never mark a migration as applied merely because the UI code exists. Compare the remote schema, functions, constraints, grants and RLS policies with the exact SQL file.
5. Test the complete sequence on a disposable Supabase project first. Use separate owner, management, reception, trainer, staff, member and anonymous sessions for access checks.
6. Do not apply only the newest migration to a database that is missing its prerequisites.
7. Stop on any SQL error, unexpected schema drift or unexpected policy/function definition. Do not continue with later migrations until the cause is understood.

## Migration sequence

Apply in this order on a clean database. If a migration is already present in the target history, verify that its effects match the repository version before skipping it.

| Order | Migration | Purpose / dependency |
|---:|---|---|
| 1 | `202611270001_initial_core.sql` | Core locations, profiles, roles, memberships, payments, attendance, classes, bookings, tasks, settings and base RLS helpers. |
| 2 | `202611270002_auth_profile_bootstrap.sql` | Auth-user profile/role bootstrap; depends on core tables. |
| 3 | `202611270003_owner_role_management.sql` | Owner role assignment function; depends on roles and audit log. |
| 4 | `202612010001_owner_location_bootstrap.sql` | Owner location creation and owner-location assignment; depends on core roles and audit log. Confirm whether already applied. |
| 5 | `202612120001_safe_class_booking.sql` | Secure class booking and waitlist RPC; base for subsequent booking changes. |
| 6 | `202612120002_class_booking_cancellation.sql` | Booking cancellation RPC; follows safe booking. |
| 7 | `202612120003_waitlist_and_staff_booking_controls.sql` | Waitlist promotion and staff booking decisions; follows booking and cancellation. |
| 8 | `202612130001_trainer_session_assignment.sql` | Trainer lookup and session assignment; also updates the booking decision function from the previous booking migration. |
| 9 | `202612130002_trainer_assigned_schedule.sql` | Trainer-specific session visibility; follows trainer assignment. |
| 10 | `202612130003_owner_configured_checkin.sql` | Staff check-in RPC and check-in policy updates. |
| 11 | `202612130004_workout_library.sql` | Workout plans, exercises and member assignments. |
| 12 | `202612130005_trainer_questions.sql` | Member-to-trainer question workflow. |
| 13 | `202612130006_membership_plan_management.sql` | Membership plan management policies and index. |
| 14 | `202612130007_membership_enquiry_requests.sql` | Membership enquiry table and policies; prerequisite for 010 and 011. |
| 15 | `202612130008_public_gym_profiles.sql` | Public read policy for explicitly published gym profiles. |
| 16 | `202612130009_public_testimonials.sql` | Public testimonials table and policies; prerequisite for 012. |
| 17 | `202612130010_secure_membership_request_updates.sql` | Replaces direct membership-request updates with a scoped RPC; follows 007. |
| 18 | `202612130011_private_membership_request_notes.sql` | Migrates staff notes into a staff-only table and drops the old note column; **must follow 010**. |
| 19 | `202612130012_testimonial_permission_confirmation.sql` | Adds publication permission evidence and constraints; **must follow 009**. |
| 20 | `202612130013_staff_task_assignment.sql` | Staff directory and task-assignment RPCs; depends on staff tasks, roles and audit log. |
| 21 | `202612130014_owner_team_management.sql` | Owner team lookup and role-management RPCs; depends on role assignments and audit log. |
| 22 | `202612130015_member_notification_preferences.sql` | Member notification preferences and consent evidence. This stores preferences only; it does not send messages. |
| 23 | `202612130016_public_lead_capture.sql` | Public free-trial/general enquiry capture; depends on locations, published public profiles and location-role helper. |
| 24 | `202612130017_pro_shop_catalogue.sql` | Location-scoped Pro Shop catalogue; depends on locations, profiles and location-role helper. |
| 25 | `202612130018_product_enquiry_type.sql` | Extends public lead request types for Pro Shop product enquiries; follows migration 016. |
| 26 | `202612130019_time_limited_waitlist_offers.sql` | Adds explicit 12-hour waitlist offers, member accept/decline RPCs, expiry handling and safe promotion; replaces the earlier automatic booking promotion in migration 003. |
| 27 | `202612130020_member_notification_inbox.sql` | Adds a private in-app notification inbox and records notifications when waitlist offers are created. External email/SMS delivery is not included. |
| 28 | `202612130021_payment_processing_foundation.sql` | Adds payment idempotency metadata and a server-only webhook event ledger. Stripe is selected, but this migration does not connect it or activate memberships. |
| 29 | `202612130022_stripe_connect_accounts.sql` | Adds a private per-location Stripe connected-account record and provider-account references for direct-charge reconciliation. Server-only writes; no onboarding or checkout integration is included. |
| 30 | `202612130023_member_profile_contact_updates.sql` | Adds the member profile contact-update workflow. |
| 31 | `202612130024_fitness_learning_hub.sql` | Adds the fitness learning/tutorial hub foundation. |
| 32 | `202612130025_scope_learning_hub_to_members.sql` | Restricts learning-hub access to eligible members; follows migration 024. |
| 33 | `202612130026_kling_video_output_tracking.sql` | Tracks generated learning-video outputs. |
| 34 | `202612130027_learning_video_archival_status.sql` | Adds archival lifecycle status for learning videos. |
| 35 | `202612130028_link_tutorials_to_generation_requests.sql` | Links tutorials to their video-generation requests. |
| 36 | `202612130029_trainer_roster_and_workout_progress.sql` | Adds trainer roster and workout-progress data. |
| 37 | `202612130030_nutrition_programmes_and_food_logs.sql` | Adds nutrition programmes and member food logs. |
| 38 | `202612130031_member_engagement_community.sql` | Adds activity events, gym challenges, community posts and push-subscription storage. |
| 39 | `202612130032_nutrition_and_challenge_notifications.sql` | Adds in-app notifications for nutrition and challenge workflows. |
| 40 | `202612140001_secure_member_activity_points.sql` | Removes member self-insert access to activity points and awards community/challenge points only from database triggers. |
| 41 | `202612140002_harden_security_definer_functions.sql` | Pins all audited public `SECURITY DEFINER` functions to an empty search path and applies an explicit execute-grant allowlist. |
| 42 | `202612140003_lock_nutrition_assignment_writes.sql` | Restricts nutrition-assignment reads to the member or currently authorized location staff; routes writes through the validated assignment RPC. |
| 43 | `202612140004_secure_workout_session_logging.sql` | Removes direct member inserts into workout-session records and routes self-reported completion through a validated, server-timestamped RPC. |
| 44 | `202612140005_lock_workout_assignment_writes.sql` | Removes direct workout-assignment writes and former-assigner read access; staff assignment remains available through the validated RPC. |
| 45 | `202612140006_revoke_deleted_activity_points.sql` | Removes points when food logs, community posts or challenge entries are deleted, preventing orphaned rewards. |
| 46 | `202612140007_scope_member_access_to_locations.sql` | Prevents global placeholder member roles from granting access across gyms; published learning, coaching, challenge and support data require explicit location assignment. |
| 47 | `202612140008_lock_community_post_location.sql` | Removes direct post edits that could move a member's community post into another gym; members retain read and delete access. |
| 48 | `202612140009_fix_membership_request_search_path.sql` | Replaces the membership-request update RPC with a schema-qualified implementation pinned to an empty `search_path`, compatible with security-definer hardening. |\n| 49 | `202612140010_reject_null_membership_request_status.sql` | Explicitly rejects NULL review statuses; SQL `NOT IN` alone does not reject NULL because it evaluates to unknown. |

**Migration-version blocker found 2026-12-14:** the repository contains both `202612130022_member_directory_read_access.sql` and `202612130022_stripe_connect_accounts.sql`. Supabase migration versions must be unique. Reconcile the remote migration history and determine whether either file has been applied before renaming or re-versioning anything. Do not run the full sequence or production migrations until this duplicate version is resolved. The table above also extends the previous runbook; it is not evidence that these migrations have been applied. Migration 041–049 and their pgTAP regression tests are repository changes only; they have not been run against a disposable or live Supabase database. The sole anonymous execution exception is `public.has_location_role(uuid,text[])`, retained because existing public-read RLS policies call it; with no authenticated JWT subject, it returns false. The pgTAP suite explicitly checks that behavior and denies anonymous execution of every other public security-definer function.


The sequence above preserves the explicit dependency pairs: booking 001 → 002 → 003; trainer assignment 001 → trainer schedule 002; membership requests 007 → secure updates 010 → private notes 011; testimonials 009 → permission confirmation 012. The remaining timestamp order is retained to keep the rollout predictable.

## Preflight on the target project

- [ ] Confirm the project reference and that the target is the intended development/staging database.
- [ ] Take a database backup and confirm how it will be restored.
- [ ] Run `supabase migration list` after linking the intended project; save the output with the release record.
- [ ] Inspect the actual schema for the core tables, helper functions, grants and RLS policies from migrations 001–004.
- [ ] Reconcile any manually applied SQL with the migration history before using `supabase db push`.
- [ ] Review all pending SQL diffs. Do not use `migration repair` unless the remote schema has been compared and the reason is documented.
- [ ] Confirm the project is on a supported PostgreSQL version and required extensions are available.

## Disposable-project rehearsal

1. Create a disposable Supabase project with no KINETIC application data.
2. Link the CLI to that project using its project reference; keep credentials local.
3. Apply the complete sequence using the Supabase CLI only after reviewing the pending migration list.
4. Check that every migration completes without errors.
5. Inspect all created/changed tables, indexes, constraints, functions, grants and RLS policies.
6. Test anonymous access: published public profiles, testimonials, public leads insert, published shop products; no access to private lead rows, drafts or internal notes.
7. Test member access: own profile, preferences, bookings, membership requests, notification preferences and workout assignments only.
8. Test trainer/reception/staff/management/owner boundaries, including a user assigned to multiple locations. Attempt cross-location reads and writes and confirm they are denied.
9. Test the security-definer RPCs with valid and invalid IDs, roles and status values.
10. Save SQL output, test evidence and the exact migration commit SHA before preparing a production rollout.

## Production rollout gate

- [ ] Disposable-project rehearsal completed successfully.
- [ ] Security/RLS tests completed with separate accounts.
- [ ] Backup and restore path confirmed.
- [ ] Remote migration history reconciled; no migration is blindly replayed.
- [ ] Owner approves the rollout window and any expected downtime.
- [ ] Apply only the reviewed pending migrations, then run smoke tests for auth, booking, check-in, membership enquiries, public leads, reviews and Pro Shop.
- [ ] Record the applied migration versions and CI commit SHA.

## Known product boundaries

- Membership catalogue prices do not create subscriptions or charge cards.
- Notification preferences and SMS consent are stored, but no email/SMS provider sends messages yet.
- Waitlist offers default to 12 hours (owner configuration may set 1–72 hours). Offers are refreshed when members or staff load booking/class pages; no scheduled database job is configured yet, so expiry processing is demand-driven rather than guaranteed at the exact deadline.
- Waitlist offers create an in-app notification. Email and SMS delivery are not connected.
- Public leads require manual follow-up; no CRM or auto-response is connected. Product enquiries are classified separately but still require staff follow-up.
- Waitlist acceptance creates the actual booking; declining or expiring an offer advances the queue when the next booking/class/staff page refreshes offers.
- The notification inbox is in-app only; do not describe its records as email, SMS or push messages.
- Payment migrations 021–022 are a Stripe Connect foundation only. The launch decision is US-first, USD checkout, with each gym connecting its own Stripe account and direct charges as the recommended model. No onboarding, checkout, webhook endpoint or membership activation is implemented by these migrations. Do not enable checkout until the Connect account type/capabilities, secret provisioning, sandbox tests and owner-configurable activation/refund policies are approved.
- Pro Shop products are catalogue listings only. Inventory, stock reservations, orders, checkout, payment, pickup, delivery and fulfilment are not implemented.
- Do not treat code-level CI success as proof that Supabase migrations or live RLS behavior have been verified.
