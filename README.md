# Stim Solutions

**A full-stack agency portfolio and content management platform built with Next.js.**

Stim Solutions presents agency services and portfolio work publicly, while providing an authenticated admin workspace for publishing content, managing media, handling leads, administering users, and reviewing audit activity.

## Highlights

- Responsive public portfolio with services, projects, pricing, team, testimonials, and contact pages
- Draft and published content workflow for projects and marketing sections
- Better Auth authentication with password reset, invitations, role-based access, and session controls
- Admin dashboard with project, content, media, lead, settings, user, account, and audit management
- Cloudinary image and video management with signed uploads and server-side validation
- Lead capture with database-backed rate limiting, email delivery tracking, retries, and CSV export
- Neon PostgreSQL data layer using Drizzle ORM
- Resend transactional email for notifications, confirmations, invitations, and password resets
- SEO metadata, sitemap, robots, security headers, CSP, and no-index protections for private routes

## Technology Stack

| Area           | Technology                          |
| -------------- | ----------------------------------- |
| Framework      | Next.js 16 App Router, React 19     |
| Language       | TypeScript                          |
| Styling        | Tailwind CSS 4, global CSS          |
| Database       | Neon PostgreSQL, Drizzle ORM        |
| Authentication | Better Auth                         |
| Email          | Resend                              |
| Media          | Cloudinary                          |
| Animation      | Framer Motion                       |
| Validation     | Zod                                 |
| Testing        | Vitest, Testing Library, Playwright |
| Deployment     | Vercel, Singapore region (`sin1`)   |

## System Architecture

```mermaid
flowchart LR
    Visitor[Public Visitor] --> Next[Next.js App Router]
    Staff[Admin or Editor] --> Next

    Next --> Pages[Public Pages]
    Next --> Auth[Better Auth]
    Next --> CMS[Admin Server Actions]
    Next --> APIs[Protected and Public APIs]

    Auth --> Neon[(Neon PostgreSQL)]
    CMS --> Neon
    APIs --> Neon

    Next --> Resend[Resend]
    Next --> Cloudinary[Cloudinary]

    Neon -->|Pooled runtime| Next
    Neon -->|Drizzle migrations| Migration[Database Migration CLI]
```

The Next.js application serves public pages, authentication routes, APIs, and the protected admin workspace. Application reads and writes use the pooled Neon PostgreSQL connection, while schema migrations run through the direct/unpooled connection.

## Contact Submission Flow

```mermaid
sequenceDiagram
    actor Visitor
    participant UI as Contact Section
    participant API as /api/contact
    participant DB as Neon PostgreSQL
    participant Email as Resend

    Visitor->>UI: Submit enquiry
    UI->>API: GET form token
    API-->>UI: HMAC-signed form token
    Visitor->>UI: Complete form
    UI->>API: POST validated form and token
    API->>DB: Check database-backed rate limit
    API->>API: Validate Zod schema, honeypot, and token
    API->>DB: Persist lead first
    API->>Email: Send admin notification
    API->>DB: Record email delivery
    API->>Email: Send visitor confirmation
    API->>DB: Record email delivery
    API-->>UI: Lead ID and delivery statuses
```

Leads are persisted before email delivery attempts. Resend failures are recorded for retry and do not erase the original lead submission.

## Admin and Deployment Flow

```mermaid
flowchart TD
    Commit[Push to feat/fullstack] --> Build[Vercel Build]
    Build --> Preview[Preview Deployment]
    Build --> Production[Production Deployment]

    Preview --> PreviewDB[(Preview Neon Branch)]
    Production --> ProductionDB[(Production Neon Branch)]

    Staff[Staff Session] --> Auth[Better Auth]
    Auth --> RBAC{Admin or Editor}
    RBAC -->|Authorized| Admin[Admin Workspace]
    RBAC -->|Denied| Login[Login or Redirect]

    Admin --> CMS[Content and Lead Actions]
    Admin --> Media[Signed Media Upload]
    CMS --> Neon[(Neon PostgreSQL)]
    Media --> Cloudinary[Cloudinary]
    Media --> Neon

    Release[Explicit CLI Steps] --> Migration[db:migrate]
    Release --> Seed[db:seed]
    Release --> Bootstrap[db:create-admin]
    Migration --> ProductionDB
    Seed --> ProductionDB
    Bootstrap --> ProductionDB
```

