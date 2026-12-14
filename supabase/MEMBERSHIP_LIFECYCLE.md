# Membership lifecycle — implementation gate

## What is implemented today

KINETIC currently supports:
- Location-scoped membership plan catalogue creation and activation/deactivation.
- Member enrolment enquiries.
- Staff review states: `new`, `reviewing`, `contacted`, and `declined`.
- Private internal staff notes.
- Read-only display of existing membership records.

An enrolment enquiry is not a membership. Creating or reviewing an enquiry does not create a row in `public.memberships`, charge a payment, activate access, or schedule a renewal. The membership catalogue explicitly describes its prices and billing intervals as display-only.

The database has membership status values `pending`, `active`, `paused`, `past_due`, `cancelled`, and `expired`, but the existence of these values is not an approved lifecycle policy.

## Decisions required before lifecycle automation

These choices affect billing, access, member entitlements, staff authority and customer disputes. They must be approved by the product/business owner before implementation.

| Area | Decision required |
|---|---|
| Activation | Does staff approval activate a membership, or is verified payment also required? Can a gym grant a complimentary/manual membership? |
| Payment methods | Per-location online provider, offline payment recording, or both? Which countries and currencies are supported at launch? |
| Start date | Start immediately on approval/payment, on a chosen date, or at the next billing boundary? |
| Renewal | Automatic or manual renewal? What is the billing anchor and timezone rule? |
| Failed payment | Retry schedule, grace period, member access during grace, and notification cadence? |
| Expiry | Exact expiry boundary and whether access is revoked immediately or after a grace period? |
| Pause | Who can pause, permitted reasons, maximum duration, billing treatment, and whether end dates shift? |
| Cancellation | Immediate or end-of-term? Who can initiate it? What happens to already-paid time? |
| Refunds | Full/partial refund policy, approval authority, and provider workflow? |
| Plan changes | Immediate or next-cycle change? Are prorations allowed? |
| Access enforcement | Which app features and check-in flows require an active membership, and are exceptions allowed? |
| Audit and disputes | Which events need immutable audit entries and what evidence is retained? |

## Safe implementation sequence after approval

1. Approve a written lifecycle and role/permission matrix.
2. Define provider-neutral membership transition rules and idempotency keys.
3. Implement server-only transitions with row locks and explicit authorization.
4. Connect payment events only after signature verification and idempotent webhook processing.
5. Add pgTAP tests for every allowed and forbidden transition, retries, duplicates and concurrency.
6. Run staging scenarios with test payment accounts before enabling production access changes.

Until those decisions are approved, do not automatically activate, renew, pause, expire, cancel or refund memberships. Keep enquiries and existing membership records separate.
