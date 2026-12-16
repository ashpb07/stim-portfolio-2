# Vercel & Production Deployment Runbook (`docs/DEPLOY.md`)

Complete guide for deploying **Stim Solutions** cleanly to **Vercel** (region `sin1`), backed by **Neon PostgreSQL**, **Cloudinary**, and **Resend**.

---

## 1. Create Separate Neon Database Branches (Dev / Preview vs Production)

Never share a database between Preview deployments, local development, and Production.

1. Open your Neon project (`ap-southeast-1`, matching Vercel `sin1`).
2. Keep your existing development/preview branch (`ep-misty-field-bib3mfvi`) exclusively for local development and Vercel **Preview** deployments.
3. Create a dedicated **Production** branch in Neon (for example `production` branched empty/schema-clean from root, or reset to empty schema before running migrations):
   - Copy **Connection string 1 (Pooled / `-pooler`)** → `DATABASE_URL`
   - Copy **Connection string 2 (Direct / unpooled)** → `DATABASE_URL_UNPOOLED`
4. Store both production URLs strictly in **Vercel → Environment Variables (Production scope only)** — never paste them into `.env.local`.

---

## 2. Run Migrations, Seed, and First Admin Against Production (Manual CLI Only)

`npm run build` runs `next build` only — **the Vercel build never runs migrations, seeds, or admin creation**.

To prevent accidental writes to production, `db:migrate`, `db:seed`, and `admin:create` (`db:create-admin`) always load `.env.local` by default, print the target hostname (never credentials), and **refuse to execute against a production or non-`.env.local` database host unless you pass `--confirm-production`**.

Run these **three commands once** from your local machine against your production Neon URLs (in a temporary shell session, without writing production secrets to `.env.local`):

```bash
# PowerShell example — sets env variables for this terminal session only
$env:DATABASE_URL="postgresql://<prod-pooled-user>:<prod-pass>@<prod-pooler-host>/neondb?sslmode=require"
$env:DATABASE_URL_UNPOOLED="postgresql://<prod-direct-user>:<prod-pass>@<prod-direct-host>/neondb?sslmode=require"
$env:ADMIN_NAME="Stim Admin"
$env:ADMIN_EMAIL="admin@yourdomain.com"
$env:ADMIN_PASSWORD="<strong-12+-char-password>"

# 1. Apply Drizzle SQL migrations FIRST, BEFORE deploying the new application code
# (uses DATABASE_URL_UNPOOLED; includes drizzle/0005_add_section_visibility.sql and
# drizzle/0006_add_lead_company.sql).
# IMPORTANT: site_settings.section_visibility and leads.company are queried by the app,
# so you MUST run this migration on production from your computer first, THEN deploy.
npm run db:migrate -- --confirm-production

# Exact production upgrade order for existing deployments:
#   1) Run `npm run db:migrate -- --confirm-production` from your computer first.
#   2) Deploy the updated code to Vercel only after the migration succeeds.

# 2. Seed baseline site_settings, published services, and draft placeholders (idempotent)
npm run db:seed -- --confirm-production

# 3. Create or activate the first admin user cleanly (idempotent)
npm run admin:create -- --confirm-production
```

_(Note: verify each command prints `[...] Target database host: <your-prod-neon-host>` before continuing. Clear the shell variables or close the terminal afterward.)_

---

## 3. Import Repository in Vercel Dashboard

1. Go to **Vercel → Add New… → Project** and import **`ashpb07/stim-portfolio-2`**.
2. Confirm build & runtime settings:
   - **Framework Preset**: `Next.js`
   - **Root Directory**: `./`
   - **Node.js Version**: `22.x` (auto-detected from `.nvmrc` and `package.json` `engines.node`)
   - **Install Command**: `npm ci`
   - **Build Command**: `npm run build`
   - **Region**: `sin1` (configured in `vercel.json`)
3. Choose the **Production Branch** using Section 6 of the branch plan (either merge `feat/fullstack` into `main` first via PR, or temporarily set `feat/fullstack` as the Production Branch in **Settings → Environments → Production → Branch Tracking**).

---

## 4. Vercel Environment Variables Table

Add these in **Vercel Project → Settings → Environment Variables**. **Production** and **Preview** MUST use separate Neon DB branches and distinct `BETTER_AUTH_SECRET` values.

