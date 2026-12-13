# KINETIC payment architecture

**Status: Stripe is selected for a US-first launch. Each gym location connects its own Stripe account through Stripe Connect; direct charges are the recommended charge model. No live Stripe integration is enabled.**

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

## Confirmed launch decisions

1. **Market:** US-first launch. Membership checkout is USD-only for the initial launch. Store and validate currency from the plan/location configuration on the server; never infer it from browser locale. Keep the data model capable of adding more currencies and countries later.
2. **Merchant model:** each gym location connects its own Stripe account through Stripe Connect. KINETIC does not pool or hold gym membership revenue.
3. **Charge model:** use Stripe Connect direct charges as the default recommendation. Create payment intents and subscriptions in the connected gym account context. This keeps the gym as the merchant for its membership transactions. Confirm the final Connect account type, capabilities, fees and responsibility allocation in the Stripe dashboard before live activation.
4. **Platform revenue:** KINETIC's SaaS subscription billing is a separate platform-level transaction. If approved later, an application fee on gym payments must be explicit, disclosed, configurable and tested; do not silently add one.
5. **Payment scope:** Stripe subscriptions and one-time passes, receipts and failed-payment retries.
6. **Activation policy:** before checkout, define when a paid membership starts, how plan duration is calculated, whether staff approval is required, and what happens after refunds, disputes or failed renewals. Policies remain gym-owner configurable.
7. **Offline payments:** decide separately whether cash/bank-transfer payments can be recorded by authorized staff, with evidence and audit history.

## Connect implementation boundaries

- Store only the connected Stripe account ID and non-secret capability/onboarding status per gym location. Never store Stripe secret keys or card details in the database.
- Create connected accounts and account-onboarding links from trusted server code. Return only the short-lived onboarding URL to the authorized gym owner.
- Do not allow checkout until the connected account is verified as eligible for the required payment capabilities (`charges_enabled`) and the location is approved for USD checkout.
- Create direct-charge PaymentIntents and subscriptions in the connected account context. Persist the connected account ID with every payment and webhook event so events can be reconciled to the correct gym.
- Verify Stripe webhook signatures using the raw request body. Handle Connect account events and direct-charge objects in the connected-account context; never trust browser redirects.
- For refunds, cancellations, disputes and subscription changes, make server-side calls in the originating connected account context and reconcile the resulting events idempotently.
- Keep KINETIC's own SaaS billing separate from gym-member charges and from the gym's merchant settlement.
- Do not assume Connect availability, capabilities, onboarding requirements or payout timing; validate these against the actual Stripe platform configuration and the gym's eligibility before onboarding.

## Recommended rollout gates

- Confirm the Stripe Connect platform configuration, account type, capabilities, direct-charge behavior, platform country, fee/liability settings and secure server-side secret provisioning; confirm sandbox credentials are available.
- Apply migrations to a disposable Supabase project and test duplicate webhooks, invalid signatures, wrong amount/currency, retries, delayed events and out-of-order events.
- Verify RLS with member, reception, management, owner and anonymous sessions.
- Test account onboarding/restrictions, payment success, failure, cancellation, refund, dispute, subscription lifecycle and membership activation end to end in sandbox, including multiple connected gyms.
- Only then enable payment UI for a pilot location. Production activation requires a separate approval.