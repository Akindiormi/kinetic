# KINETIC implementation status

Updated: 2026-12-14

## Completed foundation

- [x] Next.js App Router, TypeScript, Tailwind CSS foundation
- [x] Responsive public homepage
- [x] Login and registration page UI and Supabase email/password auth flow
- [x] Supabase browser/server clients and auth callback route
- [x] Middleware protection for /app routes
- [x] Initial core database migration applied to the development Supabase project
- [x] Auth profile bootstrap migration applied
- [x] Owner role-management RPC migration applied
- [x] Initial RLS policies and core schema
- [x] Versioned API health endpoint
- [x] API conventions and initial data-model documentation
- [x] Owner decision log in OPEN_QUESTIONS.md
- [x] GitHub Actions lint, typecheck, and build workflow
- [x] GitHub Actions CI passed for commit 091962593d8309dea9b244af67cc93186a6ec451

## Partially implemented

- [x] Member profile editing — name, phone, goals, preferred activities, experience level, availability and equipment preferences (requires migration/RLS already applied)\n- [x] Member class schedule and secure booking request UI (requires the class-booking migration and owner policy configuration)\n- [ ] Member application area — workouts and membership actions are not implemented
- [ ] Staff application area — placeholder workspace only; no operational workflows
- [x] Owner workspace shell with location list and first-location setup flow (requires the new owner-location migration)
- [ ] Management reporting, staff role-management UI and gym policy settings
- [ ] Public website — homepage sections only; dedicated classes, coaches, pricing, schedule, shop, about, reviews, contact, privacy and terms pages are not implemented

## Not yet implemented

- [ ] Production Supabase environment variables and live auth verification on Vercel
- [x] Initial global owner account provisioned manually in the development project
- [ ] Reviewed owner transfer and recovery workflow
- [ ] Owner-managed role assignment interface and full permission matrix\n- [x] Owner class library and session scheduler UI (booking policy must be enabled separately)
- [x] Editable member fitness profile and preferences\n- [ ] Guided member onboarding flow
- [ ] Membership plans, subscription lifecycle, payment provider and payment webhooks
- [x] Booking capacity enforcement and optional waitlist transaction RPC (migration created; apply and verify in Supabase)\n- [x] Owner class booking policy controls (enable/disable, approval, waitlist, cancellation cutoff)\n- [x] Member booking history and policy-aware cancellation workflow (requires cancellation migration)\n- [ ] Booking rescheduling and automatic waitlist promotion
- [ ] Check-in workflows and offline/manual fallback
- [ ] Trainer availability, assigned-member access, workouts, routines and trainer questions
- [ ] Marketplace, inventory, reservations, orders and fulfillment
- [ ] Guest visits, referrals and rewards
- [ ] Feedback, announcements, notifications and consent management
- [ ] Staff tasks, handovers and maintenance workflows
- [ ] Management reporting and analytics
- [ ] Automated unit, integration, RLS and end-to-end tests
- [ ] Production privacy, security, accessibility and performance review

- [ ] Owner location bootstrap migration `202612010001_owner_location_bootstrap.sql` must be applied to Supabase before using the create-location form.

## Important

The health endpoint checks only that the Next.js API process can respond. It does not prove that Supabase, payment, email or SMS services are configured. The database migrations have been applied to the development Supabase project, but the production Vercel environment and live authentication flow still need verification. Do not load real member data until the role matrix, RLS policies and security review are complete.


## Class scheduling rollout note

- Apply `supabase/migrations/202612120001_safe_class_booking.sql` in the Supabase SQL Editor before using online bookings.
- The migration removes direct member insert/update access to booking and waitlist rows and adds the `book_class_session` RPC. It also adds owner/management policies for class and session management.
- Online booking remains unavailable until the gym enables the `class_booking` row in `policy_settings` for the relevant location. The `configuration` JSON supports `waitlist_enabled` and `require_approval` booleans.
- The owner scheduler currently asks for UTC session times. Location-timezone input conversion, coach assignment, booking policy UI, cancellation/rescheduling and waitlist promotion remain unfinished.

- Apply `supabase/migrations/202612120002_class_booking_cancellation.sql` after the safe booking migration to enable policy-aware member cancellations.


## Booking operations update — 2026-12-12

