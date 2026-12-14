-- Converge both historical 202612130022 migration outcomes.
-- The repository had two different SQL files with the same Supabase version.
-- Keep the member-directory migration as the canonical 022 file, archive the
-- old Stripe file outside supabase/migrations, and re-apply both desired effects
-- idempotently here. This handles a remote 022 ledger entry regardless of which
-- of the two historical files originally occupied that version.

DROP POLICY IF EXISTS "profiles_location_staff_read_members" ON public.profiles;
CREATE POLICY "profiles_location_staff_read_members" ON public.profiles
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.role_assignments member_role
     WHERE member_role.user_id = profiles.id
       AND member_role.role = 'member'
       AND member_role.location_id IS NOT NULL
       AND public.has_location_role(member_role.location_id, ARRAY['owner','management']::text[])
  )
  OR EXISTS (
    SELECT 1 FROM public.memberships m
     WHERE m.user_id = profiles.id
       AND m.location_id IS NOT NULL
       AND public.has_location_role(m.location_id, ARRAY['owner','management']::text[])
  )
);

CREATE TABLE IF NOT EXISTS public.stripe_connected_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid NOT NULL UNIQUE REFERENCES public.locations(id) ON DELETE CASCADE,
  stripe_account_id text NOT NULL UNIQUE CHECK (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
  country char(2) NOT NULL DEFAULT 'US',
  default_currency char(3) NOT NULL DEFAULT 'USD',
  onboarding_status text NOT NULL DEFAULT 'not_started'
    CHECK (onboarding_status IN ('not_started','pending','restricted','complete')),
  details_submitted boolean NOT NULL DEFAULT false,
  charges_enabled boolean NOT NULL DEFAULT false,
  payouts_enabled boolean NOT NULL DEFAULT false,
  currently_due jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(currently_due) = 'array'),
  eventually_due jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(eventually_due) = 'array'),
  disabled_reason text,
  livemode boolean NOT NULL DEFAULT false,
  connected_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stripe_connected_accounts_status_idx
  ON public.stripe_connected_accounts(onboarding_status, charges_enabled, payouts_enabled);

ALTER TABLE public.stripe_connected_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "stripe_connected_accounts_owner_read" ON public.stripe_connected_accounts;
CREATE POLICY "stripe_connected_accounts_owner_read"
  ON public.stripe_connected_accounts FOR SELECT TO authenticated
  USING (public.has_location_role(location_id, ARRAY['owner']::text[]));

REVOKE INSERT, UPDATE, DELETE ON public.stripe_connected_accounts FROM anon, authenticated;

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS provider_account_id text;
CREATE INDEX IF NOT EXISTS payments_provider_account_reference_idx
  ON public.payments(provider, provider_account_id, provider_payment_id)
  WHERE provider IS NOT NULL AND provider_account_id IS NOT NULL AND provider_payment_id IS NOT NULL;

ALTER TABLE public.payment_webhook_events ADD COLUMN IF NOT EXISTS provider_account_id text;
CREATE INDEX IF NOT EXISTS payment_webhook_events_account_idx
  ON public.payment_webhook_events(provider, provider_account_id, received_at DESC)
  WHERE provider_account_id IS NOT NULL;
