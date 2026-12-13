-- Payment processing foundation.
-- Adds an idempotent webhook ledger and payment attempt metadata.
-- It deliberately does not select or connect a payment gateway.

alter table public.payments
  add column if not exists idempotency_key uuid,
  add column if not exists failure_code text,
  add column if not exists failure_message text,
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists payments_idempotency_key_uidx
  on public.payments(idempotency_key)
  where idempotency_key is not null;

create unique index if not exists payments_provider_reference_uidx
  on public.payments(provider, provider_payment_id)
  where provider is not null and provider_payment_id is not null;

create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (char_length(provider) between 2 and 40),
  provider_event_id text not null check (char_length(provider_event_id) between 1 and 255),
  event_type text not null check (char_length(event_type) between 1 and 120),
  provider_payment_id text,
  signature_verified boolean not null default false,
  processing_status text not null default 'received'
    check (processing_status in ('received','processing','processed','ignored','failed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error text,
  unique (provider, provider_event_id)
);

create index if not exists payment_webhook_events_pending_idx
  on public.payment_webhook_events(processing_status, received_at)
  where processing_status in ('received','failed');

create index if not exists payment_webhook_events_payment_idx
  on public.payment_webhook_events(provider, provider_payment_id)
  where provider_payment_id is not null;

alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from anon, authenticated;
revoke insert, update, delete on public.payments from anon, authenticated;