## Application Areas

### Public Website

- `/` — Agency homepage
- `/projects` — Published project index
- `/projects/[slug]` — Project case study
- `/privacy` — Privacy policy draft
- `/terms` — Terms of service draft

### Authentication

- `/login`
- `/forgot-password`
- `/reset-password`
- `/accept-invite`

### Admin Workspace

Available after staff authentication:

- `/admin` — Overview and operational totals
- `/admin/projects` — Project CMS and draft previews
- `/admin/content` — Services, pricing, team, testimonials, and hero stats
- `/admin/media` — Cloudinary media library
- `/admin/leads` — Lead inbox, statuses, notes, delivery retries, and CSV export
- `/admin/settings` — Site copy, SEO, contact details, links, and featured media
- `/admin/users` — Staff roles and invitations
- `/admin/audit` — Security and CMS audit activity
- `/admin/account` — Password and session management

Private admin and authentication routes are excluded from indexing.

## Prerequisites

- Node.js `22.x`
- npm
- A Neon PostgreSQL database
- A Better Auth secret
- Optional but required for the corresponding integrations:
  - Resend account and API key
  - Cloudinary account and API credentials

## Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file:

   ```bash
   cp .env.example .env.local
   ```

3. Fill in the required database, auth, and integration values described below.

4. Apply migrations, seed baseline content, and optionally create the first admin:

   ```bash
   npm run db:migrate
   npm run db:seed
   npm run admin:create
   ```

   _(All database scripts load `.env.local`, print the target DB hostname first, and require `--confirm-production` when targeting a non-dev or production host.)_

5. Start the development server:

   ```bash
   npm run dev
   ```

The site is available at `http://localhost:3000`.

> Never commit `.env`, `.env.local`, or environment files containing credentials. Use `.env.example` only for variable names and safe defaults.

## Environment Variables

| Variable                   | Purpose                                                                    |
| -------------------------- | -------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Canonical public origin used by metadata, sitemap, robots, and auth        |
| `ALLOW_INDEXING`           | Search indexing toggle (`false` by default; `true` for live custom domain) |
| `DATABASE_URL`             | Pooled Neon PostgreSQL connection for application runtime                  |
| `DATABASE_URL_UNPOOLED`    | Direct Neon PostgreSQL connection for migrations                           |
| `BETTER_AUTH_SECRET`       | Random secret of at least 32 characters                                    |
| `BETTER_AUTH_URL`          | Public Better Auth origin                                                  |
| `ADMIN_NAME`               | Initial administrator name used by the bootstrap script                    |
| `ADMIN_EMAIL`              | Initial administrator email used by the bootstrap script                   |
| `ADMIN_PASSWORD`           | Initial administrator password used by the bootstrap script                |
| `RESEND_API_KEY`           | Resend API key for transactional email                                     |
| `EMAIL_FROM`               | Verified sender address or `onboarding@resend.dev` for Resend testing      |
| `ADMIN_NOTIFICATION_EMAIL` | Inbox that receives public lead notifications                              |
| `CLOUDINARY_CLOUD_NAME`    | Public Cloudinary cloud identifier (required by `next.config.ts`)          |
| `CLOUDINARY_API_KEY`       | Cloudinary API key                                                         |
| `CLOUDINARY_API_SECRET`    | Server-only Cloudinary API secret                                          |

See [`.env.example`](.env.example) for exact Preview vs. Production scopes and Public vs. Server-only visibility markers.

Generate a suitable auth secret with:

