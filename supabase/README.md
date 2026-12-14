# Supabase setup

1. Create a Supabase project for KINETIC.
2. Install the Supabase CLI locally.
3. Run `supabase link --project-ref YOUR_PROJECT_REF`.
4. Review the SQL migration before applying it.
5. Run `supabase db push`.
6. Configure local environment variables using `.env.example`.

Do not commit service-role keys. Keep privileged database actions in server-only code. Review all RLS policies with the owner-approved role and workflow matrix before using real member data.

## Migration-history safety

There is a known unresolved duplicate migration version in this repository:

- `202612130022_member_directory_read_access.sql`
- `202612130022_stripe_connect_accounts.sql`

The CI migration-version check quarantines this exact historical collision and rejects additional duplicate versions. It does **not** resolve the collision or establish which migration, if either, has already been applied remotely.

**Do not run `supabase db push`, rename either migration, or manually edit `supabase_migrations.schema_migrations` until the linked project's migration history has been inspected and reconciled.** First capture the output of `supabase migration list --linked`, compare it with the repository migration files, and agree on a forward-only reconciliation plan. Preserve a database backup before any corrective operation.

The membership enquiry pgTAP regression suite is at `supabase/tests/202612140009_membership_enquiry_security.test.sql`. It is committed but must be run against a disposable/local Supabase database after the migration history is made consistent; CI's lint, typecheck, and build do not execute SQL tests.
