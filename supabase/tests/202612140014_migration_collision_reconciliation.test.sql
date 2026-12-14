BEGIN;

SELECT plan(5);

SELECT ok(
  to_regclass('public.stripe_connected_accounts') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = 'public.stripe_connected_accounts'::regclass),
  'Stripe Connect account table exists with RLS enabled'
);

SELECT ok(
  EXISTS (
    SELECT 1
      FROM pg_catalog.pg_policy p
      JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
     WHERE c.oid = 'public.stripe_connected_accounts'::regclass
       AND p.polname = 'stripe_connected_accounts_owner_read'
       AND p.polcmd = 'r'
       AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) LIKE '%has_location_role%'
  ),
  'Stripe Connect account reads are restricted by the location owner policy'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'provider_account_id' AND NOT attisdropped)
  AND EXISTS (SELECT 1 FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.payment_webhook_events'::regclass AND attname = 'provider_account_id' AND NOT attisdropped),
  'provider account references exist on payments and webhook events'
);

SELECT ok(
  EXISTS (
    SELECT 1
      FROM pg_catalog.pg_policy p
     WHERE p.polrelid = 'public.profiles'::regclass
       AND p.polname = 'profiles_location_staff_read_members'
       AND p.polcmd = 'r'
  ),
  'location-scoped member profile read policy exists after reconciliation'
);

SELECT ok(
  NOT pg_catalog.has_table_privilege('anon','public.stripe_connected_accounts','INSERT')
  AND NOT pg_catalog.has_table_privilege('authenticated','public.stripe_connected_accounts','INSERT')
  AND NOT pg_catalog.has_table_privilege('anon','public.stripe_connected_accounts','UPDATE')
  AND NOT pg_catalog.has_table_privilege('authenticated','public.stripe_connected_accounts','UPDATE'),
  'browser API roles cannot write Stripe Connect account records'
);

SELECT * FROM finish();
ROLLBACK;