- [x] Cancellation now promotes the earliest waiting member into the released place when the location's class-booking policy has waitlist enabled. Promotion follows the configured approval requirement.
- [x] Staff booking workspace for owner, management and reception roles; requested bookings can be confirmed or rejected through a role-checked database function.
- [ ] Apply `202612120003_waitlist_and_staff_booking_controls.sql` after migrations `202612120001` and `202612120002`.
- [ ] Verify waitlist promotion and staff decisions against the development Supabase database with concurrent booking tests.
- [ ] Trainer-specific booking access is not enabled yet; it requires session-assignment-aware authorization before trainers can view member booking records.


## Trainer and staff operations update — 2026-12-13

- [x] Owner/management can assign a scheduled class session to a trainer assigned to that location (or a global trainer).
- [x] Trainer options are returned by a permission-checked database function; member profile data is not made broadly readable.
- [x] Staff task board with New, In progress, Awaiting someone and Completed states.
- [x] Owner/management can create tasks; reception and staff roles can update task status through server actions and existing location-scoped RLS.
- [ ] Apply `202612130001_trainer_session_assignment.sql` before using trainer assignment.
- [ ] Trainer self-service schedule and assigned-member views remain unimplemented; trainer booking access remains deliberately disabled.
- [ ] Staff task assignment, due-date editing, notifications and audit history remain unimplemented.


## Trainer schedule update — 2026-12-13

- [x] Trainer workspace now includes a personal upcoming-session schedule filtered to sessions assigned to the signed-in trainer.
- [x] Schedule view shows class, location, date, time and status only; it does not display member booking or profile details.
- [ ] Apply `202612130002_trainer_assigned_schedule.sql` after `202612130001_trainer_session_assignment.sql`.
- [ ] Verify trainer and non-trainer access with separate test accounts against Supabase RLS.


## Check-in and attendance update — 2026-12-13

- [x] Owner settings page controls whether front-desk check-in is enabled per location and which supported methods are allowed.
- [x] Staff workspace records a member arrival using account email lookup or a manual staff-confirmed method.
- [x] Database RPC checks staff role, location, member role and owner-enabled method before recording attendance; action is written to the audit log.
- [x] Staff attendance view is location-scoped by RLS.
- [ ] Apply `202612130003_owner_configured_checkin.sql` after the trainer schedule migration.
- [ ] Verify member lookup, role boundaries, disabled policies and attendance visibility against Supabase.
- [ ] QR and member-entered codes are intentionally not offered until a secure token/code verification flow is implemented.


## Member attendance history — 2026-12-13

- [x] Members can view their own recorded attendance history, newest first, with location-local timestamps.
- [x] Member attendance page is linked from the member dashboard.
- [ ] Confirm attendance history query and location timezone rendering against the live Supabase schema.


## Membership plan catalogue — 2026-12-13

- [x] Owner/management can create location-specific membership plans with price, currency, description and billing interval.
- [x] Plans can be activated or deactivated without deleting historical catalogue records.
- [x] Members can review their own membership records and published plans at assigned gym locations.
- [ ] Apply `202612130006_membership_plan_management.sql` after trainer questions migration.
- [ ] Membership enrolment, subscription lifecycle, payment checkout and payment webhooks remain unimplemented; catalogue prices do not trigger charges.


## Member-to-trainer support — 2026-12-13

- [x] Members can send location-scoped questions to their gym team and review conversation history.
- [x] Trainers, management and owners have a location-scoped inbox to update status and post responses.
- [x] Support messaging is asynchronous and explicitly not presented as live chat or emergency support.
- [ ] Apply `202612130005_trainer_questions.sql` after the workout library migration.
- [ ] Add optional notifications when a trainer response is available; no SMS or email is sent by this workflow yet.


## Workout library and away-friendly plans — 2026-12-13

- [x] Added workout plans, exercise rows and member assignments to the schema.
- [x] Members can browse published plans and view active assigned workouts, exercises, equipment and safety notes.
- [x] Coaches, management and owners have a staff workspace to create plans with difficulty, duration, exercise instructions, away-friendly flag, equipment and mandatory safety notes.
- [x] Publishing records the authenticated coach as reviewer; database RLS requires review attribution for published plans.
- [x] Assignment RLS is scoped to published plans and members with an explicit assignment to the same location.
- [x] Member library queries are scoped to gym locations explicitly assigned to the signed-in member.
- [ ] Apply `202612130004_workout_library.sql` after check-in migration.
- [ ] Verify coach review and member assignment RLS against Supabase before using real member data.
- [ ] Workout completion tracking, progress analytics and automated personalized recommendations remain future work.


## Membership enquiry workflow — 2026-12-13

