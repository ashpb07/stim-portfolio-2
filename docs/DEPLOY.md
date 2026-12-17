# Vercel & Production Deployment Runbook (`docs/DEPLOY.md`)

Guide for deploying **Stim Solutions** to **Vercel** (region `sin1` in `vercel.json`), backed by **Neon PostgreSQL**, **Cloudinary**, and **Resend**.

---

## 1. Create Separate Neon Database Branches (Dev / Preview vs Production) `[Manual step]`

Never share a database between Preview deployments, local development, and Production.

1. Open your Neon project (`ap-southeast-1`, matching Vercel `sin1`).
2. Keep your development/preview branch (`<your-dev-branch-id>`) exclusively for local development and Vercel **Preview** deployments.
3. Create a dedicated **Production** branch in Neon (empty / schema-clean before running migrations):
   - Copy the **Pooled (`-pooler`)** connection string → `DATABASE_URL`
   - Copy the **Direct (unpooled)** connection string → `DATABASE_URL_UNPOOLED`
4. Store both production URLs strictly in **Vercel → Settings → Environment Variables (Production scope only)** — never paste them into `.env.local`.

---

## 2. Migrate Production First, Then Seed and Create the First Admin `[Manual step]`

`npm run build` executes `next build` only — **the Vercel build never runs migrations, seeds, or admin bootstrap scripts**.

To block accidental production writes, `db:migrate`, `db:seed`, and `admin:create` (`db:create-admin`) read `.env.local` by default, print only the database hostname (never credentials), and refuse to run against a production or non-`.env.local` host unless you pass `--confirm-production`.

**Upgrade ordering rule**: Run `npm run db:migrate -- --confirm-production` from your workstation **before** deploying code that depends on schema changes.

Current Drizzle migrations in order:

1. `drizzle/0000_init_schema.sql` — Base Better Auth, media, content, lead, rate-limit, email delivery, and audit tables
2. `drizzle/0001_add_service_tags_and_media.sql` — Service capability tags (`services.tags`) and `service_media` preview table
3. `drizzle/0002_add_process_steps_timeline.sql` — Process timeline `process_steps` table and `site_settings.process_*` columns
4. `drizzle/0003_add_products_collage.sql` — Products collage flags on `project_media` and `site_settings.products_*` columns
5. `drizzle/0004_add_pricing_toggle_and_alt_prices.sql` — Optional pricing toggle labels, captions, and alternate plan pricing fields
6. `drizzle/0005_add_section_visibility.sql` — `site_settings.section_visibility` JSONB toggles (queried by `/` and `/admin/settings`)
7. `drizzle/0006_add_lead_company.sql` — Nullable `leads.company` column (queried by `leads` submissions, `/admin/leads`, and CSV export)

Run against your **Production** Neon URLs in a temporary shell session:

```powershell
# PowerShell example — session-scoped environment variables only
$env:DATABASE_URL="postgresql://<prod-pooled-user>:<prod-pass>@<prod-pooler-host>/neondb?sslmode=require"
$env:DATABASE_URL_UNPOOLED="postgresql://<prod-direct-user>:<prod-pass>@<prod-direct-host>/neondb?sslmode=require"
$env:ADMIN_NAME="Stim Admin"
$env:ADMIN_EMAIL="admin@yourdomain.com"
$env:ADMIN_PASSWORD="<strong-12+-char-password>"

# 1. Apply migrations FIRST, before deploying updated code
npm run db:migrate -- --confirm-production

# 2. Seed initial baseline settings & draft placeholders cleanly (idempotent)
npm run db:seed -- --confirm-production

# 3. Create or activate the initial administrator account (idempotent)
npm run admin:create -- --confirm-production
```

Verify each command prints `[...] Target database host: <your-prod-neon-host>` before proceeding. Close the terminal or clear variables immediately afterward.

---

## 3. Import Repository in Vercel Dashboard `[Manual step]`

