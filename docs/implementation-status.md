# KINETIC implementation status

Updated: 2026-12-12

## Completed foundation

- [x] Next.js App Router, TypeScript, Tailwind CSS foundation
- [x] Responsive public homepage
- [x] Login and registration page UI and Supabase email/password auth flow
- [x] Supabase browser/server clients and auth callback route
- [x] Middleware protection for /app routes
- [x] Initial core database migration applied to the development Supabase project
- [x] Auth profile bootstrap migration applied
- [x] Owner role-management RPC migration applied
- [x] Initial RLS policies and core schema
- [x] Versioned API health endpoint
- [x] API conventions and initial data-model documentation
- [x] Owner decision log in OPEN_QUESTIONS.md
- [x] GitHub Actions lint, typecheck, and build workflow
- [x] GitHub Actions CI passed for commit 091962593d8309dea9b244af67cc93186a6ec451

## Partially implemented

- [x] Member profile editing — name, phone, goals, preferred activities, experience level, availability and equipment preferences (requires migration/RLS already applied)\n- [ ] Member application area — bookings, workouts and membership actions are not implemented
- [ ] Staff application area — placeholder workspace only; no operational workflows
- [x] Owner workspace shell with location list and first-location setup flow (requires the new owner-location migration)
- [ ] Management reporting, staff role-management UI and gym policy settings
- [ ] Public website — homepage sections only; dedicated classes, coaches, pricing, schedule, shop, about, reviews, contact, privacy and terms pages are not implemented

## Not yet implemented

- [ ] Production Supabase environment variables and live auth verification on Vercel
- [x] Initial global owner account provisioned manually in the development project
- [ ] Reviewed owner transfer and recovery workflow
- [ ] Owner-managed role assignment interface and full permission matrix
- [x] Editable member fitness profile and preferences\n- [ ] Guided member onboarding flow
- [ ] Membership plans, subscription lifecycle, payment provider and payment webhooks
- [ ] Booking capacity, cancellations, rescheduling, waitlist transaction logic
- [ ] Check-in workflows and offline/manual fallback
- [ ] Trainer availability, assigned-member access, workouts, routines and trainer questions
- [ ] Marketplace, inventory, reservations, orders and fulfillment
- [ ] Guest visits, referrals and rewards
- [ ] Feedback, announcements, notifications and consent management
- [ ] Staff tasks, handovers and maintenance workflows
- [ ] Management reporting and analytics
- [ ] Automated unit, integration, RLS and end-to-end tests
- [ ] Production privacy, security, accessibility and performance review

- [ ] Owner location bootstrap migration `202612010001_owner_location_bootstrap.sql` must be applied to Supabase before using the create-location form.

## Important

The health endpoint checks only that the Next.js API process can respond. It does not prove that Supabase, payment, email or SMS services are configured. The database migrations have been applied to the development Supabase project, but the production Vercel environment and live authentication flow still need verification. Do not load real member data until the role matrix, RLS policies and security review are complete.