- [x] Members can submit an enrolment enquiry against an active plan at a location they are assigned to.
- [x] Members can review the status of their submitted enquiries.
- [x] Owner, management, reception and staff roles have a location-scoped enquiry inbox and can update follow-up status and internal notes.
- [x] Enquiries are separate from memberships and payments: staff status updates do not activate a membership, create a payment or charge a member.
- [ ] Apply `202612130007_membership_enquiry_requests.sql` after the membership plan migration.
- [ ] Verify request creation and staff access boundaries against separate member/staff accounts in Supabase.
- [ ] Add member notification and a payment-provider-backed enrolment/activation process only after Stripe checkout and webhook verification are implemented.


## Public website expansion — 2026-12-13

- [x] Added public classes page backed by active class catalogue records.
- [x] Added public schedule page backed by upcoming scheduled sessions.
- [x] Added public membership pricing page backed by active membership plans; prices are informational only.
- [x] Added public coach directory using coach profiles marked public.
- [x] Added public about and contact pages.
- [x] Added draft privacy and terms pages with explicit owner/legal review warnings; these are not final legal documents.
- [x] Connected homepage navigation and footer to the public pages.
- [ ] Verify public coach/profile and schedule queries against live RLS and seeded data.
- [ ] Add owner-managed gym contact details, location timezone settings, testimonials/reviews and configurable public-page content.
- [ ] Replace legal drafts with jurisdiction-specific, attorney-reviewed documents before production.


## Owner-managed public gym profile — 2026-12-13

- [x] Added a location-specific public profile editor for owners using the existing gym settings store.
- [x] Owners can configure public business name, tagline, description, contact email, phone, address and HTTPS website URL.
- [x] Added a narrowly scoped public read policy for the `public_profile` setting key; unrelated private gym settings remain protected by existing policies.
- [x] Public contact page displays only the fields intentionally published in each location profile.\n- [x] Homepage hero copy and brand name can use the first published public gym profile; static KINETIC copy remains the fallback.
- [ ] Apply `202612130008_public_gym_profiles.sql` after the membership enquiry migration.
- [ ] Verify anonymous public profile reads and owner-only writes against Supabase RLS.
- [ ] Add configurable testimonials, class marketing copy, location timezone-aware schedule rendering and page section visibility controls.


## Owner-managed public testimonials — 2026-12-13

- [x] Added a location-scoped testimonial table with publication state and display ordering.
- [x] Owner-only controls to add, publish/unpublish, reorder and delete testimonials.
- [x] Homepage displays only published testimonials; no fabricated reviews or ratings are seeded.
- [ ] Apply `202612130009_public_testimonials.sql` after `202612130008_public_gym_profiles.sql`.
- [ ] Confirm each testimonial is genuine and that the gym has permission to publish the quote and display name.
- [ ] Verify public read and owner-write RLS against Supabase after consolidated migration application.


## Public class content controls — 2026-12-13

- [x] Owners and management can edit class names, public descriptions and default capacity.
- [x] Class visibility can be toggled; inactive classes are removed from public class and schedule listings by existing active-class RLS/query filters.
- [x] Changes revalidate management, public classes and schedule pages.
- [ ] Verify active-class filtering and update RLS against live Supabase after consolidated migration rollout.


## Public profile publication and privacy gate — 2026-12-13

- [x] Added an explicit owner-controlled publish checkbox to each location's public profile.
- [x] Tightened the anonymous/authenticated read policy so only profiles with `setting_value.published = true` are visible.
- [x] Public homepage and Contact page use only explicitly published profiles.
- [x] Saving publication changes revalidates public routes.
- [ ] Existing profiles remain private until an owner explicitly publishes them after reviewing the details.
- [ ] Apply the updated `202612130008_public_gym_profiles.sql` migration and verify anonymous RLS behavior.


## Membership enquiry update security — 2026-12-13

- [x] Removed broad direct staff UPDATE access on membership requests.
- [x] Added a security-definer RPC that authorizes staff at the request location and changes only status, internal note and review metadata.
- [x] Updated the staff action to use the scoped RPC.
- [ ] Apply `202612130010_secure_membership_request_updates.sql` during the consolidated migration rollout and verify role boundaries with member, reception, trainer and owner test accounts.


## Membership enquiry private notes — 2026-12-13

- [x] Moved internal staff notes out of the member-readable membership request row into a separate staff-only table.
- [x] Added a migration that preserves existing notes before dropping the member-visible column.
- [x] Updated the staff workspace to read notes through the staff-scoped relationship.
- [ ] Apply `202612130011_private_membership_request_notes.sql` after migration 010 and verify members cannot read internal notes through direct API queries.


