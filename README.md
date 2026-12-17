<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/generated/wordmark-tagline-light.png" />
    <source media="(prefers-color-scheme: light)" srcset="public/brand/generated/wordmark-tagline.png" />
    <img alt="Stim Solutions — Build. Scale. Grow." src="public/brand/generated/wordmark-tagline.png" width="360" />
  </picture>

  <h1>Stim Solutions</h1>

  <p><strong>Build. Scale. Grow.</strong></p>

  <p>Agency portfolio website and role-based content management system built with Next.js, Neon PostgreSQL, Better Auth, Cloudinary, and Resend.</p>

  <p>
    <a href=".github/workflows/ci.yml"><img src="https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white" alt="CI" /></a>
    <img src="https://img.shields.io/badge/Next.js-16.4-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16.4" />
    <img src="https://img.shields.io/badge/React-19.3-149ECA?logo=react&logoColor=white" alt="React 19.3" />
    <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4.3" />
    <img src="https://img.shields.io/badge/PostgreSQL-Neon-00E599?logo=postgresql&logoColor=000000" alt="Neon PostgreSQL" />
    <img src="https://img.shields.io/badge/Deploy-Vercel_(sin1)-000000?logo=vercel&logoColor=white" alt="Vercel sin1" />
    <img src="https://img.shields.io/badge/License-Proprietary-4B5563" alt="Proprietary" />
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
- [Database and migrations](#database-and-migrations)
- [Email](#email)
- [Testing and quality](#testing-and-quality)
- [Deployment](#deployment)
- [Security](#security)
- [Documentation index](#documentation-index)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and ownership](#license-and-ownership)

## Overview

This repository holds the public website and internal administration platform for Stim Solutions, backed by Neon PostgreSQL.

Prospective clients browse published services, delivery timelines, project showcases, pricing, and submit project enquiries through a multi-step modal flow. Agency staff (`admin` and `editor` roles) publish and reorder site sections, manage Cloudinary media, review incoming leads, invite team members, and inspect audit logs without redeploying code.

## Features

### Public website

- **Transparent viewfinder navbar**: Fixed header with corner brackets, automatic `light`/`dark` theme adaptation per section (`NavThemeObserver`), dual theme-matched wordmarks, full-screen focus-trapped overlay navigation menu, and a **Start a Project** modal trigger.
- **Hero with fluid headline & rolling stats**: Client-only WebGL fluid dye simulation in brand blue shades (pauses offscreen, static under reduced motion or touch), shared bracketed descriptor label (`BracketLabel`), and rolling-digit statistics (`RollingNumber`).
- **Media marquee**: "Our work in motion" showcase strip (`Marquee`) with lazy intersection loading, Cloudinary video/poster transforms, per-tile fallback cleanup, and automatic section hiding when empty.
- **About**: Word-by-word scroll emphasis (`RevealText`) with floating decorative artwork.
- **Process timeline ("How the work gets done")**: Scroll-driven 1–12 week Gantt staircase placed before Services, pinned on desktop with step connectors and stacked vertically on mobile, using the shared `SectionHeading`.
- **Services**: Interactive expandable rows with capability tags, delayed Cloudinary preview images, keyboard focus support, and mobile accordion toggles.
- **"Products we offer" scroll collage**: Pinned desktop flanking columns and two-column mobile showcase populated from published projects' media flagged for the collage; hides cleanly when empty.
- **Projects horizontal gallery & case study routes**: Pinned scroll-driven horizontal track (`01..NN` cards) with angled polygon cutouts, `OUR / WORK / PROJECTS` closing block opening **Start a Project**, plus dedicated `/projects` and `/projects/[slug]` pages.
- **Pricing**: Published pricing tiers featuring scroll/toggle `RollingNumber` digits, optional two-way billing toggle when primary/alternate option labels and plan values are set, and diagonal/right arrow-swap `PricingButton` hover states.
- **Team & Testimonials**: Responsive grid sections (`testimonials` and draft `team_members` stay hidden until published).
- **Contact section & "Start a Project" modal**: Redesigned two-column `#contact` section with scoped self-hosted `JetBrains_Mono`, penguin contact chip, and outlined **Start a Project** / `mailto:` buttons (inline `#contact` form removed). Clicking any **Start a Project** button or visiting `/#start-project` lazy-loads the native `<dialog>` 5-step enquiry flow (`projectType` multi-select chips, name, email, optional company, message, honeypot, HMAC token, DB rate limit).
- **Footer & draft legal pages**: Structured footer from `site_settings` and draft `/privacy` and `/terms` pages _(In progress: pending legal review)_.

### Admin workspace

- **Overview (`/admin`)**: Content status counts, new leads counter, media count, failed Resend email deliveries, and recent audit activity.
- **Content CMS (`/admin/content`)**: Reorder, create, edit, and publish/draft services (with tags and preview media), pricing plans (including alternate toggle pricing), team members, testimonials, and hero stats.
- **Process Timeline (`/admin/process`)**: Edit step phases, week ranges (`1–12`), and icons with live draft/published preview modes.
- **Projects (`/admin/projects`)**: Case study editor, deliverables, draft preview links (`/projects/[slug]?preview=1`), slotted media, and per-asset `showInProductsCollage` / `productsSortOrder` controls.
- **Media Library (`/admin/media`)**: Server-signed direct Cloudinary uploads, metadata editing, usage warnings, and coordinated Cloudinary + PostgreSQL deletion _(live production upload/delete smoke test pending final deploy)_.
- **Lead Inbox (`/admin/leads`)**: Filter by status, search across name/email/`company`/message, manage internal notes, inspect and retry failed emails, and export formula-safe CSV (`/api/leads/export`).
- **Site Settings (`/admin/settings`)**: Company copy, social/footer links, marquee & decorative media, **Projects** section visibility switch (keeps **Products we offer** independent), and a **Transactional Email Diagnostics** panel with **Send test email** + unverified-sender warning banner.
- **Users, Audit Log & Security (`/admin/users`, `/admin/audit`, `/admin/account`)**: Single-use 48-hour invitations (copy link, resend, revoke), role changes, immediate session-revoking user disable/ban, filterable audit log, password rotation, and session revocation.

### Platform and operations

- Database-persisted Better Auth sessions (`admin` and `editor` RBAC), public self-registration disabled, and atomic PostgreSQL `rate_limits` across auth and contact endpoints.
- Lead-first persistence before outbound Resend emails tracked in `email_deliveries` (single email provider; no secondary transport).
- Signed Cloudinary media upload validation (`/api/media/sign`, `/api/media/complete`).
- Strict CSP (`frame-src 'none'`), HSTS, security headers, `ALLOW_INDEXING=false` default guard (`robots.txt`, `sitemap.xml`, `X-Robots-Tag`), Organization JSON-LD, `/api/health`, and custom error/not-found boundaries.

## Screenshots

Captured at `1440×900` from a local `next start` production build against the development database using sample content with emails, tokens, names, and unconfirmed prices redacted. Additional views ([stats-services.webp](docs/images/stats-services.webp), [projects-gallery.webp](docs/images/projects-gallery.webp), [pricing.webp](docs/images/pricing.webp), [admin-users.webp](docs/images/admin-users.webp), [lead-inbox.webp](docs/images/lead-inbox.webp)) are stored in [docs/images/](docs/images/).

|                                            Public hero with fluid headline and stats                                            |                                           Scroll-driven process timeline                                            |
| :-----------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------: |
|          ![Home hero showing viewfinder navbar, WebGL fluid headline, bracket label, and stats](docs/images/hero.webp)          | ![Process timeline displaying week-by-week staircase cards across weeks 1 to 8](docs/images/process-timeline.webp)  |
|                                                     Products scroll collage                                                     |                                             Redesigned Contact section                                              |
| ![Products collage showing flanking media columns around centered Products we offer heading](docs/images/products-collage.webp) |       ![Two-column Contact section with dark contact chip and diagonal-arrow CTAs](docs/images/contact.webp)        |
|                                                  Start a Project modal dialog                                                   |                                              Admin overview dashboard                                               |
| ![Multi-step Start a Project modal displaying selectable service chips and progress bar](docs/images/start-project-dialog.webp) | ![Authenticated admin overview with content totals and sanitized recent activity](docs/images/admin-dashboard.webp) |

## Tech stack

| Layer                | Technology                                                                                               | Purpose                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Framework            | Next.js `16.4.6` (App Router) & React `19.3.1`                                                           | Server/client rendering, dynamic metadata, API routes, actions   |
| Language & styling   | TypeScript `6.0.3` (`strict`), Tailwind CSS `4.3.5`, CSS tokens                                          | Static typing and theme-aware styling in `globals.css`           |
| Fonts                | `next/font/google` (`Kanit`, `DM_Sans`, `Inter`, `JetBrains_Mono`)                                       | Self-hosted display, body, UI, and scoped `#contact` mono fonts  |
| Motion & graphics    | Framer Motion `14.14.0`, Lenis `1.3.30`, custom WebGL shaders                                            | Scroll-linked timelines/galleries, smooth scroll, hero fluid dye |
| Database & ORM       | Neon PostgreSQL (`@neondatabase/serverless` `1.2.2`), Drizzle ORM `0.45.4`                               | Pooled runtime queries/transactions & typed SQL migrations       |
| Auth, email & media  | Better Auth `1.7.29`, Resend `6.41.0`, Cloudinary `2.11.0`                                               | DB sessions/RBAC, transactional emails, signed media uploads     |
| Validation & icons   | Zod `4.6.7`, Lucide React `1.84.0`                                                                       | Shared schema validation and process/UI iconography              |
| Quality & deployment | Vitest `5.1.2`, Playwright `1.65.1`, ESLint `9.39.5`, Prettier `3.10.1`, GitHub Actions, Vercel (`sin1`) | Automated verification and serverless deployment                 |

## Architecture

```mermaid
flowchart LR
    Browser["Browser Client"] --> NextApp["Next.js App on Vercel (sin1)"]
    NextApp -->|"Pooled SQL (DATABASE_URL)"| NeonDB["Neon PostgreSQL"]
    CLI["Workstation DB CLI"] -->|"Direct SQL (DATABASE_URL_UNPOOLED)"| NeonDB
    Browser -->|"Signed Direct Upload"| Cloudinary["Cloudinary Media CDN"]
    NextApp -->|"Sign, Verify, Destroy"| Cloudinary
    NextApp -->|"Transactional Email"| Resend["Resend API"]
```

Public pages read published data from Neon through `unstable_cache` helpers tagged per domain (`src/lib/services/public-content.ts`). Admin mutations run in Server Actions, check RBAC and Zod schemas, log to `audit_logs`, and call `revalidateTag` / `revalidatePath`. `site_settings.section_visibility` can hide `#projects` while **Products we offer** continues reading `project_media` rows flagged `show_in_products_collage` from published projects.

## Project structure

Top two folder levels across the repository and `src/`:

<details>
<summary>Expand project structure</summary>

```text
.
├── .github/workflows/ci.yml   # GitHub Actions verification workflow
├── docs/                      # Deployment, schema, content TODO, progress log, screenshots
├── drizzle/                   # Numbered PostgreSQL SQL migrations (0000–0006)
├── public/brand/              # Original logos + derived assets in generated/
├── scripts/                   # Resend sender diagnostic script (diagnose-email.ts)
├── src/
│   ├── app/                   # App Router pages: /, accept-invite, admin, api, auth, privacy, projects, terms
│   ├── components/            # Modules grouped by admin/, auth/, public/, and ui/
│   ├── data/                  # Phase 1 seed defaults (gifs, pricing, projects, services, team)
│   ├── db/                    # Drizzle schema, Neon client, CLI guard, migrate, seed, create-admin
│   ├── lib/                   # Shared utilities: admin, auth, email, fluid, leads, media, navigation, pricing, process, products, projects, sections, seo, services, start-project, validation
│   ├── sections/              # Homepage bands: Hero, Marquee, About, ProcessTimeline, Services, ProductsCollage, Projects, Pricing, Team, Testimonials, Contact
│   └── styles/                # variables.css tokens and globals.css rules
└── tests/                     # unit/, integration/, and e2e/ suites
```

</details>

## Getting started

### Prerequisites

- Node.js `22.x` ([.nvmrc](.nvmrc) / [package.json](package.json)) and `npm`
- A Neon PostgreSQL development branch
- Cloudinary and Resend accounts

### Setup

1. Clone and install dependencies: `git clone https://github.com/ashpb07/stim-portfolio-2.git && cd stim-portfolio-2 && npm ci`
2. Copy environment template:
   - PowerShell: `Copy-Item .env.example .env.local`
   - macOS / Linux: `cp .env.example .env.local`
3. Populate `.env.local` with your development Neon strings, `BETTER_AUTH_SECRET`, Resend key/sender, Cloudinary credentials, and initial CLI admin credentials (keep `ALLOW_INDEXING=false`).
4. Apply migrations, seed baseline data, and create the first admin:
   ```bash
   npm run db:migrate
   npm run db:seed
   npm run admin:create
   ```
5. Run `npm run dev`, then open `http://localhost:3000` (public site), `/projects`, `/login`, or `/admin`.

## Scripts

<details>
<summary>Expand all npm scripts from package.json</summary>

| Script            | Command                      | Description                                              |
| ----------------- | ---------------------------- | -------------------------------------------------------- |
| `dev`             | `next dev`                   | Start Next.js development server                         |
| `build`           | `next build`                 | Compile production bundle (never writes to database)     |
| `start`           | `next start`                 | Serve the built production bundle                        |
| `typecheck`       | `tsc --noEmit`               | Run strict TypeScript checking                           |
| `lint`            | `eslint .`                   | Run ESLint (`next/core-web-vitals` and TypeScript rules) |
| `format`          | `prettier --write .`         | Format files with Prettier                               |
| `format:check`    | `prettier --check .`         | Verify Prettier formatting                               |
| `test`            | `vitest run`                 | Run Vitest unit and database integration suites          |
| `test:e2e`        | `playwright test`            | Run Playwright E2E suite against `next start`            |
| `db:generate`     | `drizzle-kit generate`       | Generate SQL migrations from `src/db/schema.ts`          |
| `db:migrate`      | `tsx src/db/migrate.ts`      | Apply SQL migrations via `DATABASE_URL_UNPOOLED`         |
| `db:seed`         | `tsx src/db/seed.ts`         | Seed idempotent defaults and draft placeholders          |
| `admin:create`    | `tsx src/db/create-admin.ts` | Create or reactivate initial admin user idempotently     |
| `db:create-admin` | `tsx src/db/create-admin.ts` | Alias for `admin:create`                                 |

</details>

## Environment variables

All environment variables read by the codebase are templated in [.env.example](.env.example). Variables prefixed `NEXT_PUBLIC_*` are embedded at build time and require a rebuild when changed; `CLOUDINARY_CLOUD_NAME` is also validated at build time by [next.config.ts](next.config.ts).

<details>
<summary>Expand environment variable reference</summary>

| Variable                   | Required       | Scope                | Purpose                                                                   |
| -------------------------- | -------------- | -------------------- | ------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Production     | Public (build-time)  | Canonical site origin for metadata, JSON-LD, sitemap, emails, and Auth    |
| `ALLOW_INDEXING`           | Production     | Server-only          | Indexing switch (`false` default; set `true` in Prod only when ready)     |
| `DATABASE_URL`             | Always         | Server-only (Secret) | Pooled Neon PostgreSQL connection string for app runtime                  |
| `DATABASE_URL_UNPOOLED`    | Migrations     | Server-only (Secret) | Direct Neon PostgreSQL connection string for Drizzle CLI migrations       |
| `BETTER_AUTH_SECRET`       | Always         | Server-only (Secret) | 32+ byte secret for Better Auth sessions and contact form HMAC tokens     |
| `BETTER_AUTH_URL`          | Production     | Server-only          | Better Auth base origin (omit in Vercel Preview so `$VERCEL_URL` applies) |
| `ADMIN_NAME`               | Bootstrap only | CLI-only             | Initial admin display name for `npm run admin:create`                     |
| `ADMIN_EMAIL`              | Bootstrap only | CLI-only             | Initial admin login email for `npm run admin:create`                      |
| `ADMIN_PASSWORD`           | Bootstrap only | CLI-only (Secret)    | Initial admin password for `npm run admin:create`                         |
| `RESEND_API_KEY`           | Email sends    | Server-only (Secret) | Resend API key for notifications, confirmations, invites, password resets |
| `EMAIL_FROM`               | Email sends    | Server-only          | Verified custom domain sender or `onboarding@resend.dev` while testing    |
| `ADMIN_NOTIFICATION_EMAIL` | Contact flow   | Server-only          | Destination inbox for lead notification emails                            |
| `EMAIL_TRANSPORT`          | Optional       | Dev / Test only      | Optional `mock` setting in local dev/test (ignored in `production`)       |
| `CLOUDINARY_CLOUD_NAME`    | Build & media  | Build & Server       | Cloudinary cloud identifier (build fails fast if missing)                 |
| `CLOUDINARY_API_KEY`       | Media admin    | Server-only          | Cloudinary API key for signed uploads and verification                    |
| `CLOUDINARY_API_SECRET`    | Media admin    | Server-only (Secret) | Cloudinary API secret for signatures and asset deletion                   |

</details>

## Database and migrations

Production migrations must be run intentionally from a workstation using `--confirm-production` **before** deploying application code that queries new columns (`site_settings.section_visibility`, `leads.company`). Full schema details live in [docs/SCHEMA.md](docs/SCHEMA.md).

<details>
<summary>Expand Drizzle migrations in execution order</summary>

| Migration                                            | Summary                                                                                      |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `drizzle/0000_init_schema.sql`                       | Base Better Auth, media, content, lead, rate-limit, email delivery, and audit tables         |
| `drizzle/0001_add_service_tags_and_media.sql`        | Adds `services.tags` array (`<= 8`) and `service_media` preview join table                   |
| `drizzle/0002_add_process_steps_timeline.sql`        | Adds `process_steps` (`week_start`..`week_end`) and `site_settings.process_title`/`subtitle` |
| `drizzle/0003_add_products_collage.sql`              | Adds `project_media` collage ordering/flag columns and `site_settings.products_*` columns    |
| `drizzle/0004_add_pricing_toggle_and_alt_prices.sql` | Adds optional pricing captions, numeric amounts, alternate prices, and toggle labels         |
| `drizzle/0005_add_section_visibility.sql`            | Adds `site_settings.section_visibility` JSONB section visibility controls                    |
| `drizzle/0006_add_lead_company.sql`                  | Adds nullable `leads.company` text column for Start a Project submissions                    |

</details>

## Email

Outbound email uses Resend (`resend` SDK) with status logging in `email_deliveries`. With Resend's default testing sender (`onboarding@resend.dev`), Resend delivers **only** to the Resend account owner's address: internal lead notification alerts to the owner work, whereas visitor confirmation emails and teammate invitations to other addresses fail. Until your custom sending domain (`DKIM`/`SPF`) is verified in Resend and `EMAIL_FROM` is updated, admins can create invites in `/admin/users` and copy the one-time 48-hour link manually, and verify delivery via **Send test email** in `/admin/settings`.

## Testing and quality

Quality commands: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build`, and `npm run test:e2e`.

- **Unit (`tests/unit/*`)**: No DB or external credentials needed.
- **Integration (`tests/integration/*`)**: Require dev Neon `DATABASE_URL` and `BETTER_AUTH_SECRET` (Resend and Cloudinary calls are mocked).
- **End-to-end (`tests/e2e/*`)**: Run Chromium against `next start`, requiring `CLOUDINARY_CLOUD_NAME`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `ADMIN_EMAIL`/`ADMIN_PASSWORD` for admin specs. GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs all checks on `main` and `feat/fullstack`.
- **Latest local Vitest result (`npx vitest run`)**: `26/26` test files passed (`124/124` tests).

## Deployment

Targets Vercel region `sin1` ([vercel.json](vercel.json)) using separate **Preview** and **Production** Neon branches, separate environment variables, and `ALLOW_INDEXING=false` until launch sign-off. **The build (`npm run build`) never executes database migrations or seeds** — always migrate Production first (`npm run db:migrate -- --confirm-production`), then deploy. Full runbook: [docs/DEPLOY.md](docs/DEPLOY.md).

## Security

Staff authentication relies on Better Auth database sessions, `admin`/`editor` role checks on every admin page/action/API route, session revocation on user disable, and disabled public sign-up. Invitation tokens are hashed with SHA-256 (`48h` single-use), direct Cloudinary uploads enforce size/MIME/folder policies, abuse defenses apply PostgreSQL `rate_limits` and HMAC form tokens, and CSP/HSTS/anti-clickjacking headers are set in [next.config.ts](next.config.ts). Disclosure policy: [SECURITY.md](SECURITY.md).

## Documentation index

- [docs/DEPLOY.md](docs/DEPLOY.md) — Production deployment runbook, Neon branching, manual migrations, Resend/Cloudinary setup, smoke tests
- [docs/SCHEMA.md](docs/SCHEMA.md) — Drizzle tables, columns, constraints, indexes, and migration history
- [docs/CONTENT-TODO.md](docs/CONTENT-TODO.md) — Pre-launch checklist of placeholder projects, media, pricing, copy, and legal drafts
- [docs/PROGRESS.md](docs/PROGRESS.md) — Chronological engineering log and verification history
- [SECURITY.md](SECURITY.md) — Private security advisory reporting policy

## Roadmap

Open items tracked in [docs/PROGRESS.md](docs/PROGRESS.md) and [docs/CONTENT-TODO.md](docs/CONTENT-TODO.md):

1. Provision the dedicated Neon Production branch, run migrations before code deploy, and deploy to Vercel (`sin1`).
2. Verify custom-domain DNS in Resend and run the live Cloudinary upload/delete + email smoke test in production.
3. Replace starter sample projects, `images.higgs.ai` and `figma.site` decorative placeholder URLs, sample pricing/stats/team placeholders, and finalize `/privacy` and `/terms`.
4. Connect the custom production domain and flip `ALLOW_INDEXING=true` after content sign-off.

## Contributing

1. Create feature branches from `feat/fullstack` (`feat/...`, `fix/...`, `docs/...`, `chore/...`).
2. Use concise Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `docs(scope): ...`).
3. Pass `typecheck`, `lint`, `format:check`, `test`, `build`, and `test:e2e` before merging.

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