1. Go to **Vercel → Add New → Project** and import your GitHub repository.
2. Confirm project settings:
   - **Framework Preset**: `Next.js`
   - **Root Directory**: `./`
   - **Node.js Version**: `22.x` (pinned in `.nvmrc` and `package.json`)
   - **Install Command**: `npm ci`
   - **Build Command**: `npm run build`
   - **Region**: `sin1` (configured in `vercel.json`)
3. Choose the **Production Branch** (`main` after merging `feat/fullstack`, or `feat/fullstack` temporarily under **Settings → Environments → Production → Branch Tracking**).

---

## 4. Vercel Environment Variables `[Manual step]`

Configure these under **Vercel → Settings → Environment Variables**. **Production** and **Preview** must use separate Neon branches and distinct `BETTER_AUTH_SECRET` keys.

| Variable                   | Scope                           | Visibility              | Rule / Value Source                                                                                                                                         |
| -------------------------- | ------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Production                      | Public (`NEXT_PUBLIC_`) | `https://<prod>.vercel.app` initially, then `https://www.yourdomain.com`. Omit in Preview so `$VERCEL_URL` resolves per deployment (rebuild after changes). |
| `ALLOW_INDEXING`           | Production & Preview            | Server-only             | Keep **`false`** everywhere until custom domain + launch content are ready; set **`true`** only in Production (requires redeploy for static header rules).  |
| `DATABASE_URL`             | Production / Preview (distinct) | Server-only (Secret)    | Neon **Pooled** (`-pooler`) URL matching each environment branch.                                                                                           |
| `DATABASE_URL_UNPOOLED`    | Production / Preview (distinct) | Server-only (Secret)    | Neon **Direct** connection string matching each environment branch.                                                                                         |
| `BETTER_AUTH_SECRET`       | Production / Preview (distinct) | Server-only (Secret)    | Distinct 32+ byte secrets (`openssl rand -base64 32`) per environment.                                                                                      |
| `BETTER_AUTH_URL`          | Production                      | Server-only             | Canonical origin matching `NEXT_PUBLIC_SITE_URL`; omit in Preview so `https://$VERCEL_URL` applies automatically.                                           |
| `RESEND_API_KEY`           | Production & Preview            | Server-only (Secret)    | Resend API key.                                                                                                                                             |
| `EMAIL_FROM`               | Production & Preview            | Server-only             | Verified custom domain sender in Production (for example `Stim Solutions <hello@yourdomain.com>`); `onboarding@resend.dev` before verification.             |
| `ADMIN_NOTIFICATION_EMAIL` | Production & Preview            | Server-only             | Agency inbox in Production; test inbox in Preview.                                                                                                          |
| `CLOUDINARY_CLOUD_NAME`    | Production & Preview            | Build & Server          | Target Cloudinary cloud name (**`next build` throws if missing**).                                                                                          |
| `CLOUDINARY_API_KEY`       | Production & Preview            | Server-only             | Cloudinary API key matching `CLOUDINARY_CLOUD_NAME`.                                                                                                        |
| `CLOUDINARY_API_SECRET`    | Production & Preview            | Server-only (Secret)    | Cloudinary API secret.                                                                                                                                      |

_(Do not set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, or `EMAIL_TRANSPORT` in Vercel.)_

---

## 5. Resend Domain Verification & Email Diagnostics `[Manual step]`

1. Before verifying your domain in Resend, `onboarding@resend.dev` can only send to the Resend account owner's email address — visitor confirmations and team invitations to other addresses fail. (While unverified, admins can still invite teammates in `/admin/users` and copy the generated one-time link manually.)
2. In **Resend → Domains**:
   - Add your sending domain (`yourdomain.com` or `mail.yourdomain.com`).
   - Publish the DKIM (`TXT`), SPF (`TXT`/`MX`), and DMARC (`TXT`) DNS records at your registrar.
   - Wait for **Verified** status, update `EMAIL_FROM` in Vercel Production, and redeploy.
3. Verify delivery cleanly inside **`/admin/settings` → Transactional Email Diagnostics** using **Send test email** (`sendTestEmailAction`). Confirm the sender warning banner disappears once `EMAIL_FROM` uses your verified domain.

---

## 6. Cloudinary Configuration Check `[Manual step]`