## Testimonial publication permission — 2026-12-13

- [x] Added a required owner confirmation before publishing a testimonial.
- [x] Store who confirmed publication permission and when.
- [x] Database constraint prevents published testimonials without recorded confirmation.
- [ ] Apply `202612130012_testimonial_permission_confirmation.sql` after migration 011.


## Staff task assignment and due dates — 2026-12-13

- [x] Added a location-scoped staff directory RPC for owner/management.
- [x] Added a secure assignment RPC that validates the assignee belongs to the task's gym location.
- [x] Management can assign or unassign tasks and set a due date from the staff board.
- [x] Task cards show saved due dates.
- [ ] Apply `202612130013_staff_task_assignment.sql` during the consolidated migration rollout and verify cross-location assignment is rejected.


## Operational management reports — 2026-12-13

- [x] Added owner/management-only operational report page.
- [x] Reports member role assignments, check-ins in the last 30 days, upcoming sessions, pending bookings, new membership enquiries, open tasks and recently completed tasks.
- [x] Queries rely on Supabase RLS and do not expose revenue or payment data.
- [ ] Validate counts against seeded/live data after pending migrations are applied.
- [ ] Add location filters, date-range selection, export and financial reporting after payment processing and reconciliation are implemented.


## Owner team and location role management — 2026-12-13

- [x] Added owner-only location team page to assign member, trainer, reception, staff and management roles to existing registered accounts by email.
- [x] Added owner-only location roster lookup and role removal.
- [x] Owner role cannot be granted or removed from this interface; owner transfer remains a separately reviewed process.
- [x] Role assignment and removal are written to the audit log by database functions.
- [ ] Apply `202612130014_owner_team_management.sql` after migration 013.
- [ ] Test role boundaries with multiple gym locations and verify a user cannot be assigned into another location by manipulating form fields.


## Membership price precision — 2026-12-13

- [x] Membership plan creation accepts decimal major-unit prices (for example, 49.99) and converts them to minor units before storage.
- [x] The plan form now allows cents and clearly labels the amount as a catalogue price, not a payment.
- [ ] Confirm currency minor-unit rules when payment processing is integrated; this current catalogue implementation assumes two decimal places.


## Member notification preferences — 2026-12-13

- [x] Member-controlled email and SMS channel preferences.
- [x] SMS is off by default and cannot be enabled without a phone number on the member profile.
- [x] SMS opt-in and withdrawal are recorded as separate consent evidence rows with source and policy version.
- [x] If SMS consent evidence cannot be recorded, the SMS preference is reverted to its prior consent state.
- [x] Member dashboard links to notification settings.
- [ ] No email or SMS messages are sent yet. Provider integration, verified sender/domain, message templates, delivery logs, opt-out webhook/STOP handling, and jurisdiction-specific legal review remain required.
- [ ] Apply migration `202612130015_member_notification_preferences.sql` only during the consolidated database migration review.


---

## Current implementation snapshot — 2026-12-13 (supersedes earlier unchecked summaries above)

This dated snapshot is the current working record. Earlier sections contain historical rollout notes and may describe features as unfinished that are now present in code. A checked item below means code has been committed; it does **not** mean its new migration has been applied to Supabase or that the workflow has been verified against live database data.

### Member experience
- [x] Member profile editor for name, phone, goals, preferred activities, experience, available days/time and equipment.
- [x] Guided first-time member onboarding page at `/app/onboarding`.
- [x] Members with a member role and no saved preference record are routed to onboarding from the member dashboard.
- [x] Existing members with saved preferences continue to the dashboard; staff and owner role routing takes precedence.
- [x] Notification preference page at `/app/preferences/notifications`, linked from the member dashboard.
- [x] Email/SMS channel preferences; SMS off by default, phone required, opt-in/withdrawal consent evidence recorded; preference reverts if consent evidence cannot be written.
- [ ] Registration still relies on Supabase Auth confirmation and existing member-role bootstrap; test new signup, confirmation, first login and role assignment end-to-end.
- [ ] Onboarding completion is inferred from the member_preferences row; there is no separate progress/skip/completion state yet.

