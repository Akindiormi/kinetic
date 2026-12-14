# Supabase migration reconciliation — required before deployment

## Known collision

Two different files share migration version `202612130022`:

- `202612130022_member_directory_read_access.sql`
- `202612130022_stripe_connect_accounts.sql`

The CI validator currently quarantines this exact collision. It does not prove which SQL was applied to any Supabase project.

## Do not guess

Do not rename either file, run `supabase db push`, mark a version applied/reverted, or edit `supabase_migrations.schema_migrations` until the target project's actual state is inspected and backed up.

## Required evidence

For each target project:

1. Confirm project ref and environment (development, staging or production).
2. Take and verify a database backup.
3. Run `supabase migration list --linked` and retain the complete local/remote output.
4. Inspect the remote catalog for both migration effects:
   - `public.profiles_location_staff_read_members` policy on `public.profiles`.
   - `public.stripe_connected_accounts` table and its owner-read policy.
   - `provider_account_id` columns on `public.payments` and `public.payment_webhook_events`.
5. Compare the migration ledger version `202612130022` with the actual catalog state. The ledger alone does not identify which of the two SQL files was executed.
6. Prepare a project-specific forward-only reconciliation plan. Preserve any already-applied behavior and assign a new, unique migration version to unapplied behavior only after the evidence is reviewed.
7. Run the reconciled chain against a disposable database, then staging. Only then consider production.

## pgTAP verification

After migration history is consistent, start a disposable/local Supabase stack, reset it from the reconciled migration chain, and run `supabase test db`. Retain the complete test output and resolve failures before staging. Do not interpret Next.js CI lint/typecheck/build success as SQL test success.

## Current limitation

The repository connection can inspect GitHub, but no linked Supabase database session is available in this workflow. Therefore no remote migration ledger, backup, SQL execution or pgTAP result is claimed here.
