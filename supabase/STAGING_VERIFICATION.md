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


## Reproducible local database gate

The repository CI workflow now uses Supabase CLI 3.4.0 and runs these commands on an isolated GitHub Actions runner:

1. `supabase config validate`
2. `supabase start`
3. `supabase db reset` — rebuilds the local database from the complete migration chain.
4. `supabase test db` — runs the repository pgTAP tests.
5. `supabase db lint --level error`

The database job has no Supabase access token, database password, project link, or production secrets. It must remain local-only. A successful config-validation step is not evidence that migrations or tests passed; retain the complete job result for each commit.

For a developer workstation, use the same commands from the repository root after installing Docker and Supabase CLI 3.4.0 or later. Do not run `supabase link`, `supabase db push`, `supabase migration repair`, or any `--linked` command as part of this local gate.

## Staging and backup/restore sequence

1. Keep the confirmed production project read-only. Record its project ref independently and do not use it as the staging target.
2. Confirm a separate staging project exists and record its project ref. If one does not exist, obtain owner approval before creating one because hosted projects may incur cost.
3. Take a production backup using the supported Supabase backup/export mechanism. Record the backup identifier, timestamp, scope, and retention. Do not put credentials or backup contents in this repository.
4. Verify restoration using a separate disposable restore target, never by overwriting production. If a production-data copy is used, sanitize or restrict it before any application testing; use synthetic accounts and no live payment credentials.
5. Establish a restore checklist: schema objects, extensions, roles/permissions, RLS policies, storage metadata/objects where applicable, and representative row counts. Record any exclusions and confirm the restored target can be queried.
6. On a clean staging project, verify its project ref and environment in the dashboard and CLI before linking. Compare `supabase migration list --linked` with the repository. Do not repair a non-empty staging ledger by guesswork.
7. Only after the full local reset, pgTAP suite and database lint pass, deploy the reviewed migration chain to the clean staging project. Re-check the resulting schema and migration list.
8. Run the functional checks above against staging with synthetic accounts across owner, management, staff, trainer and member roles. Record evidence and fix/retest failures.
9. Production planning is a separate change window: require verified backup/restore evidence, a project-specific catalog and migration-ledger reconciliation, a reviewed migration plan, rollback/forward-fix strategy, and explicit owner approval. Do not execute production changes as part of this checklist.

## Current gate status

- [x] Supabase CLI configuration file exists and passes `supabase config validate` in CI.
- [x] CI has a dedicated local-only database job for stack startup, full migration reset, pgTAP, and SQL lint.
- [ ] Full local migration reset passes.
- [ ] All pgTAP tests pass.
- [ ] Local database lint passes with error level.
- [ ] Separate staging project and project ref are confirmed.
- [ ] Backup and restore are verified in a disposable target.
- [ ] Staging migration and functional verification are complete.
- [ ] Production plan receives explicit owner approval.