| Variable                   | Scope                           | Visibility                   | Value Source / Exact Rule                                                                                                                                |
| -------------------------- | ------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Production                      | Public (`NEXT_PUBLIC_`)      | Initially `https://<your-prod>.vercel.app`, then `https://www.yourdomain.com` after adding custom domain. Omit in Preview so `$VERCEL_URL` applies.      |
| `ALLOW_INDEXING`           | Production & Preview            | Server-only                  | Set **`false`** in both Preview and Production initially. Flip to **`true`** in Production **only after** connecting custom domain & confirming content. |
| `DATABASE_URL`             | Production / Preview (distinct) | Server-only (Secret)         | Neon **Pooled** (`-pooler`) URL. Preview → dev/preview Neon branch; Production → prod Neon branch.                                                       |
| `DATABASE_URL_UNPOOLED`    | Production / Preview (distinct) | Server-only (Secret)         | Neon **Direct** URL (matching each branch above).                                                                                                        |
| `BETTER_AUTH_SECRET`       | Production / Preview (distinct) | Server-only (Secret)         | Generate **two separate** keys via `openssl rand -base64 32` — one for Preview, one for Production.                                                      |
| `BETTER_AUTH_URL`          | Production                      | Server-only                  | Match `NEXT_PUBLIC_SITE_URL` (`https://www.yourdomain.com`). Omit in Preview so Better Auth resolves `https://$VERCEL_URL` per preview deploy.           |
| `RESEND_API_KEY`           | Production & Preview            | Server-only (Secret)         | API key from Resend Dashboard.                                                                                                                           |
| `EMAIL_FROM`               | Production / Preview            | Server-only                  | Before custom domain: `onboarding@resend.dev`. Production after DNS verification: `Stim Solutions <hello@yourdomain.com>`.                               |
| `ADMIN_NOTIFICATION_EMAIL` | Production / Preview            | Server-only                  | Agency inbox for lead alerts in Production; personal/test inbox in Preview.                                                                              |
| `CLOUDINARY_CLOUD_NAME`    | Production & Preview            | Build & Server (Public name) | **`h2etbhww`** (must match across environments; **`next build` fails fast if missing**).                                                                 |
| `CLOUDINARY_API_KEY`       | Production & Preview            | Server-only                  | Cloudinary API Key matching cloud `h2etbhww`.                                                                                                            |
| `CLOUDINARY_API_SECRET`    | Production & Preview            | Server-only (Secret)         | Cloudinary API Secret matching cloud `h2etbhww`.                                                                                                         |

_(Do NOT set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, or `EMAIL_TRANSPORT` in Vercel — those are CLI-only / non-prod helpers.)_

---

## 5. Resend Domain Verification

- Before verifying your domain, Resend limits `onboarding@resend.dev` to sending only to the Resend account owner's email address, and unverified domains (`gmail.com`, unverified custom domains) fail or land in spam.
- Steps in **Resend → Domains**:
  1. Click **Add Domain** (`yourdomain.com` or `mail.yourdomain.com`).
  2. Add the **DKIM (`TXT`)**, **SPF (`TXT`/`MX`)**, and optional **DMARC (`TXT`)** DNS records at your DNS registrar.
  3. Wait for status **Verified**, update `EMAIL_FROM` in Vercel Production env (`Stim Solutions <hello@yourdomain.com>`), and redeploy.

---

## 6. Cloudinary Production Checklist

Confirm in **Cloudinary Console** (`h2etbhww`):

1. **Cloud Name**: `h2etbhww` matches `CLOUDINARY_CLOUD_NAME`.
2. **API Key Role**: key pair used by `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` has Admin API permissions required for signed upload verification (`cloudinary.api.resource`) and media deletion (`cloudinary.uploader.destroy`).
3. **Upload Folders**: media uploads allow folders `stim-portfolio` and `stim-test` (`ALLOWED_MEDIA_FOLDERS` in `src/lib/media/cloudinary.ts`). No unsigned upload preset is required because uploads are server-signed (`/api/media/sign`).
4. **Allowed Formats**: app enforces `jpg, jpeg, png, webp, avif` (max `10 MB` images), `mp4, mov, webm` (max `100 MB` video), and `vtt, srt` (max `2 MB` raw captions). Optionally lock the same formats in Cloudinary upload moderation/settings.

---

## 7. Post-Deploy Smoke Test Checklist

Run right after your first Vercel deployment:

1. **Public pages**: `/` (all published sections, zero broken images/GIFs, zero console or CSP errors), `/projects`, `/privacy`, `/terms`.
2. **Health check**: `GET /api/health` → `200 { "ok": true, "database": "connected" }`.
3. **Indexing & headers**:
   - `GET /robots.txt` → returns `Disallow: /` (while `ALLOW_INDEXING=false` or `*.vercel.app`).
   - `GET /sitemap.xml` → empty `<urlset>` until indexing is enabled.
   - Response headers include `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and no `X-Powered-By`.
4. **Admin protection**: unauthenticated `GET /admin` redirects to `/login`; `GET /api/leads/export` and `POST /api/media/sign` return `401`.
5. **Authentication**: sign in at `/login` with bootstrapped admin credentials; confirm session persists; verify public `/api/auth/sign-up/email` rejects registration.
6. **Media upload + Project publish**: in `/admin/media`, upload one test image (`< 10 MB`) and one short MP4 video (`< 100 MB`), verify HTTPS `res.cloudinary.com/h2etbhww/...` URLs and video playback, attach to a draft project in `/admin/projects`, verify `/projects/[slug]?preview=1` when logged in vs `404` when signed out, publish, verify on `/`, then revert or delete test item cleanly.
7. **Contact form & email & rate limits**: submit `/#contact` form cleanly, verify lead appears in `/admin/leads`, confirm `email_deliveries` shows `sent` (to admin & submitter after Resend domain verification), export CSV, and verify repeated rapid POSTs to `/api/contact` eventually trigger `429`.

---

## 8. Connecting Your Custom Domain & Enabling Indexing

1. In **Vercel → Project Settings → Domains**, add `yourdomain.com` and `www.yourdomain.com` (choose one canonical primary host).
2. Point DNS records (`A` / `CNAME` shown by Vercel) and wait for SSL provisioning (`https://`).
3. Complete **Resend Domain Verification** (Section 5).
4. In **Vercel → Environment Variables (Production)**:
   - Update `NEXT_PUBLIC_SITE_URL=https://www.yourdomain.com`
   - Update `BETTER_AUTH_URL=https://www.yourdomain.com`
   - Update `EMAIL_FROM=Stim Solutions <hello@yourdomain.com>`
   - Set **`ALLOW_INDEXING=true`** (only after completing `docs/CONTENT-TODO.md`!).
5. Trigger a fresh **Production Redeploy** in Vercel so build headers (`next.config.ts` `X-Robots-Tag`) and runtime metadata/sitemap reflect `ALLOW_INDEXING=true`, then verify `/robots.txt` (`Allow: /`, `Disallow: /admin`) and `/sitemap.xml`.

---

## 9. Rollback, Neon Backups, and Secret Rotation

- **Instant App Rollback**: In **Vercel → Deployments**, open the previous healthy Production deployment and click **Promote to Production**.
- **Neon Backup & Restore Window**:
  - Neon **Free Plan** retains short WAL point-in-time history (typically 24 hours / up to your plan's limit). Before running any schema migration (`db:migrate`), create a manual Neon snapshot branch (`pre-release-YYYY-MM-DD`) in the Neon console so you can restore or swap connection strings immediately if needed.
- **Secret Rotation**:
  - `BETTER_AUTH_SECRET`: generate a new 32+ byte secret, update Vercel env, and redeploy (invalidates active sessions and pending form tokens — admins simply log in again).
  - Neon `DATABASE_URL` / `DATABASE_URL_UNPOOLED`: reset role password in Neon Console, update both Vercel env vars, and redeploy.
  - `RESEND_API_KEY`: create new key in Resend, update Vercel env, redeploy, then revoke old key.
  - `CLOUDINARY_API_SECRET`: regenerate API key/secret in Cloudinary, update Vercel env, redeploy.
  - Admin passwords: rotate via `/admin/account` (`Change Password` + `Sign Out All Other Sessions`).

---

## 10. Git Branch Plan for Vercel (`main` vs `feat/fullstack`)

Currently `main` contains the initial commit (`4127f5a`, earlier static frontend) and `feat/fullstack` is `44+` commits ahead with the full-stack Next.js app. Zero commits have been added to `main` since branching (`git merge-base main feat/fullstack` = `4127f5a`), so merging is a clean fast-forward with **zero merge conflicts** (3 legacy files were intentionally deleted on `feat/fullstack`: `public/favicon.svg`, `src/components/public/Magnet.tsx`, `src/components/public/Penguin.tsx`).

- **Option A (Recommended): Open PR `feat/fullstack -> main` and merge after review**
  - Let Vercel deploy `feat/fullstack` as a Preview deployment first, run the smoke test checklist against Preview, then open a PR into `main` on GitHub and merge cleanly.
  - **Why recommended**: Keeps `main` aligned with Vercel's default Production Branch so future PRs, CI workflows, and contributors follow standard Gitflow without branch-tracking drift.
- **Option B: Set `feat/fullstack` as Vercel Production Branch temporarily**
  - In Vercel **Settings → Environments → Production → Branch Tracking**, change Production Branch from `main` to `feat/fullstack` if you want immediate production deploys before merging `main`. Switch back to `main` right after merging the PR.
