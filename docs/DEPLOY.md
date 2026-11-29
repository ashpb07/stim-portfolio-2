# Deployment Runbook (`docs/DEPLOY.md`)

This document describes how to deploy **Stim Solutions** to **Vercel** (Singapore region `sin1`, configured in `vercel.json`) with **Neon PostgreSQL**, **Resend**, and **Cloudinary**.

---

## 1. Safety Principles

- **Builds never mutate data**: `npm run build` runs `next build` only. It never executes `db:migrate`, `db:seed`, or `db:create-admin`.
- **Separate database branches**:
  - **Dev / Preview**: Use your Neon development/preview branch (`ep-misty-field-bib3mfvi` or dedicated preview branches).
  - **Production**: Create a dedicated Neon production branch (`main` / `production`) and never point Preview or local `.env.local` at it.
- **Preview URL origin safety**: `src/lib/auth/auth.ts` (`getTrustedOrigins`) derives allowed origins exclusively from `NEXT_PUBLIC_SITE_URL`, `BETTER_AUTH_URL`, and Vercel's exact deployment variables (`VERCEL_URL`, `VERCEL_BRANCH_URL`, `VERCEL_PROJECT_PRODUCTION_URL`). Arbitrary wildcard origins (`*`, `*.vercel.app`) are never trusted.

---

## 2. Vercel Project Setup

1. Import the GitHub repository into Vercel.
2. Confirm `vercel.json` pins `"regions": ["sin1"]` (matching Neon `ap-southeast-1`) and Node.js `22.x` (`.nvmrc` and `package.json` `engines.node`).
3. Leave Build Command as `npm run build` and Install Command as `npm ci`.

---

## 3. Environment Variables (Preview vs Production)

Configure these variables in **Vercel Project Settings -> Environment Variables**, scoped separately for **Preview** and **Production**:

| Variable                   | Preview Scope                     | Production Scope                 | Notes                                             |
| -------------------------- | --------------------------------- | -------------------------------- | ------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Preview URL or staging URL        | `https://www.stimsolutions.com`  | Canonical URL, sitemap, metadata                  |
| `DATABASE_URL`             | Dev/Preview Neon `-pooler` URL    | Prod Neon `-pooler` URL          | App runtime & transactions (`Pool`)               |
| `DATABASE_URL_UNPOOLED`    | Dev/Preview Neon direct URL       | Prod Neon direct URL             | Migrations only (`drizzle-kit` / `db:migrate`)    |
| `BETTER_AUTH_SECRET`       | Preview 32+ char secret           | Distinct Prod 32+ char secret    | Generate with `openssl rand -base64 32`           |
| `BETTER_AUTH_URL`          | Omit or set per preview origin    | `https://www.stimsolutions.com`  | Falls back to `https://$VERCEL_URL` on previews   |
| `ADMIN_NAME`               | Dev admin name                    | Prod admin name                  | Used only by `npm run db:create-admin`            |
| `ADMIN_EMAIL`              | Dev admin email                   | Prod admin email                 | Used only by `npm run db:create-admin`            |
| `ADMIN_PASSWORD`           | Dev admin password                | Strong Prod password (12+ chars) | Remove or rotate after first bootstrap if desired |
| `RESEND_API_KEY`           | Resend API key                    | Resend API key                   | Scoped to sending domain                          |
| `EMAIL_FROM`               | `onboarding@resend.dev` (sandbox) | `hello@stimsolutions.com`        | Requires verified Resend domain in production     |
| `ADMIN_NOTIFICATION_EMAIL` | Dev test inbox                    | Production agency inbox          | Receives contact lead notifications               |
| `CLOUDINARY_CLOUD_NAME`    | Cloudinary cloud name             | Cloudinary cloud name            | Must match API key/secret cloud                   |
| `CLOUDINARY_API_KEY`       | Cloudinary API key                | Cloudinary API key               | Server signing & Admin API                        |
| `CLOUDINARY_API_SECRET`    | Cloudinary API secret             | Cloudinary API secret            | Server-only, never expose with `NEXT_PUBLIC_`     |

---

## 4. Production Database Bootstrap (First Deploy)

Run these commands **once** from a trusted local shell with production credentials exported (or via `vercel env pull .env.production.local --environment=production`, deleting the temporary file immediately afterward):

```bash
# 1. Apply Drizzle SQL migrations against DATABASE_URL_UNPOOLED
npm run db:migrate

# 2. Seed initial site_settings, published services, and draft placeholders (idempotent)
npm run db:seed

# 3. Create the initial production admin user from ADMIN_* (idempotent)
npm run db:create-admin
```

For subsequent schema releases:

1. Run `npm run db:migrate` against the production Neon branch **before** or **during** release rollout.
2. Never re-run destructive resets on production.

---

## 5. Resend Domain Verification

- Before domain verification, Resend restricts `onboarding@resend.dev` to sending only to your Resend account owner address, and rejects unverified sender domains (e.g. `gmail.com`).
- In **Resend -> Domains**:
  1. Add your sending domain (e.g. `stimsolutions.com` or `mail.stimsolutions.com`).
  2. Add the provided DKIM (`TXT`) and SPF (`MX`/`TXT`) DNS records at your DNS provider.
  3. Wait for `Verified` status, then set `EMAIL_FROM=Stim Solutions <hello@stimsolutions.com>` in Vercel Production env.

---

## 6. Custom Domain & CSP Verification

1. Add your custom domain (e.g. `www.stimsolutions.com`) in **Vercel -> Domains** and configure DNS records (`CNAME` / `A`).
2. Update `NEXT_PUBLIC_SITE_URL` and `BETTER_AUTH_URL` to the exact canonical `https://` origin and redeploy.
3. Verify `/robots.txt`, `/sitemap.xml`, `/api/health`, `/login`, and browser console for zero CSP violations.
4. Review and finalize the draft `/privacy` and `/terms` pages before public launch.

---

## 7. Backups & Rollback

- **Application rollback**: In **Vercel -> Deployments**, click **Promote to Production** on the previous known-good deployment.
- **Database backups & point-in-time recovery**: Neon automatically maintains WAL history (restore window depends on your Neon plan). Before any risky migration, create a manual Neon snapshot/branch from the Neon console so you can restore or branch back in seconds.
