# Supabase migration reconciliation — required before deployment

## Historical collision and repository repair

The repository previously contained two different files with version `202612130022`:

- `202612130022_member_directory_read_access.sql`
- `202612130022_stripe_connect_accounts.sql`

The duplicate Stripe file has been moved out of the active migration directory to `supabase/archive/202612130022_stripe_connect_accounts.original.sql`. The member-directory file remains the canonical `202612130022` migration.

A new forward-only migration, `202612140014_reconcile_stripe_connect_accounts.sql`, idempotently ensures both historical outcomes exist:
- location-scoped member profile read policy;
- per-location Stripe Connect account table, owner-read policy, and provider-account reference columns/indexes.

This is designed to converge whether a remote project's recorded `202612130022` originally represented the member-directory SQL or the Stripe SQL. It does not require rewriting the remote migration ledger.

## Required remote preflight

Do not run `supabase db push` until the target project has been identified and backed up. For each target project:

1. Confirm project ref and environment (development, staging or production).
2. Take and verify a database backup.
3. Run `supabase migration list --linked` and retain the complete local/remote output.
4. Inspect the remote catalog for both migration effects:
   - `public.profiles_location_staff_read_members` policy on `public.profiles`.
   - `public.stripe_connected_accounts` table and its owner-read policy.
   - `provider_account_id` columns on `public.payments` and `public.payment_webhook_events`.
5. Confirm that the remote ledger has no unexpected gaps or versions unknown to the repository.
6. Apply the reconciled chain to a disposable database first, then staging. Review the migration output and schema after application.
7. Only then consider production. Do not manually edit `supabase_migrations.schema_migrations` or use `supabase migration repair` unless a project-specific evidence-backed plan requires it.

## pgTAP verification

After the migration chain is consistent, start a disposable/local Supabase stack, reset it from the reconciled migrations, and run `supabase test db`. Retain the complete output and resolve failures before staging. The migration suite now includes the waitlist RPC security test and migration-collision convergence test.

## Live project verification — 14 December 2026

The connected KINETIC Supabase project is reachable and reports `ACTIVE_HEALTHY`. Read-only inspection found:

- `list_migrations` returned no migration records; the `supabase_migrations` schema/table is absent.
- The database is not empty: it has 18 public tables and 30 public RLS policies.
- RLS is enabled on all 18 public tables.
- The live schema does not currently contain `waitlist_entries.offered_at`, `waitlist_entries.offer_expires_at`, `public.stripe_connected_accounts`, or `public.payment_webhook_events`.
- `public.payments.provider_account_id` is absent.
- The waitlist RPC functions expected by migration `202612140013` are absent.
- Supabase security/performance checks report broad execute grants on three SECURITY DEFINER functions, disabled leaked-password protection, RLS init-plan warnings, multiple permissive policies, and unindexed foreign keys.

This is a live schema/history mismatch, not a clean migration baseline. In particular, do not apply migrations `202612140013` or `202612140014` directly to this database: their required objects are not present in the inspected schema. The owner has confirmed that this connected project is **production**. No backup has been verified.

No remote DDL, migration repair, data change, or pgTAP execution was performed during this inspection. Treat the project as production: keep all database operations read-only until a backup is taken and its restore path is verified. Then establish a baseline by comparing the full local migration chain against the live catalog, and test the reconciled chain on a disposable database and a separate staging project before preparing any production change. Do not infer migration history from existing table names alone.


## Live production re-check — 18 December 2026

Read-only re-check of the confirmed KINETIC production project (tgwxjbjpepstxmvcxycx) found:

- Supabase organization plan is Free; no upgrade was requested or made.
- 18 public tables and 30 public RLS policies are present.
- role_assignments currently contains 3 member assignments and 1 owner assignment; no platform administrator assignment exists.
- The role assignment table has a unique constraint on (user_id, location_id, role).
- There are zero non-internal triggers attached to public tables. The expected on_auth_user_created_kinetic trigger is present on auth.users and invokes public.handle_new_auth_user(). The current function creates a profile and default member assignment; the platform-admin migration updates this function to grant the platform_admin role only to the approved email.
- The migration ledger still returns zero records.
- No backup or restore has been verified. The connected Supabase tools do not provide a backup/export operation.
- No production DDL, DML, migration repair, or role elevation was performed.

The Vercel KINETIC project has a READY production deployment on main at commit 280a8ec. Its latest preview deployment for feat/platform-admin is READY at 3415efd, but preview environment variables currently contain only production-target Supabase configuration. The preview has no Supabase URL/anon key configured, and requests to /, /app, and /app/admin produce runtime errors because Supabase is not configured. Do not copy production credentials into preview; provision a separate staging Supabase project and add only its public URL/anon key to preview, plus server-only staging secrets as required.

