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

## Current limitation

The repository connection can inspect GitHub, but no linked Supabase database session is available in this workflow. Therefore no remote migration ledger, backup, SQL execution or pgTAP result is claimed here.
