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

### Phase 4 — Admin Dashboard and Media Library

- **Done**:
  - Admin Overview (`/admin`) with real database counts for all content tables, leads, media, failed emails, and recent audit activity.
  - Projects CMS (`/admin/projects`): full create, edit, delete (with confirmation), reorder, draft/publish toggle, preview (`/projects/[slug]?preview=1`), and media attachments.
  - Content CMS (`/admin/content`): tabbed management for Services, Pricing Plans + Features, Team Members, Testimonials, and Hero Stats with full CRUD, reorder, and draft/publish.
  - Site Settings (`/admin/settings`, admin-only): company copy, hero/about copy, contact details, social links (empty hidden), footer links, SEO defaults, and replaceable marquee & decorative 3D assets.
  - Users & Invitations (`/admin/users`, admin-only): invite users, role updates, disable/enable with immediate session revocation and last-admin protection, revoke pending invites.
  - Audit Log (`/admin/audit`, admin-only): filterable by entity, action, actor email, with pagination.
  - Cloudinary Media Library (`/admin/media`, `/api/media/sign`, `/api/media/complete`, `/api/media/[id]`): signed direct browser uploads, 10 MB image & 100 MB chunked video upload with progress/cancel/retry, server-side verification & rejected file cleanup, metadata editing, usage warning before delete, and Cloudinary + DB cleanup.
- **Verified**:
  - Unit & integration tests for upload signing/policy, server-side rejection cleanup, and draft-to-publish transitions.
  - E2E tests for all `/admin` routes on desktop and 360px mobile.
- **Unverified**:
  - Live Cloudinary upload/delete end-to-end (blocked by `401 cloud_name mismatch` in `.env.local`).

### Phase 5 — Leads and Email Delivery

- **Done**:
  - Public contact form (`src/sections/Contact.tsx`, `POST /api/contact`) with shared Zod validation (`src/lib/validation/leads.ts`), hidden honeypot field, HMAC-signed timestamp token (`src/lib/leads/form-token.ts`), and atomic Postgres rate limiting.
  - Lead-first persistence (`src/lib/leads/service.ts`): saves lead to `leads` first, then sends admin notification (`ADMIN_NOTIFICATION_EMAIL`) and sender confirmation with HTML escaping and CR/LF header-injection stripping (`src/lib/email/resend.ts`), logging all attempts in `email_deliveries`.
  - Lead Inbox (`/admin/leads`, `src/components/admin/LeadsInboxClient.tsx`, `src/app/admin/actions/leads.ts`): search, status filter, pagination, status updates, internal notes, admin-only delete with confirmation, delivery status + retry send, and formula-safe CSV export (`GET /api/leads/export`, `src/lib/leads/csv.ts`).
- **Verified**:
  - Unit & integration tests for Zod validation, signed form tokens, honeypot rejection, rate limiting, lead-first persistence on email error, formula-safe CSV escaping, and unauthenticated export rejection.
  - E2E tests covering `/admin/leads`.
- **Unverified**:
  - Live Resend delivery (`EMAIL_FROM` is `anishprabhu221@gmail.com` with 0 verified Resend domains; `onboarding@resend.dev` is limited to the Resend account owner address).

### Phase 6 — Hardening, SEO, Accessibility & Performance

