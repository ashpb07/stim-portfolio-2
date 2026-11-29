# Build Progress (`docs/PROGRESS.md`)

Branch: `feat/fullstack`  
Dev Neon Branch: `ep-misty-field-bib3mfvi` (`ap-southeast-1`)

## Environment Checks

- **Variables**: All 14 `.env.local` keys present. Note: `EMAIL_FROM` is currently `anishprabhu221@gmail.com` while Resend `GET /domains` shows 0 verified custom domains (so live Resend sends may require `onboarding@resend.dev` or domain verification).
- **Neon**: Pooled (`DATABASE_URL`) and direct (`DATABASE_URL_UNPOOLED`) connections verified (`neondb`, initially empty).
- **Cloudinary**: `GET /v1_1/stim-portfolio/ping` failed with `401 {"error":{"message":"cloud_name mismatch"}}`. Media uploads/deletes against live Cloudinary are marked **unverified** until credentials match the cloud name; all signing, validation, media library UI, and mocked tests are implemented.

## Completed Phases

### Phase 2 — Data Layer

- **Done**:
  - Drizzle ORM configured with `@neondatabase/serverless` `Pool` (`drizzle-orm/neon-serverless`) in `src/db/index.ts` for Vercel transaction support, and direct `DATABASE_URL_UNPOOLED` in `drizzle.config.ts` and `src/db/migrate.ts`.
  - Complete 20-table schema (`src/db/schema.ts`), migration SQL (`drizzle/0000_init_schema.sql`), and schema documentation (`docs/SCHEMA.md`).
  - Idempotent seed script (`src/db/seed.ts`): seeds `site_settings`, 5 published `services`, and unconfirmed `projects`, `pricing_plans`, `team_members`, `hero_stats` as `draft` with 0 `testimonials`.
  - Public service layer (`src/lib/services/public-content.ts`) with `unstable_cache` tags and `revalidatePublicContent` invalidation, with zero silent hard-coded fallback.
  - Public sections refactored to consume DB props and omit hidden sections & empty social links cleanly without dead nav links.
  - Added `/projects`, `/projects/[slug]`, `/api/health`, loading, error, and 404 boundaries, plus `MediaRenderer`.
- **Verified**:
  - `npm run db:migrate` applied cleanly on dev Neon.
  - `npm run db:seed` run twice consecutively with identical row counts.
  - `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test` (4/4), `npm run build`, `npm run test:e2e` (2/2).
- **Unverified**:
  - Live Cloudinary media storage (`cloud_name mismatch` in `.env.local`).

### Phase 3 — Authentication and Authorization

- **Done**:
  - Better Auth configured (`src/lib/auth/auth.ts`, `src/app/api/auth/[...all]/route.ts`) with PostgreSQL database sessions, `disableSignUp: true` + route-level sign-up refusal, disabled/banned session hook enforcement, exact `trustedOrigins`, and Resend password reset integration.
  - Idempotent first-admin CLI script (`src/db/create-admin.ts`).
  - Central RBAC module (`src/lib/auth/permissions.ts`) enforcing `admin` and `editor` roles, `assertNotLastAdmin`, and `writeAuditLog`.
  - Single-use expiring invitation flow storing SHA-256 `tokenHash` only (`src/lib/auth/invitations.ts`, `src/app/api/invitations/accept/route.ts`, `/accept-invite`).
  - Atomic Postgres-backed rate limiting (`src/lib/rate-limit.ts`) on auth endpoints.
  - Auth UI pages: `/login`, `/forgot-password`, `/reset-password`, `/accept-invite`, `/admin` guard layout, and `/admin/account` (change password + sign out everywhere).
  - Draft project preview (`/projects/[slug]?preview=1`) gated behind authenticated staff session.
- **Verified**:
  - `npm run db:create-admin` run twice idempotently on dev Neon.
  - Unit + DB integration tests for RBAC permissions, invitation reuse/expiry, rate limits, sign-up refusal, and generic login errors.
  - `typecheck`, `lint`, `format:check`, `test`, `build`, `test:e2e`.
- **Unverified**:
  - Live Resend password reset email delivery when `EMAIL_FROM` is unverified `gmail.com` (verified via automated mock tests).
- **Next Step**:
  - Phase 4: Admin dashboard and Cloudinary media library.
