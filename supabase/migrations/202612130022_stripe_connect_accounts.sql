-- Stripe Connect foundation for the US-first, multi-gym launch.
-- Each gym location connects its own Stripe account. No credentials or card data
-- are stored here; Stripe-hosted onboarding and server-side API calls are required.

create table if not exists public.stripe_connected_accounts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null unique references public.locations(id) on delete cascade,
  stripe_account_id text not null unique
    check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
  country char(2) not null default 'US'
    check (country = 'US'),
  default_currency char(3) not null default 'USD'
    check (default_currency = 'USD'),
  onboarding_status text not null default 'not_started'
    check (onboarding_status in ('not_started','pending','restricted','complete')),
  details_submitted boolean not null default false,
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  currently_due jsonb not null default '[]'::jsonb
    check (jsonb_typeof(currently_due) = 'array'),
  eventually_due jsonb not null default '[]'::jsonb
    check (jsonb_typeof(eventually_due) = 'array'),
  disabled_reason text,
  livemode boolean not null default false,
  connected_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists stripe_connected_accounts_status_idx
  on public.stripe_connected_accounts(onboarding_status, charges_enabled, payouts_enabled);

alter table public.stripe_connected_accounts enable row level security;

-- The browser may only inspect connection readiness for a location its owner
-- controls. Account creation, onboarding links and status writes are server-only.
create policy "stripe_connected_accounts_owner_read"
  on public.stripe_connected_accounts
  for select to authenticated
  using (public.has_location_role(location_id, array['owner']));

revoke insert, update, delete on public.stripe_connected_accounts from anon, authenticated;

alter table public.payments
  add column if not exists provider_account_id text;

create index if not exists payments_provider_account_reference_idx
  on public.payments(provider, provider_account_id, provider_payment_id)
  where provider is not null and provider_account_id is not null
    and provider_payment_id is not null;

alter table public.payment_webhook_events
  add column if not exists provider_account_id text;

create index if not exists payment_webhook_events_account_idx
  on public.payment_webhook_events(provider, provider_account_id, received_at desc)
  where provider_account_id is not null;