Confirm in **Cloudinary Console**:

1. Cloud name matches `CLOUDINARY_CLOUD_NAME` across Preview and Production.
2. Key pair (`CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`) permits Admin API asset inspection (`cloudinary.api.resource`) and deletion (`cloudinary.uploader.destroy`).
3. Folders `stim-portfolio` and `stim-test` (`ALLOWED_MEDIA_FOLDERS` in `src/lib/media/cloudinary.ts`) are usable via server-signed uploads (`/api/media/sign`); no unsigned preset is required.
4. App limits enforced server-side: images (`jpg, jpeg, png, webp, avif`, `<= 10 MB`), videos (`mp4, mov, webm`, `<= 100 MB`), and raw captions (`vtt, srt`, `<= 2 MB`).

---

## 7. Post-Deploy Smoke Test Checklist `[Manual step]`

Run right after deploying to Preview or Production:

1. **Public site**: Load `/`, `/projects`, `/privacy`, `/terms` cleanly without console or CSP errors.
2. **Health check**: `GET /api/health` returns `200` with `{ "ok": true, "database": "connected" }`.
3. **Crawl protection**: `GET /robots.txt` returns `Disallow: /` and `GET /sitemap.xml` returns an empty `<urlset>` while `ALLOW_INDEXING=false` or on `*.vercel.app`. Confirm security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) and no `X-Powered-By`.
4. **Auth & RBAC**: Unauthenticated `GET /admin` redirects to `/login`; `GET /api/leads/export` and `POST /api/media/sign` return `401`. Sign in at `/login`; confirm `/api/auth/sign-up/email` rejects registration.
5. **Media & Projects**: Upload one test image and video in `/admin/media`, attach to a draft project in `/admin/projects`, verify `/projects/[slug]?preview=1` works signed in and returns `404` signed out, then publish or delete the test record.
6. **Start a Project & Lead Inbox**: Open the **Start a Project** modal from `/#contact`, the navbar, or `/#start-project`, submit a test enquiry with company + project type chips, verify the lead appears in `/admin/leads`, confirm `email_deliveries` shows `sent`, test formula-safe CSV export, and confirm rapid repeated POSTs to `/api/contact` trigger `429`.

---

## 8. Connecting a Custom Domain & Enabling Search Indexing `[Manual step]`

1. Add your apex and `www` domains in **Vercel → Project Settings → Domains** and configure registrar DNS records until SSL is active.
2. Complete **Resend Domain Verification** (Section 5) and all launch items in `docs/CONTENT-TODO.md`.
3. Update Production environment variables in Vercel:
   - `NEXT_PUBLIC_SITE_URL=https://www.yourdomain.com`
   - `BETTER_AUTH_URL=https://www.yourdomain.com`
   - `EMAIL_FROM=Stim Solutions <hello@yourdomain.com>`
   - `ALLOW_INDEXING=true`
4. Trigger a **Production Redeploy** in Vercel (`NEXT_PUBLIC_*` and build-time headers require a fresh build) and confirm `/robots.txt` (`Allow: /`, `Disallow: /admin`) and `/sitemap.xml`.

---

## 9. Rollback, Neon Snapshots, and Secret Rotation `[Manual step]`

- **App rollback**: In **Vercel → Deployments**, promote the previous healthy Production deployment.
- **Neon snapshots**: Before running any `db:migrate -- --confirm-production` on Production, create a snapshot branch (`pre-release-YYYY-MM-DD`) in the Neon console so you can revert schema changes quickly.
- **Secret rotation**:
  - `BETTER_AUTH_SECRET`: rotate key in Vercel and redeploy (invalidates active sessions and pending contact tokens).
  - `DATABASE_URL` / `DATABASE_URL_UNPOOLED`: rotate Neon role credentials in Neon Console, update Vercel, and redeploy.
  - `RESEND_API_KEY`: issue new key, update Vercel, redeploy, then revoke old key.
  - `CLOUDINARY_API_SECRET`: regenerate in Cloudinary Console, update Vercel, and redeploy.
  - Staff passwords & sessions: rotate via `/admin/account` (**Security** page).