The platform-admin PR (#1) remains open and draft. Its latest CI run #544 passed both quality checks and the isolated local Supabase reset/pgTAP/database-lint job. The feature branch has a READY Vercel preview deployment, but it is not production-promoted.

### Updated release gate

1. Keep production read-only.
2. Do not run the full migration chain or migration repair against production: the empty remote ledger and existing live schema are not a clean baseline.
3. Do not elevate the approved admin account until a reviewed migration and role authorization path have been validated against a separate staging database.
4. A free-plan workflow may be used for source review and isolated local CI. A full restorable production backup is still required before any production DDL; a schema-only catalog snapshot or row counts are not a substitute.
5. A separate staging project is required to test the migration against a hosted Supabase environment. Confirm organization/project capacity and any quoted cost before creating it.
6. Keep Vercel preview disconnected from production data. Configure preview only after a separate staging project exists.
7. Do not merge the platform-admin PR or promote the preview to production until staging migration, login/RLS tests, and the production backup/restore gate are complete.


### Approved platform administrator account check — 18 December 2026

A read-only query confirmed exactly one Auth account matches the approved platform administrator email. Its email is confirmed, it currently has only the member role, and it does not yet have the platform_admin role. No role change was made. The existing auth.users trigger is present and invokes public.handle_new_auth_user(); preserve this trigger and review the migration's replacement function plus backfill together before applying anything.


## Correction and current production state — 20 December 2026

This section supersedes the older 18 December platform-administrator status statements above where they conflict.

### Verified production changes made after the earlier read-only inspection

The owner subsequently authorized the production platform-admin setup. The production project is `tgwxjbjpepstxmvcxycx`.

- The approved Auth account `adminkinetic001@gmail.com` exists and is verified.
- Its Auth user ID is `e999be96-f935-4486-8484-3aa6d695de94`.
- A production query confirmed exactly one global `platform_admin` assignment for this user (`location_id IS NULL`) and no remaining ordinary `member` assignment for that user.
- The production role constraint, `public.is_platform_admin()`, `public.has_location_role()`, and `public.handle_new_auth_user()` were updated. Read policies for the initial overview were added on the applicable existing tables where RLS is enabled.
- The production migration ledger is present and contains two entries matching the platform-admin migrations by name: `202612160001_platform_admin_access` and `202612180001_update_platform_admin_email` (recorded with generated ledger versions `20261219090329` and `20261219090335`). The stored SQL statements were inspected and correspond to the two repository migrations in intent.
- The live role constraint, authorization function definitions, Auth trigger function, and overview read policies were queried. Their definitions align with the intended platform-admin implementation. The approved account's global assignment was previously verified.
- This corrects the earlier assumption that the production migration ledger was empty. No migration repair or replay is required based on the current evidence. No backup/restore has been verified.

### Repository and staging state

- The feature branch contains `202612160001_platform_admin_access.sql` and `202612180001_update_platform_admin_email.sql`. The approved email in the current migration is `adminkinetic001@gmail.com`; older PR text referring to `adminkinetic@gmail.com` is stale.
- The separate staging project is `luwwvnnasrtcvbzaujrp`; the branch's migration chain was applied there and the platform-admin function is present. Staging has no Auth users, so an end-to-end admin login has not been verified there.
- GitHub CI for commit `b665b4775a4527c3f3172354bc79364b36c54e0c` completed successfully for quality checks and isolated local Supabase migration/pgTAP/database-lint checks.
- Vercel's feature-branch Preview build is Ready, but that does not prove Production deployment or live admin route functionality. The Vercel deployment API previously returned 403 for deployment inspection/creation.

### Release decision — do not merge yet

The production migration ledger now appears reconciled for the two platform-admin migrations: both expected named entries exist, and the stored SQL and live definitions have been inspected. Do not run the migrations again or use `supabase migration repair`. A restorable backup and authenticated staging test are still release gates.

Before production release:
1. Verify whether a restorable production backup is available; the connected Supabase tools do not expose backup creation or restore verification.
2. Confirm the platform-admin ledger entries and live definitions before release; current read-only evidence shows both named migrations present and matching.
3. Create a staging test account and run authenticated admin/RLS tests; staging currently has no Auth users.
4. Recheck Vercel Production environment variables and deploy only after backup and authenticated staging gates are satisfied.

Until these gates pass, keep the PR open as Draft and keep production database operations read-only.
