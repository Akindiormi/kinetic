# KINETIC staging verification checklist

This checklist is for a disposable or staging project only. Do not use real member data or live payment credentials during the first pass.

## Entry criteria

- [ ] A staging Supabase project and backup/restore procedure are confirmed.
- [ ] The duplicate migration version `202612130022` has been reconciled for this project.
- [ ] The reconciled migration chain applies cleanly from an empty database.
- [ ] `supabase test db` passes, including all waitlist, booking and membership pgTAP suites.
- [ ] Server environment contains the staging Supabase URL, anon key, service-role key and a random `CRON_SECRET` of at least 32 characters.
- [ ] No service-role key or cron secret is exposed to browser bundles, client responses or logs.
- [ ] The deployment is explicitly identified as staging.

## Authentication and tenant isolation

- [ ] Unauthenticated requests to `/app/*` redirect to login.
- [ ] A member assigned to Gym A cannot read Gym B's member-only plans, workouts, nutrition, attendance, questions or challenges.
- [ ] Gym A staff cannot view or mutate Gym B bookings, membership enquiries, staff or member records.
- [ ] A user with no location assignment cannot act as a member of a gym.
- [ ] Owner, management, reception, trainer and member permissions match the approved role matrix.

## Class booking and waitlist

- [ ] Owner enables booking policy for one staging location; booking remains unavailable at another location with policy disabled.
- [ ] Booking respects session schedule, class activity and capacity.
- [ ] A full session rejects a booking when waitlist is disabled.
- [ ] A full session adds the member to the waitlist when waitlist is enabled.
- [ ] Only one unexpired offer exists per session.
- [ ] Offer notification is created for the offered member only.
- [ ] The member can accept a valid offer; booking becomes `requested` when approval is required, otherwise `confirmed`.
- [ ] The member can decline a valid offer; the next eligible member receives the opportunity.
- [ ] Expired offers become `expired`; the next eligible member can be offered the place.
- [ ] An offer with a missing expiry is treated as expired and does not block the queue.
- [ ] Cancellation and staff rejection release a place and offer it to the next eligible member.
- [ ] Concurrent booking, cancellation, acceptance and refresh attempts do not exceed capacity or create duplicate active offers.
- [ ] A member cannot call the global refresh RPC.
- [ ] The cron endpoint returns 401 without the correct secret and does not leak the service-role key.
- [ ] A correctly authenticated cron request refreshes offers once; repeated calls do not create duplicate live offers.

## Membership catalogue and enrolment enquiries

- [ ] Owner/management can create and deactivate a plan only at locations they manage.
- [ ] Members can see active plans only for locations to which they are assigned.
- [ ] A member can submit an enquiry for an active plan at their own location.
- [ ] A member cannot submit an enquiry for another user's account or another gym's plan.
- [ ] Staff can review enquiries only at their location.
- [ ] Internal staff notes are not visible to members.
- [ ] Enquiry status updates do not create or activate a membership.
- [ ] No payment is charged and no renewal is scheduled; the lifecycle is deliberately not automated pending owner approval.

## Existing gym workflows

- [ ] Owner can create and manage classes, sessions and booking policies.
- [ ] Management can assign trainers and manage the member catalogue only within assigned locations.
- [ ] Trainers see only assigned sessions/members and can use the approved workout/nutrition workflows.
- [ ] Reception can check in only members assigned to that location and only through enabled methods.
- [ ] Member profile/contact updates, notifications, activity logging and community workflows remain location-scoped.
- [ ] Audit records are written for privileged actions where implemented.

## Release evidence

Record:
- Git commit SHA and deployment URL.
- Supabase project ref and migration-list output (never credentials).
- Backup identifier and restore check.
- Full pgTAP output.
- CI run URLs.
- Test accounts/roles used (non-production only).
- Failed scenarios, fixes and retest evidence.

Do not promote to production until all blocking checks pass and the owner signs off on the membership lifecycle and payment scope.
