# KINETIC

A connected gym platform for members, trainers, staff, and gym management.

## Product direction

KINETIC is a supportive fitness companion, a practical workspace for staff, and a business tool for gym management. The supplied concept proposal is a working draft, not a final feature commitment. Policies and optional capabilities must remain configurable until approved by the gym owner.

## Stack

- Next.js App Router and React
- TypeScript
- Tailwind CSS
- PostgreSQL / Supabase for authentication and application data
- Supabase SSR clients for browser and server sessions
- Versioned API foundation for future web and Flutter clients

## Application areas

The repository includes public-site pages and authenticated application areas for:

- Account registration, sign-in, password recovery, and session handling.
- Member profiles, onboarding, and training preferences.
- Classes, schedules, bookings, attendance, and waitlists.
- Membership catalogue and enrolment enquiries.
- Trainer/staff and management workspaces.
- Workouts, nutrition, community, notifications, and member support.

These are implemented application areas, not a guarantee that every workflow is complete or production-ready. In particular, membership enquiries are not automated billing or membership activation. See [Membership lifecycle](supabase/MEMBERSHIP_LIFECYCLE.md) for the current boundary and decisions requiring owner approval.

## Getting started

Requirements: Node.js 20.9+ and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Environment

Copy `.env.example` to `.env.local` and provide the Supabase project URL and anon key for the environment you intend to use. Server-only jobs may require additional secrets documented in [Supabase setup](supabase/README.md).

Never commit secrets or expose a service-role key to browser code.

## Project principles

- Follow the owner-approved scope; see `OPEN_QUESTIONS.md`.
- Do not hardcode gym policies such as cancellations, pauses, rewards, access tiers, or notification rules.
- Keep member communication supportive and non-judgmental.
- Preserve in-person gym services and staff assistance.
- Apply least-privilege access and privacy by design.
- Label all seeded/demo metrics as sample data.
- Keep development, staging, and production credentials and data isolated.

## Current delivery status

KINETIC is under active development. The repository contains authenticated application routes, Supabase-backed workflows, database migrations, and regression-test files. However, repository presence does not by itself establish that every workflow has passed end-to-end verification.

The connected production Supabase project has a schema/migration-history mismatch documented in [Migration reconciliation](supabase/MIGRATION_RECONCILIATION.md). Do not apply pending migrations or make production schema changes until the project has a verified backup and the migration chain has been reconciled and tested on a disposable database and staging.

CI currently runs lint, typecheck, migration-version validation, and a production build. SQL/pgTAP tests require a separate Supabase test run; a green CI build does not mean those database tests have passed.