### Owner, management and staff
- [x] Owner/management operational reports for member role assignments, attendance, upcoming sessions, pending bookings, membership enquiries and staff tasks.
- [x] Owner team workspace to find registered users by email, assign supported location roles and remove non-owner location roles.
- [x] Staff task assignment and due dates, validated against location staff roles.
- [x] Owner membership plan catalogue supports decimal prices (for example 49.99) and stores amounts in minor units.
- [x] Membership enquiry workflow with staff-only internal notes.
- [x] Owner-managed public gym profile and permission-confirmed testimonials.
- [ ] Reports need stronger location-level filtering, export and reconciliation against agreed owner KPIs.

### Communication boundary
- [x] Member preferences and SMS consent evidence are stored.
- [ ] No email/SMS delivery provider is integrated. Do not describe notifications as operational until sender/domain verification, templates, provider webhooks, delivery logs, retries, STOP/HELP processing and consent/legal checks are complete.
- [ ] Ask Trainer and membership enquiries do not yet trigger notifications.

### Database rollout status
- New feature migrations are tracked in `supabase/migrations`; they have not been applied individually because the plan is to consolidate and review them as a sequence.
- Latest notification preference migration: `202612130015_member_notification_preferences.sql`.
- Preserve dependency order when consolidating: class booking 001 → cancellation 002 → waitlist/staff controls 003; trainer assignment 001 → trainer schedule 002; membership enquiry 007 → secure updates 010 → private notes 011; testimonials 009 → publication permission 012; staff task assignment 013; owner team management 014; notification preferences 015. Also review the location bootstrap migration and confirm which earlier migrations are already present in the target database before applying anything.
- [ ] Produce one reviewed migration runbook and verify clean application on a disposable Supabase project before development/production rollout.

### Latest CI evidence
- [x] Membership decimal-price changes passed GitHub Actions CI (latest relevant run 49154225112).
- [x] Member notification preference, consent handling, dashboard link and documentation changes passed GitHub Actions CI (latest relevant run 49154818871).
- [ ] Guided onboarding changes are newly committed and their CI run must complete successfully before being marked passed.

### Launch blockers still open
- Stripe checkout/subscriptions, webhook signature verification, refunds and payment lifecycle.
- Email/SMS delivery and member notification dispatch.
- Waitlist offer acceptance and notifications.
- Public Pro Shop, free-trial/contact lead capture, full reviews/testimonials presentation, filters and SEO.
- Guided onboarding end-to-end tests, accessibility audit, responsive QA and full member/staff/owner E2E coverage.
- Security/RLS review across all migrations and multi-location roles; test with separate accounts.
- Legal review of US membership/auto-renewal/cancellation, privacy, waiver/e-sign and SMS consent wording.
- Production monitoring, backup/restore rehearsal, support runbook and launch checklist.


### Onboarding validation follow-up — 2026-12-13
- [x] Onboarding validates full name, experience-level values and phone-number characters on the server, not only in browser controls.
- [x] Input lists are trimmed, bounded per item and capped to prevent oversized preference payloads.
- [x] Validation and save failures return to the onboarding form with visible feedback; successful saves continue to the member dashboard.
- [ ] Gym/location selection is intentionally not enabled yet. New accounts receive a global baseline member role; the product owner must decide whether a member chooses a location, receives an invitation, or becomes associated through an approved membership/enrolment flow. Do not allow arbitrary self-assignment to a gym before that access rule is agreed.
- [ ] Test first signup, email confirmation, role bootstrap, onboarding save, invalid submission and returning-member routing with separate Supabase accounts after the migration set is applied.


### Public schedule discovery — 2026-12-13
- [x] Public schedule now filters upcoming active sessions by active gym location and active class type.
- [x] Filter values are checked against active records before being applied to the query.
- [x] Schedule times continue to display in the visitor's browser timezone with timezone abbreviation.
- [ ] Public schedule still needs date-range filters, pagination beyond the current 60-session window, mobile QA and end-to-end tests.


### Member booking visibility — 2026-12-13
- [x] Class discovery now reads the signed-in member's own waiting waitlist entries and shows their waitlist status and queue position on the matching session card.
- [x] Existing active booking status takes precedence over a waitlist row, so members see their actual booking state after a waitlist promotion creates a booking.
- [ ] Waitlist offer acceptance and member notifications remain unimplemented; an offered place must not be described as accepted until that workflow exists.
- [ ] Verify waitlist visibility, position updates and promoted booking status against the consolidated migrations and separate member accounts.


### Member booking history — 2026-12-13
- [x] Member bookings are separated into upcoming active reservations and past/cancelled records.
- [x] Upcoming booking cards show human-readable approval/confirmation status, session date and start/end times, and retain the cancellation action only for future requested or confirmed bookings.
- [x] Past records show completed attendance, cancellations and no-show states without presenting them as active reservations.
- [ ] Verify status transitions and historical rendering against the consolidated booking migrations and real session data; booking history remains unverified against the live Supabase database.


