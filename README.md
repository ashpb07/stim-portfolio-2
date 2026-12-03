<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/generated/wordmark-tagline-light.png" />
    <source media="(prefers-color-scheme: light)" srcset="public/brand/generated/wordmark-tagline.png" />
    <img alt="Stim Solutions — Build. Scale. Grow." src="public/brand/generated/wordmark-tagline.png" width="360" />
  </picture>

  <h1>Stim Solutions</h1>

  <p><strong>Build. Scale. Grow.</strong></p>

  <p>Full-stack agency portfolio, interactive showcase platform, and role-based content management system built with Next.js, Neon PostgreSQL, Better Auth, Cloudinary, and Resend.</p>

  <p>
    <a href=".github/workflows/ci.yml"><img src="https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white" alt="CI" /></a>
    <img src="https://img.shields.io/badge/Next.js-16.4-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16.4" />
    <img src="https://img.shields.io/badge/React-19.3-149ECA?logo=react&logoColor=white" alt="React 19.3" />
    <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4.3" />
    <img src="https://img.shields.io/badge/PostgreSQL-Neon-00E599?logo=postgresql&logoColor=000000" alt="Neon PostgreSQL" />
    <img src="https://img.shields.io/badge/Deploy-Vercel_(sin1)-000000?logo=vercel&logoColor=white" alt="Vercel sin1" />
    <img src="https://img.shields.io/badge/License-Proprietary-4B5563" alt="Proprietary License" />
  </p>