- **Done**:
  - Security review: tightened URL validation (`optionalHttpsUrlSchema` blocks `//` protocol-relative URLs), added UUID checks on server action IDs, safe JSON-LD serialization (`<` escaped).
  - Security headers & strict CSP (`next.config.ts`): CSP allowing `'self'` + required Cloudinary/existing media hosts, HSTS, `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, and `X-Robots-Tag: noindex, nofollow` on `/admin/*` and auth routes.
  - Draft legal pages (`/privacy`, `/terms`) clearly marked for owner review.
  - SEO (`layout.tsx`, `robots.ts`, `sitemap.ts`, `page.tsx`): `metadataBase`, canonical URLs, Open Graph, robots disallowing `/admin` and `/api`, dynamic sitemap, Organization JSON-LD.
  - Accessibility: skip-to-content link, `<main id="main-content">` landmark, global `:focus-visible` outlines, fixed `RevealText` ARIA attribute (`sr-only`), and WCAG contrast fixes in ticker & footer.
  - Performance: deferred offscreen Marquee GIF loading via `IntersectionObserver` with fixed-size placeholders to prevent 44.5 MB initial network payload and main-thread GIF decode work.
  - `npm audit --omit=dev`: 0 production vulnerabilities (4 moderate dev-only via `drizzle-kit` -> `esbuild`).

### Phase 7 — Deployment Preparation

- **Done**:
  - Updated `README.md`, `.env.example`, and `docs/DEPLOY.md` covering Vercel `sin1` setup, Preview vs Production env vars, Neon production branch + migrations + first-admin bootstrap, Resend domain verification, rollback, backups, custom domain, and Preview origin safety.
- **Verified**:
  - Full `typecheck`, `lint`, `format:check`, `test`, `build`, and `test:e2e` suite on `feat/fullstack`.

### Official Branding (`public/brand/`)

- **Done**:
  - Kept original artwork untouched in `public/brand/` (`favicon.png`, `STIM Logo 1k x 1k PNG.png`, `STIM Text with Tag 1k PNG.png`, `STIM Text with Tag 3k PNG.png`) and generated sharp trimmed variants, pure-white (`#FFFFFF`) lettering variants (`wordmark-light.png`, `wordmark-tagline-light.png`), multi-size `favicon.ico` (`16`, `32`, `48`), `icon-32.png`, `apple-touch-icon.png` (`180`), manifest icons (`192`, `512`, `512-maskable`), and transparent dark-background `og-image.png` (`1200×630`) in `public/brand/generated/`.
  - Removed all light/white logo backing pills, boxes, borders, and padding containers: dark surfaces (`Navbar`, mobile drawer, `Footer`, `AuthShell`, `AdminNav`, `BrandIconLink`, `og-image.png`) display the transparent penguin icon + white lettering (`wordmark-light.png` / `wordmark-tagline-light.png`) directly on the page background, while light-background HTML emails (`resend.ts`, `leads/service.ts`) use the original navy `logo-full.png` directly on white.
  - Updated `src/app/layout.tsx` metadata, `src/app/manifest.ts`, `src/app/page.tsx` structured data, `src/db/seed.ts` defaults, `next.config.ts` `/favicon.ico` redirect, and removed legacy `public/favicon.svg`.
- **Verified**:
  - `typecheck`, `lint`, `format:check`, `test`, `build`, and `test:e2e` (including manifest, icon/OG asset HTTP 200 checks, sidebar collapse, and zero console/image errors).
- **Next Step**:
  - Manual user actions: create Neon production branch, configure Vercel Production/Preview env vars, fix Cloudinary credentials, verify Resend sending domain (and set `NEXT_PUBLIC_SITE_URL` to HTTPS domain for email logo rendering), review `/privacy` and `/terms`, and promote to production.

### Hero Per-Letter Watery Caustics Hover Effect

- **Done**:
  - Replaced `CursorSpotlightText` with reusable `WaterLetterText` / `useWaterLetterHover` (`src/components/public/WaterLetterText.tsx`) and `.hero-water-*` rules (`src/styles/globals.css`), integrated into `src/sections/Hero.tsx` while preserving the entrance reveal animation and white-to-grey `.hero-gradient`.
  - Lights only the single letter under the cursor (spaces and line gaps excluded), clipping strictly to the letter's outline via `background-clip: text` + final `feComposite operator="in" in2="SourceAlpha"`, with `150ms` fade-in and `500ms` fade-out transitions.
  - Combines a subtle local specular glow (`<= 36px` radius shifting with cursor inside the letter), animated blue/cyan caustic bands (`--accent` `#0071e3`, `--accent-2` `#34aadc`), and an `aria-hidden` inline SVG filter (`feTurbulence` + `feDisplacementMap` + `feSpecularLighting`) applied only to the currently lit letter with a single `requestAnimationFrame` loop that stops immediately when no letter is lit.
  - Zero React re-renders on pointer move, disabled on `@media (hover: none)`, static `var(--accent)` blue fill under `@media (prefers-reduced-motion: reduce)`, and automatic gradient-only fallback (`data-water-fallback="true"`) on Safari/WebKit or sustained slow frames.
- **Verified**:
  - Unit tests (`tests/unit/water-letter-text.test.tsx`), Playwright E2E test (`tests/e2e/home.spec.ts`), `typecheck`, `lint`, `format:check`, `test` (31/31), `build`, and `test:e2e` (7/7), Chromium 60fps (`16.6–16.7ms` frame deltas), plus 1440px (line 1 letter, space, line 2 letter) and 360px screenshots.