### Waitlist promotion clarity — 2026-12-13
- [x] Member class cards now distinguish a member who is still waiting from one whose waitlist entry was promoted into a booking.
- [x] Promoted members see whether the resulting booking is confirmed or awaiting gym approval; the UI explains that the promotion already created a booking and does not imply a separate acceptance step.
- [x] Booking history also labels promoted reservations, and past confirmed sessions are not incorrectly labelled as attended or missed when no attendance record exists.
- [ ] The current database promotion RPC creates a booking immediately and marks the waitlist row `offered`; this is a promotion marker, not an acceptance workflow. A true time-limited offer/accept/decline process would require a separate owner-approved expiry policy and migration.
- [ ] Verify the joined waitlist/booking states with the consolidated migration set against separate member accounts.


### Member schedule timezone clarity — 2026-12-13
- [x] Member class discovery formats session dates and times using the gym location's configured timezone and displays the timezone abbreviation.
- [x] Member booking history uses the same location timezone for session dates and start/end times.
- [x] Invalid or missing timezone values fall back to UTC rather than silently using the hosting server timezone.
- [ ] Verify timezone display with locations in multiple zones and daylight-saving transitions using seeded sessions.


### Member dashboard at-a-glance — 2026-12-13
- [x] Member home now shows the next upcoming requested/confirmed class booking with gym-local date/time and approval state.
- [x] Dashboard shows the first active membership record, active assigned workout count and total recorded check-ins.
- [x] Summary cards link directly to the relevant member workflows; empty states link members to the next useful action.
- [ ] Validate nested booking and membership relation shapes, counts and RLS behavior against the consolidated migrations and separate member accounts; dashboard summary queries are not yet verified against live Supabase data.


### Member dashboard and workout experience — 2026-12-13
- [x] Member dashboard summary cards surface the next requested/confirmed class, active membership, active assigned workouts and recorded check-ins.
- [x] Dashboard nested location relations are normalized before reading gym timezone and location name; the previous dashboard CI type errors were corrected.
- [x] Assigned workout cards now show assignment date, coach note, equipment guidance, exercise order and per-exercise prescriptions/instructions.
- [x] Published library cards show exercise count, equipment guidance and safety notes to support member choice.
- [ ] Verify nested Supabase relation shapes, assignment visibility and workout exercise ordering against the consolidated migrations and separate member accounts; these workflows remain unverified against live database data.
- [ ] Workout completion tracking, progress history and member workout feedback are not implemented; the UI does not claim a session is completed.


### Trainer conversation clarity — 2026-12-13
- [x] Member message history now translates workflow statuses into clear labels and explains what each state means.
- [x] Member replies show the date the gym team responded when a response timestamp exists.
- [x] Staff inbox now shows counts for new, in-progress and answered conversations and clearer received timestamps.
- [x] Server action rejects malformed question IDs and prevents a conversation from being marked answered without a non-empty reply.
- [ ] Verify question creation, staff response permissions and member-only visibility with separate accounts after the trainer-question migration is applied.
- [ ] Response notifications remain unavailable until email/SMS provider delivery and consent-aware dispatch are implemented.


### Member enrolment enquiry clarity — 2026-12-13
- [x] Member membership page now translates enquiry statuses into readable labels and explains what each state means.
- [x] Enquiry cards show the submission date and clarify that a received enquiry is awaiting gym review.
- [ ] Verify member request visibility and staff-only internal notes with separate accounts after the ordered membership enquiry migrations are applied.
- [ ] Enquiry status updates do not activate memberships or trigger charges; payment-backed enrolment remains unimplemented.


### Public lead capture — 2026-12-13

- [x] Public Contact page now offers a location-specific free-trial request or general enquiry form for owner-published gym profiles.
- [x] Server-side validation bounds and checks submitted name, email, phone, request type and message; a honeypot field provides a basic spam deterrent.
- [x] Added a location-scoped public leads table. Anonymous visitors can insert only into active locations whose public profile is explicitly published; visitors cannot read or update submissions.
- [x] Owner, management, reception and staff can review leads only for locations their assigned role permits, and update status through a role-checked database function.
- [x] Added a Public Enquiries card to the staff workspace and a lead inbox with email/phone follow-up links.
- [ ] Apply `202612130016_public_lead_capture.sql` during the consolidated migration rollout; do not apply it separately from the reviewed migration sequence.
- [ ] Verify anonymous submission, published/unpublished profile gating, multi-location staff visibility, status updates and spam controls against Supabase with separate accounts.
- [ ] No email/SMS auto-response or CRM sync is implemented. Staff must follow up manually; delivery integration requires the separate consent-aware messaging work.