</div>

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Environment variables](#environment-variables)
- [Testing and quality](#testing-and-quality)
- [Deployment](#deployment)
- [Security](#security)
- [Documentation index](#documentation-index)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and ownership](#license-and-ownership)

## Overview

This repository contains the web platform for Stim Solutions. It pairs a public agency portfolio website with an authenticated admin workspace backed by Neon PostgreSQL.

Prospective clients browse services, interactive project showcases, delivery timelines, and submit enquiries. Internal staff (`admin` and `editor` roles) manage draft and published content, upload media assets, review incoming leads, and audit account activity without code deployments.

## Features

### Public website

- **Hero with WebGL fluid dye headline**: Client-only stable-fluids simulation restricted to the brand blue palette, pausing offscreen and falling back cleanly under `prefers-reduced-motion` or coarse touch pointers.
- **Interactive services band**: Expandable capability rows with delayed Cloudinary preview images, staggered capability tags, keyboard focus support, and mobile accordion behavior.
- **Process timeline**: Database-driven week-by-week staircase grid pinned on desktop scroll with word-level color reveal and mobile vertical progression.
- **Products scroll collage**: Desktop flanking column showcase and mobile two-column grid fed from flagged project media, automatically omitted when zero items are flagged.
- **Horizontal projects gallery**: Scroll-driven zig-zag card track, polygon photo cutouts, dedicated `/projects` and `/projects/[slug]` routes, and a multi-layer masked `OUR / WORK / PROJECTS` closing block.
- **Contact capture**: Client- and server-validated form with honeypot filtering, HMAC-signed timestamp tokens, and database-backed rate limits.
- **Draft legal routes** _(In progress)_: `/privacy` and `/terms` carry explicit `DRAFT — Pending Legal Review` banners awaiting final business review.

### Admin workspace

- **Overview dashboard**: Live database totals across content tables, new leads, media assets, failed email deliveries, and recent audit activity.
- **Projects CMS (`/admin/projects`)**: Create, edit, reorder, preview (`/projects/[slug]?preview=1`), publish/draft, and attach slotted images/videos and Products collage flags.
- **Content CMS (`/admin/content`)** & **Process CMS (`/admin/process`)**: Full CRUD, ordering, and draft/published workflow for services, pricing plans and features, team members, testimonials, hero stats, and timeline steps.
- **Media library (`/admin/media`)**: Direct browser uploads signed server-side, metadata editing, usage warnings prior to removal, and coordinated Cloudinary + PostgreSQL deletion _(live Cloudinary upload/delete end-to-end verification in production remains pending final deployment smoke test)_.
- **Lead inbox (`/admin/leads`)**: Search, status filtering, internal notes, Resend delivery inspection with manual retry, and formula-safe CSV export (`/api/leads/export`).
- **Site settings, users, audit log, and account**: Configurable company copy/navigation, staff invitations (`admin`/`editor`), role updates, account disabling with session revocation, filtered audit trails, and password/session controls.

### Platform and operations

- Database-persisted Better Auth sessions with public sign-up disabled and server-side RBAC checks (`admin` and `editor`) on all admin routes, server actions, and protected APIs.
- Atomic PostgreSQL rate limiting across authentication and contact endpoints.
- Lead-first database persistence before transactional Resend emails _(custom-domain live delivery awaits DNS verification; details in [docs/DEPLOY.md](docs/DEPLOY.md))_.
- Route-wide security headers, Content-Security-Policy, HSTS, `noindex` headers on auth/admin routes, and an `ALLOW_INDEXING=false` default crawl guard across `robots.txt`, `sitemap.xml`, and page metadata.

## Screenshots

Captured at `1440×900` against a local `next start` production build using sample/draft records with personal identifiers redacted ([docs/images/lead-inbox.webp](docs/images/lead-inbox.webp) is also stored in `docs/images/`).

|                                                Public hero with WebGL fluid headline                                                |                                       Interactive services band                                        |
| :---------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------: |
| ![Home hero section showing navigation bar, headline with blue fluid dye effect, and call-to-action buttons](docs/images/hero.webp) | ![Services section with first row expanded in a blue glowing band on hover](docs/images/services.webp) |

|                                                     Scroll-driven process timeline                                                     |                                                         Products scroll collage                                                          |
| :------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------: |
| ![Process timeline section displaying staggered week-by-week phase cards across an eight-week grid](docs/images/process-timeline.webp) | ![Products collage section showing symmetric flanking media columns around the center call to action](docs/images/products-collage.webp) |

|                                                  Horizontal projects gallery                                                   |                                                    Admin overview dashboard                                                     |
| :----------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------------: |
| ![Projects horizontal gallery displaying staggered cards with angled polygon image cutouts](docs/images/projects-gallery.webp) | ![Authenticated admin overview showing content status totals and sanitized audit log entries](docs/images/admin-dashboard.webp) |

## Tech stack

| Layer                      | Technology                                   | Purpose                                                           |
| -------------------------- | -------------------------------------------- | ----------------------------------------------------------------- |
| Framework                  | Next.js `16.4.6` (App Router)                | Server rendering, dynamic metadata, API routes, server actions    |
| UI library                 | React `19.3.1`                               | Server and interactive client components                          |
| Language                   | TypeScript `6.0.3` (`strict`)                | End-to-end static typing across app, schema, and tests            |
| Styling                    | Tailwind CSS `4.3.5` + CSS                   | Utility classes paired with custom design tokens in `globals.css` |
| ORM                        | Drizzle ORM `0.45.4` + Drizzle Kit           | Typed SQL schema, query builder, and SQL migrations               |
| Database                   | Neon PostgreSQL (`@neondatabase/serverless`) | Pooled runtime transactions and direct migration connection       |
| Authentication             | Better Auth `1.7.29`                         | Email/password sign-in, password reset, database sessions         |
| Email                      | Resend `6.41.0`                              | Lead alerts, confirmations, invitations, and password resets      |
| Media                      | Cloudinary SDK `2.11.0`                      | Signed direct uploads, server verification, and asset deletion    |
| Validation                 | Zod `4.6.7`                                  | Shared request, CMS form, and environment validation              |
| Unit & integration testing | Vitest `5.1.2` + Testing Library             | Logic, component, security policy, and DB integration suites      |
| End-to-end testing         | Playwright `1.65.1`                          | Production-build browser checks across public and admin flows     |
| Linting & formatting       | ESLint `9.39.5` + Prettier `3.10.1`          | Static code checks and consistent formatting                      |
| CI & hosting               | GitHub Actions + Vercel (`sin1`)             | Automated verification and regional serverless hosting            |

## Architecture

```mermaid
flowchart LR
    Browser["Browser Client"] --> NextApp["Next.js App on Vercel (sin1)"]
    NextApp -->|"Pooled SQL (DATABASE_URL)"| NeonDB["Neon PostgreSQL"]
    CLI["Manual DB CLI Scripts"] -->|"Direct SQL (DATABASE_URL_UNPOOLED)"| NeonDB
    Browser -->|"Signed Direct Upload"| Cloudinary["Cloudinary Media CDN"]
    NextApp -->|"Sign, Verify, Destroy"| Cloudinary
    NextApp -->|"Transactional Email"| Resend["Resend API"]
```

Public pages query published records from Neon PostgreSQL through `unstable_cache` helpers tagged per content type in `src/lib/services/public-content.ts`. Staff mutations run inside Next.js Server Actions, validate inputs with Zod, enforce role permissions, record rows in `audit_logs`, and call `revalidateTag` and `revalidatePath` so updated content becomes visible without rebuilding. Draft items remain excluded from all public queries, `sitemap.xml`, and `robots.txt`.

## Project structure

Top-level layout and primary subdirectories inside `src/`:

<details>
<summary>Expand folder structure</summary>

```text
.
├── .github/workflows/ci.yml   # GitHub Actions CI pipeline
├── docs/                      # Schema, deployment, content checklist, images, progress log
├── drizzle/                   # PostgreSQL SQL migrations and snapshots
├── public/brand/              # Original logos and generated icons in generated/
├── src/
│   ├── app/                   # Routes: public, auth, /admin workspace, /api, robots, sitemap, errors
│   │   ├── accept-invite/
│   │   ├── admin/             # Protected dashboard pages and actions/
│   │   ├── api/               # auth, contact, health, invitations, leads/export, media
│   │   ├── forgot-password/
│   │   ├── login/
│   │   ├── privacy/
│   │   ├── projects/          # Public index & [slug] case study routes
│   │   ├── reset-password/
│   │   └── terms/
│   ├── components/            # Reusable modules
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── public/
│   │   └── ui/
│   ├── data/                  # Initial seed defaults
│   ├── db/                    # Drizzle schema, Neon client, CLI guard, migrate/seed/create-admin
│   ├── lib/                   # Shared domain utilities
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── email/
│   │   ├── fluid/
│   │   ├── leads/
│   │   ├── media/
│   │   ├── products/
│   │   ├── projects/
│   │   ├── seo/
│   │   ├── services/
│   │   └── validation/
│   ├── sections/              # Homepage sections (Hero, Marquee, Services, Process, Products, Projects, ...)
│   └── styles/                # Theme CSS custom properties and global stylesheet
├── tests/                     # Vitest unit/integration tests and Playwright E2E specs
├── next.config.ts             # CSP, security headers, strict build-time Cloudinary scoping
├── package.json
└── vercel.json                # Next.js framework and sin1 region configuration
```

</details>

## Getting started

### Prerequisites

- Node.js `22.x` (pinned in [.nvmrc](.nvmrc) and [package.json](package.json))
- npm
- A Neon PostgreSQL development database branch
- Cloudinary and Resend accounts for media management and email delivery

### Local setup

1. Clone and install cleanly from the lockfile:

   ```bash
   git clone https://github.com/ashpb07/stim-portfolio-2.git
   cd stim-portfolio-2
   npm ci
   ```

2. Create `.env.local` from the template:

   Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   macOS / Linux:

   ```bash
   cp .env.example .env.local
   ```

3. Fill in `.env.local` for your **development** Neon branch, generated `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), Resend key/sender, Cloudinary credentials, and local admin bootstrap values. Keep `ALLOW_INDEXING=false`.

4. Initialize the development database (each script loads `.env.local` automatically and prints the target hostname first):

   ```bash
   npm run db:migrate
   npm run db:seed
   npm run admin:create
   ```

5. Start the local server:

   ```bash
   npm run dev
   ```

6. Open:
   - Public site: `http://localhost:3000`
   - Published projects: `http://localhost:3000/projects`
   - Staff sign-in: `http://localhost:3000/login`
   - Admin dashboard: `http://localhost:3000/admin`

## Scripts

Every npm script defined in [package.json](package.json):

| Script            | Command                      | Description                                                                  |
| ----------------- | ---------------------------- | ---------------------------------------------------------------------------- |
| `dev`             | `next dev`                   | Start Next.js development server                                             |
| `build`           | `next build`                 | Build production bundle (never writes to database)                           |
| `start`           | `next start`                 | Serve the compiled production build                                          |
| `typecheck`       | `tsc --noEmit`               | Run strict TypeScript type checking                                          |
| `lint`            | `eslint .`                   | Run ESLint with Next.js core-web-vitals and TypeScript rules                 |
| `format`          | `prettier --write .`         | Format all supported repository files                                        |
| `format:check`    | `prettier --check .`         | Verify Prettier formatting across the workspace                              |
| `test`            | `vitest run`                 | Run Vitest unit and database integration tests                               |
| `test:e2e`        | `playwright test`            | Run Playwright E2E suite against `next start`                                |
| `db:generate`     | `drizzle-kit generate`       | Generate Drizzle SQL migrations from `src/db/schema.ts`                      |
| `db:migrate`      | `tsx src/db/migrate.ts`      | Apply Drizzle migrations to `DATABASE_URL_UNPOOLED`                          |
| `db:seed`         | `tsx src/db/seed.ts`         | Seed idempotent default settings, published services, and draft placeholders |
| `admin:create`    | `tsx src/db/create-admin.ts` | Create or reactivate the initial admin user idempotently                     |
| `db:create-admin` | `tsx src/db/create-admin.ts` | Backwards-compatible alias for `admin:create`                                |

## Environment variables

All variables documented in [.env.example](.env.example).

<details>
<summary>Expand full environment variable reference</summary>

| Variable                   | Required         | Scope                         | Purpose                                                                                                                 |
| -------------------------- | ---------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Production       | Public (Preview/Prod)         | Canonical site URL for metadata, JSON-LD, sitemap, emails, and Auth (`omit` in Preview to use `$VERCEL_URL`)            |
| `ALLOW_INDEXING`           | Production       | Server-only (`false` default) | Crawl switch across `robots.txt`, `sitemap.xml`, meta robots, and `X-Robots-Tag`; set `true` only on live custom domain |
| `DATABASE_URL`             | Always (runtime) | Server-only Secret            | Pooled Neon PostgreSQL connection string for application runtime                                                        |
| `DATABASE_URL_UNPOOLED`    | Migrations       | Server-only Secret            | Direct Neon PostgreSQL connection string for `db:migrate` and `drizzle-kit`                                             |
| `BETTER_AUTH_SECRET`       | Always           | Server-only Secret            | 32+ byte secret for Better Auth sessions and contact form HMAC tokens (distinct per environment)                        |
| `BETTER_AUTH_URL`          | Production       | Server-only                   | Better Auth base origin; omit in Preview so `https://$VERCEL_URL` resolves automatically                                |
| `ADMIN_NAME`               | Bootstrap only   | CLI-only                      | Display name when running `npm run admin:create`                                                                        |
| `ADMIN_EMAIL`              | Bootstrap only   | CLI-only                      | Login email when running `npm run admin:create`                                                                         |
| `ADMIN_PASSWORD`           | Bootstrap only   | CLI-only Secret               | Initial password (8+ chars) when running `npm run admin:create`                                                         |
| `RESEND_API_KEY`           | Email sends      | Server-only Secret            | Resend API key for contact, invitation, and password reset emails                                                       |
| `EMAIL_FROM`               | Email sends      | Server-only                   | Verified sender address in Production or sandbox sender during testing                                                  |
| `ADMIN_NOTIFICATION_EMAIL` | Contact form     | Server-only                   | Destination inbox for contact enquiry notifications                                                                     |
| `EMAIL_TRANSPORT`          | Optional         | Dev / Test only               | Set `mock` in local testing; strictly ignored when `NODE_ENV=production`                                                |
| `CLOUDINARY_CLOUD_NAME`    | Build & runtime  | Build / Server (Public name)  | Target Cloudinary cloud identifier checked strictly at build time (`next.config.ts` throws if missing)                  |
| `CLOUDINARY_API_KEY`       | Media admin      | Server-only                   | Cloudinary API key for signed browser uploads and Admin API verification                                                |
| `CLOUDINARY_API_SECRET`    | Media admin      | Server-only Secret            | Cloudinary API secret (never exposed publicly)                                                                          |

</details>

## Testing and quality

Run all verification checks locally before pushing:

```bash
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build
npm run test:e2e
```

Environment requirements by test group:

- **Unit tests (`tests/unit/*`)**: Run without a database or live service credentials; [tests/unit/production-readiness.test.ts](tests/unit/production-readiness.test.ts) stubs environment variables locally in memory.
- **Database integration tests (`tests/integration/*`)**: Require `.env.local` with `DATABASE_URL` pointing to your development Neon branch and `BETTER_AUTH_SECRET`. Resend and Cloudinary network adapters are mocked cleanly in tests.
- **End-to-end browser tests (`tests/e2e/*`)**: Start a local production build (`npm run start`) and require `CLOUDINARY_CLOUD_NAME` (during `npm run build`), `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `ADMIN_EMAIL`/`ADMIN_PASSWORD` for authenticated `/admin` and gallery workflows.
- **CI (`.github/workflows/ci.yml`)**: Runs `npm ci`, `typecheck`, `lint`, `format:check`, `test`, `build`, and `test:e2e` on pushes to `main` and `feat/fullstack`. Database-backed tests skip gracefully when secrets are absent in CI.

## Deployment

The application targets **Vercel** in region `sin1` ([vercel.json](vercel.json)) paired with **Neon PostgreSQL**. **The Vercel build (`npm run build`) executes `next build` only and never runs database migrations, seeds, or admin bootstrap scripts.**

Full step-by-step instructions cover Neon branching, running `npm run db:migrate -- --confirm-production`, `db:seed`, and `admin:create` with explicit hostname confirmation, Preview vs. Production environment scoping, Resend domain verification, Cloudinary verification, custom domain rollout, rollbacks, and secret rotation: see **[docs/DEPLOY.md](docs/DEPLOY.md)**.

## Security

- **Access control**: Better Auth database sessions backed by role guards (`admin` and `editor`), instant session revocation on account disable/ban, last-admin protection, and public sign-up disabled.
- **Token and upload safety**: Invitation tokens stored exclusively as SHA-256 hashes; direct Cloudinary uploads signed server-side and validated by resource type, MIME policy, format, folder, and file size before persistence.
- **Abuse and injection defenses**: Atomic PostgreSQL rate limits on auth and contact routes, form honeypot + HMAC timestamp tokens, HTML escaping and header sanitization on emails, CSV formula neutralization, parameterized Drizzle SQL queries, CSP headers (`frame-src 'none'`, `frame-ancestors 'none'`), HSTS, `nosniff`, and `X-Frame-Options: DENY`.

To report a security issue privately, see **[SECURITY.md](SECURITY.md)**.

## Documentation index

- [docs/DEPLOY.md](docs/DEPLOY.md) — Vercel setup, Neon production branching, manual migrations, env scoping, Resend & Cloudinary setup, rollback
- [docs/CONTENT-TODO.md](docs/CONTENT-TODO.md) — Pre-launch checklist of placeholder media, draft sections, contact settings, and draft legal copy
- [docs/SCHEMA.md](docs/SCHEMA.md) — Relational PostgreSQL table definitions and constraints
- [docs/PROGRESS.md](docs/PROGRESS.md) — Chronological engineering log and verification records
- [SECURITY.md](SECURITY.md) — Private vulnerability disclosure instructions

## Roadmap

Open items tracked in [docs/PROGRESS.md](docs/PROGRESS.md) and [docs/CONTENT-TODO.md](docs/CONTENT-TODO.md):

1. Provision a dedicated Neon production branch and deploy via Vercel (`sin1`) with separate Preview and Production environment variables.
2. Verify the sending domain DKIM/SPF records in Resend and run the live Cloudinary + Resend post-deploy smoke test checklist.
3. Replace placeholder external marquee GIFs, decorative demo URLs, draft sample projects, draft process/pricing/team placeholders, and review `/privacy` and `/terms`.
4. Connect the custom production domain and enable `ALLOW_INDEXING=true` only after content launch sign-off.

## Contributing

Internal workflow for team contributions:

1. Branch from `feat/fullstack` using descriptive prefixes (`feat/...`, `fix/...`, `docs/...`, `chore/...`).
2. Keep commits small, focused, and written in Conventional Commits style (`feat(scope): ...`, `fix(scope): ...`).
3. Ensure `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build`, and `npm run test:e2e` pass before opening a pull request into `feat/fullstack` or `main`.

## License and ownership

All rights reserved. Proprietary software of Stim Solutions.

---

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/generated/wordmark-tagline-light.png" />
    <source media="(prefers-color-scheme: light)" srcset="public/brand/generated/wordmark-tagline.png" />
    <img alt="Stim Solutions — Build. Scale. Grow." src="public/brand/generated/wordmark-tagline.png" width="200" />
  </picture>
  <p>© 2026 Stim Solutions</p>
</div>