```bash
openssl rand -base64 32
```

## Database Workflow

Drizzle migrations are stored in `drizzle/`. The runtime uses the pooled Neon connection, while migrations use the direct/unpooled connection.

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run admin:create
```

- `db:generate` creates migration SQL from schema changes.
- `db:migrate` applies migrations.
- `db:seed` is idempotent and does not overwrite later admin edits.
- `admin:create` (alias `db:create-admin`) is idempotent and creates or activates the configured first administrator.

Draft placeholders are used for unconfirmed projects, pricing, team profiles, and statistics. Testimonials are seeded empty. See [Database Schema](docs/SCHEMA.md) for tables and constraints.

## Folder Structure

```text
src/
  app/            # App Router pages, API routes, error/not-found/global-error, robots & sitemap
  components/     # Public UI, WebGL fluid hero, closing block, auth & admin clients
  data/           # Initial placeholder seed arrays
  db/             # Drizzle schema, Neon client proxy, CLI guard, migrate/seed/create-admin scripts
  lib/            # Auth, RBAC, email, Cloudinary media signing/transforms, leads, SEO, validation
  sections/       # Homepage sections (Hero, Marquee, About, Services, Products, Process, Projects, ...)
  styles/         # Theme variables and global stylesheets
drizzle/          # Versioned PostgreSQL SQL migrations & snapshots
public/brand/     # Original brand assets + generated web/OG icons in generated/
tests/            # Vitest unit/integration specs and Playwright E2E specs
docs/             # Architecture, deployment runbook, content launch checklist, build log
```

## Available Scripts

| Command                | Description                                  |
| ---------------------- | -------------------------------------------- |
| `npm run dev`          | Start Next.js development mode               |
| `npm run build`        | Create a production build (`next build`)     |
| `npm run start`        | Start the production server                  |
| `npm run typecheck`    | Run the TypeScript compiler                  |
| `npm run lint`         | Run ESLint                                   |
| `npm run format`       | Format the workspace with Prettier           |
| `npm run format:check` | Check workspace formatting                   |
| `npm run test`         | Run unit and integration tests               |
| `npm run test:e2e`     | Run Playwright end-to-end tests              |
| `npm run db:generate`  | Generate Drizzle migrations                  |
| `npm run db:migrate`   | Apply database migrations                    |
| `npm run db:seed`      | Seed baseline content                        |
| `npm run admin:create` | Create or activate the initial administrator |

## Testing

Run the main validation suite:

```bash
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build
npm run test:e2e
```

Playwright is configured in `playwright.config.ts`. Browser tests cover public pages and key authenticated admin workflows.

## Deployment

The application is configured for Vercel deployment in the `sin1` region with Neon PostgreSQL.

Production deployment should use:

- Separate Neon databases or branches for Preview and Production
- Separate environment-variable scopes for Preview and Production
- Migrations and bootstrap commands run outside the build
- A verified Resend domain before sending from a production sender
- Matching Cloudinary cloud name, API key, and API secret

Builds do not mutate data. Run migrations, seed content, and create the first administrator explicitly as documented in [Deployment Runbook](docs/DEPLOY.md).

## Security and Operations

- Admin and authentication routes use role checks and no-index headers
- Better Auth sessions are stored in PostgreSQL
- Raw invitation tokens are never stored; only SHA-256 token hashes are persisted
- Password reset and invitation flows use expiring, single-use tokens
- Contact submissions use validation, honeypot protection, signed form tokens, and database rate limiting
- Lead email subjects and HTML content are escaped and sanitized
- CSP and security headers are configured in `next.config.ts`
- Audit logs record staff and CMS actions

## Documentation

- [Database Schema](docs/SCHEMA.md)
- [Deployment Runbook](docs/DEPLOY.md)
- [Pre-Launch Content Checklist](docs/CONTENT-TODO.md)
- [Build and Environment Progress](docs/PROGRESS.md)