### Public reviews page — 2026-12-13

- [x] Added a dedicated public Reviews page at `/reviews` using only testimonials marked for publication.
- [x] Added an active-location filter and location attribution for each published story.
- [x] Empty states explain that no testimonials are published rather than inventing reviews or ratings.
- [x] Added Reviews to the public navigation/footer and linked the homepage testimonial section to the full page.
- [ ] Apply testimonial migrations 009 and 012 in dependency order during the consolidated migration rollout; the Reviews page is code-complete but live database behavior is not yet verified.
- [ ] Test published/unpublished visibility and location filtering with anonymous access after migrations are applied.


### Pro Shop catalogue foundation — 2026-12-13

- [x] Added a location-scoped product catalogue migration with published/draft visibility and currency-aware catalogue prices.
- [x] Added owner/management controls to create, edit and publish product listings for active gym locations.
- [x] Added a public Pro Shop page that displays only published products and identifies their gym location.
- [x] Added Pro Shop links to public navigation/footer and the management control centre.
- [x] Product publication and management are guarded by location-scoped RLS policies; anonymous visitors can read published listings only.
- [ ] Apply migration `202612130017_pro_shop_catalogue.sql` in the consolidated migration rollout and test anonymous visibility, draft isolation and cross-location role boundaries.
- [ ] Product images, inventory/stock, reservations, orders, checkout, payment, pickup/delivery and fulfilment are not implemented. Public listings explicitly direct visitors to contact the gym to confirm availability.


### Public website SEO baseline — 2026-12-13

- [x] Added page-specific titles and descriptions for the public classes, coaches, schedule, membership, Pro Shop, reviews, about and contact pages.
- [x] Added a configurable metadata base URL, Open Graph defaults and Twitter summary metadata.
- [x] Added a public sitemap containing the public marketing routes.
- [x] Added a robots policy that allows public pages and disallows app and API paths.
- [ ] Set `NEXT_PUBLIC_SITE_URL` to the final customer-owned production domain before launch and verify canonical/social preview output on that domain.
- [ ] Confirm final public routes, indexing preferences and any location-specific SEO requirements with the gym owner.


### Pro Shop discovery and enquiry follow-up — 2026-12-13

- [x] Added public filters for active gym location and published product category; filter values are checked against available catalogue data.
- [x] Product cards now route visitors to the matching published gym location's contact form.
- [x] Product enquiries prefill an editable message with the product name; the visitor can review and change the message before submission.
- [x] Changed catalogue price storage to PostgreSQL `bigint` so the database type supports the validated upper price bound.
- [ ] Verify product enquiry submission and location targeting against Supabase after migrations 016 and 017 are applied.
- [ ] No stock availability or product reservation is implied by submitting a contact enquiry.


### Database migration review runbook — 2026-12-13

- [x] Added `docs/SUPABASE_MIGRATION_RUNBOOK.md` with the current ordered migration sequence, known dependency pairs, duplicate-version blocker, preflight, disposable-project rehearsal and production rollout gates.
- [x] Explicitly recorded that the first three core migrations were previously believed applied and the owner-location bootstrap status is uncertain; target history must be reconciled before any apply.
- [x] Documented the security test matrix and product boundaries; code-level CI is not evidence of live Supabase migration/RLS verification.
- [ ] Reconcile the actual target project's migration history and schema with the runbook. No production migration has been applied by this work.


## Pro Shop enquiry classification — 2026-12-13

- [x] Product enquiry links now preselect a dedicated `product_enquiry` request type while retaining the editable product-specific message and location.
- [x] Public lead validation accepts the dedicated product enquiry type; migration `202612130018_product_enquiry_type.sql` adds it to the database constraint.
- [ ] Apply migration 018 after public lead capture migration 016 and verify staff lead inbox classification in Supabase.

