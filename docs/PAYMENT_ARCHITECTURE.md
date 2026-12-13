# KINETIC payment architecture

**Status: Stripe is the selected gateway. Merchant-account ownership and secure credential provisioning remain unresolved; no live Stripe integration is enabled.**

## Current product boundary

Membership plans are a catalogue. Member enrolment requests are enquiries only. Neither action creates a charge or activates a membership. The existing core schema has membership and payment records, but the member-facing flow must not treat a request, browser redirect, or unverified provider response as proof of payment.

## Proposed payment lifecycle

1. A member selects an active plan and confirms the amount, currency, billing interval and applicable terms.
2. A trusted server endpoint creates a pending payment attempt using a server-generated idempotency key. The amount and currency are copied from the active plan into the payment record; the browser never supplies the authoritative amount.
3. The server initializes checkout with the selected gateway and returns only the provider's safe checkout URL/reference.
4. The member completes checkout on the provider's hosted page or approved SDK.
5. The browser return page shows a pending/processing state. It does not activate membership.
6. The gateway sends a webhook. The server verifies the provider signature against the unmodified request body, validates the event and amount/currency/reference, and records the event in the payment webhook ledger.
7. A trusted, idempotent processor marks the payment succeeded only once. Only then may the system activate or extend the membership under the gym's approved policy.
8. Duplicate, out-of-order, failed, refunded and disputed events are handled without duplicate charges or duplicate membership periods.

## Data and security rules

- The payments table is the financial record; the payment webhook events table is the server-only idempotency and processing ledger.
- Unique provider references and idempotency keys prevent duplicate processing.
- Do not accept price, currency, user ID, location ID, membership status or provider status as trusted browser input.
- Do not expose provider secret keys, raw webhook payloads or webhook processing state to members or staff clients.
- Verify webhook signatures before trusting event content. Never mark a payment successful from a redirect query parameter.
- Keep payment writes server-only. Authenticated browser sessions must not insert or update payment rows.
- Keep an audit trail for membership activation, extension, cancellation and manual/offline payment reconciliation.
- Never store card numbers, CVV, PINs or online banking credentials.

## Recurring billing

The product scope includes Stripe subscriptions and one-time passes, receipts and failed-payment retries. The current catalogue supports day, week, month, year and one-time intervals, but no recurring billing is implemented yet. Subscription creation, renewal, cancellation, retries, grace periods, receipts and refunds must follow owner-configurable policies rather than hard-coded global rules. Do not store card data; use Stripe-hosted or Stripe-approved payment collection.

## Decisions required before gateway integration

1. **Merchant account model:** Stripe is selected. Decide whether KINETIC collects centrally or each gym connects its own Stripe account (for example, a Connect model). This affects settlement, KYC, refunds, fees, webhooks and credential storage.
2. **Initial market and currencies:** the initial project brief uses a US launch framing and USD examples. Confirm supported launch locations/currencies before enabling checkout; do not infer currency from browser locale.
3. **Payment scope:** preserve the agreed scope of Stripe subscriptions and one-time passes, including receipts and failed-payment retries.
4. **Activation policy:** define when a paid membership starts, how plan duration is calculated, whether staff approval is required, and what happens after refunds, chargebacks or failed renewals.
5. **Offline payments:** decide whether cash/bank-transfer payments can be recorded by authorized staff, with evidence and audit history.

## Recommended rollout gates

- Confirm the Stripe merchant-account model and secure server-side secret provisioning; confirm sandbox credentials are available.
- Apply migrations to a disposable Supabase project and test duplicate webhooks, invalid signatures, wrong amount/currency, retries, delayed events and out-of-order events.
- Verify RLS with member, reception, management, owner and anonymous sessions.
- Test payment success, failure, cancellation, refund and membership lifecycle end to end in sandbox.
- Only then enable payment UI for a pilot location. Production activation requires a separate approval.