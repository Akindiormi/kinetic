# Supabase setup

1. Create a Supabase project for KINETIC.
2. Install the Supabase CLI locally.
3. Run `supabase link --project-ref YOUR_PROJECT_REF`.
4. Review the SQL migration before applying it.
5. Only after migration history is reconciled and a backup is available, review the pending migrations and apply them using the agreed deployment procedure.
6. Configure local environment variables using `.env.example`.

Do not commit service-role keys. Keep privileged database actions in server-only code. Review all RLS policies with the owner-approved role and workflow matrix before using real member data.

## Migration-history safety

The historical duplicate version `202612130022` has been resolved in the active repository migration chain. The original Stripe SQL is preserved under `supabase/archive/`; the canonical `202612130022` migration remains the member-directory policy, and `202612140014_reconcile_stripe_connect_accounts.sql` idempotently ensures both feature sets exist.

The migration-version validator now rejects every duplicate version. The forward-only reconciliation migration is designed to converge whether a remote project's recorded `202612130022` originally represented the member-directory SQL or the Stripe SQL.

**Do not run `supabase db push` against a linked project until its migration list and schema have been inspected and backed up.** Follow `supabase/MIGRATION_RECONCILIATION.md` and confirm there are no unexpected remote versions or schema drift before applying the new migration.

The membership enquiry pgTAP regression suite is at `supabase/tests/202612140009_membership_enquiry_security.test.sql`. It is committed but must be run against a disposable/local Supabase database after the migration history is made consistent; CI's lint, typecheck, and build do not execute SQL tests.


## Waitlist refresh worker

The global `public.refresh_waitlist_offers()` RPC is restricted to the Supabase `service_role`. It must never be called from a member page or with a user session because it processes waitlists across all gym locations.

The application exposes a server-only worker endpoint at `/api/cron/refresh-waitlist`. Configure the deployment scheduler to call it periodically with an `Authorization: Bearer <CRON_SECRET>` header. Set `CRON_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in the server environment. Never expose the service-role key to browser code. The worker should be smoke-tested in staging before enabling its schedule.

The waitlist RPC regression suite is `supabase/tests/202612140013_waitlist_rpc_security.test.sql`. It verifies empty search paths, function privileges, malformed expiry handling, and lock order. It still requires execution with the Supabase pgTAP test runner.

See `supabase/MIGRATION_RECONCILIATION.md` for the safe duplicate-version investigation, `supabase/MEMBERSHIP_LIFECYCLE.md` for the membership automation decisions that require owner approval, and `supabase/STAGING_VERIFICATION.md` for the end-to-end release checklist.