### Engagement points security hardening — 2026-12-14
- [x] Removed authenticated member insert access to `member_activity_events`; members can no longer award themselves arbitrary activity types or point values.
- [x] Community-post and challenge-join points are now written by security-definer database triggers, not by client-session server actions.
- [x] Added migration `202612140001_secure_member_activity_points.sql` and removed duplicate app-side point writes.
- [ ] Apply and verify the migration on a disposable Supabase project before development/staging rollout; verify authenticated direct inserts/updates/deletes are denied while trigger-created records succeed.
- [ ] Reconcile the duplicate Supabase migration version: both `202612130022_member_directory_read_access.sql` and `202612130022_stripe_connect_accounts.sql` currently use the same version prefix. Do not apply the migration set until this is resolved against the remote migration history.
- [ ] GitHub Actions must pass on the resulting commit; code-level CI does not validate live RLS or trigger behavior.


### Privileged database function hardening — 2026-12-14
- [x] Audited all application-owned `SECURITY DEFINER` functions in the public schema across the current migration set.
- [x] Added migration `202612140002_harden_security_definer_functions.sql` to pin their search paths to empty and replace broad/default execution with an explicit authenticated RPC allowlist; trigger-only functions are not exposed as RPCs; default privileges for new functions created by the migration owner are also restricted. The role-check helper retains a narrow `anon` grant because existing public-read RLS policies call it, and returns false when `auth.uid()` is null.
- [x] Added pgTAP regression checks for empty search paths, anonymous execution denial, RLS helper access and trigger-only function isolation.
- [ ] Run the migration and pgTAP suite on a disposable Supabase project; no database execution has been performed from this repository-only workflow.
- [ ] Resolve the duplicate `202612130022` migration version against the actual remote migration history before any rollout.


### Nutrition assignment write restrictions — 2026-12-14
- [x] Removed direct member update access to nutrition assignments, preventing members from changing assignment status, coach notes or assignment metadata.
- [x] Removed direct assignment insert access; application assignment creation continues through the location- and role-validated `assign_nutrition_plan_to_member` RPC.
- [x] Removed the stale `assigned_by = auth.uid()` read shortcut so a former coach does not retain access after losing their location role.
- [x] Added migration `202612140003_lock_nutrition_assignment_writes.sql` and pgTAP privilege regression checks.
- [ ] Run migrations 041–047 and pgTAP tests on a disposable Supabase project after reconciling the duplicate migration version.


### Workout-session write security — 2026-12-14
- [x] Removed direct member inserts into `member_workout_sessions`, which also feed the activity-points trigger.
- [x] Added `log_member_workout_session`, which verifies the signed-in member owns an active assignment, validates optional metrics and stamps completion time on the server.
- [x] Updated the member workout action to use the validated RPC without changing the self-reported workout logging flow.
- [x] Added migration `202612140004_secure_workout_session_logging.sql` and pgTAP privilege regression tests.
- [ ] Run migrations 041–047 and their pgTAP tests on a disposable Supabase project after resolving the duplicate migration version. Workout completion remains member-reported, not independently verified by the system.


### Workout assignment write restrictions — 2026-12-14
- [x] Removed direct member updates that could change workout plan, assignment status, coach notes or assignment metadata.
- [x] Removed direct assignment inserts; staff assignment continues through the location- and role-validated `assign_workout_to_member` RPC.
- [x] Removed the former-assigner read shortcut so a trainer who loses location access does not retain assignment visibility.
- [x] Added migration `202612140005_lock_workout_assignment_writes.sql` and pgTAP privilege regression tests.
- [ ] Run migrations 041–047 and pgTAP tests on a disposable Supabase project after reconciling migration history.


### Explicit member location isolation — 2026-12-14
- [x] Changed the role helper so a global placeholder `member` role does not confer membership at every location; global owner/staff roles remain supported.
- [x] Scoped published workout plans, nutrition plans, tutorials, challenges, tutorial progress/favorites and trainer questions to explicit member-location assignments.
- [x] Updated check-in, workout assignment, nutrition assignment and challenge notifications to require an explicit member assignment at the relevant gym.
- [x] Added pgTAP regression checks for the member-location policies and RPCs.
- [ ] Confirm the owner-approved member-to-gym association workflow before rollout; the current app already requires an explicit location assignment for community access.
- [ ] Run migrations 041–047 and pgTAP tests on a disposable Supabase project after resolving the duplicate migration version.


### Community post location integrity — 2026-12-14
- [x] Removed the author update policy because it allowed a member to change a post's location after creation.
- [x] Revoked direct post UPDATE privileges; the current app has no post-edit workflow and retains post reads/deletion.
- [x] Added migration `202612140008_lock_community_post_location.sql` and pgTAP privilege regression checks.
- [ ] Run migrations 041–047 and all pgTAP tests on a disposable Supabase project after resolving the duplicate migration version.
