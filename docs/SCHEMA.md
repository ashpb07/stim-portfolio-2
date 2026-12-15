# Database Schema (`docs/SCHEMA.md`)

Stim Solutions uses **PostgreSQL on Neon** accessed through **Drizzle ORM**.

## Driver & Connection Strategy

- **Application runtime (`src/db/index.ts`)**: Uses `Pool` from `@neondatabase/serverless` with `drizzle-orm/neon-serverless` (WebSocket driver) connected to the **pooled** `DATABASE_URL`. This supports full interactive ACID transactions (`db.transaction(...)`) in serverless functions on Vercel.
- **Migrations (`drizzle.config.ts`, `src/db/migrate.ts`)**: Uses the **direct/unpooled** `DATABASE_URL_UNPOOLED` so DDL statements and advisory locks bypass PgBouncer transaction pooling.
- **Migration SQL**: Generated into `drizzle/` via `npm run db:generate` and applied via `npm run db:migrate`.

---

## Tables Overview

### 1. Authentication & Access (`Better Auth` + Invitations)

| Table          | Purpose                                     | Key Constraints & Indexes                                                                                                                                                                                |
| -------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`         | Staff accounts (`admin`, `editor`)          | PK `id`; unique `email`; `CHECK (role IN ('admin', 'editor'))`; `disabled` + `banned` flags; indexes on `role`, `disabled`                                                                               |
| `session`      | Database-backed auth sessions               | PK `id`; unique `token`; FK `user_id -> user.id` (`ON DELETE CASCADE`); indexes on `user_id`, `expires_at`                                                                                               |
| `account`      | Credential/password storage for Better Auth | PK `id`; FK `user_id -> user.id` (`ON DELETE CASCADE`); index on `user_id`                                                                                                                               |
| `verification` | Password reset / verification tokens        | PK `id`; index on `identifier`                                                                                                                                                                           |
| `invitations`  | Single-use expiring admin-issued invites    | PK `id` (uuid); unique `token_hash` (SHA-256 hex, raw token never stored); FK `invited_by_id -> user.id` (`ON DELETE SET NULL`); `CHECK (role IN ('admin', 'editor'))`; indexes on `email`, `expires_at` |

### 2. Media Library

| Table   | Purpose                                      | Key Constraints & Indexes                                                                                                                                                                                                                                                                                                                                                      |
| ------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `media` | Cloudinary-backed image/video/caption assets | PK `id` (uuid); unique `public_id`; `CHECK (resource_type IN ('image', 'video', 'raw'))`; `CHECK (bytes >= 0)`; stores `url`, `secure_url`, `format`, `bytes`, `width`, `height`, `duration`, `poster_url`, `alt_text`, `caption`, `captions_url`, `folder`, FK `uploaded_by_id -> user.id` (`ON DELETE SET NULL`); indexes on `resource_type`, `uploaded_by_id`, `created_at` |

### 3. Portfolio & Marketing Content

All content tables share `status` (`'draft' | 'published'` with `CHECK`), `sort_order` (`>= 0` with `CHECK`), `created_at`, and `updated_at`, plus composite `(status, sort_order)` indexes.

| Table              | Purpose                                                                | Key Constraints & Indexes                                                                                                                                                                                                                                                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `projects`         | Case studies & portfolio projects                                      | PK `id` (uuid); unique `slug`; `deliverables` JSONB array; `featured` boolean; `published_at`                                                                                                                                                                                                                                                                                   |
| `project_media`    | Ordered media attachments for projects (`c1a`, `c1b`, `c2`, `gallery`) | PK `id` (uuid); FK `project_id -> projects.id` (`ON DELETE CASCADE`); nullable FK `media_id -> media.id` (`ON DELETE SET NULL`); `CHECK (slot IN ('c1a', 'c1b', 'c2', 'gallery'))`; `CHECK (media_id IS NOT NULL OR fallback_url IS NOT NULL)`                                                                                                                                  |
| `services`         | Agency service offerings                                               | PK `id` (uuid); unique `slug`; `number_label`, `name`, `description`, `tags` (`text[]`, `CHECK (cardinality(tags) <= 8)`)                                                                                                                                                                                                                                                       |
| `service_media`    | Ordered Cloudinary image previews for services                         | PK `id` (uuid); FK `service_id -> services.id` (`ON DELETE CASCADE`); FK `media_id -> media.id` (`ON DELETE CASCADE`); `UNIQUE (service_id, media_id)`; `alt_text`, `sort_order` (`CHECK >= 0`); indexes `(service_id, sort_order)`, `media_id`                                                                                                                                 |
| `process_steps`    | Project timeline ("How the work gets done") steps                      | PK `id` (uuid); `title`, `phase_label`, `week_start`, `week_end`, `icon`, `sort_order`, `status`; `CHECK (week_start >= 1 AND week_end <= 12 AND week_start <= week_end)`; index `(status, sort_order)`                                                                                                                                                                         |
| `pricing_plans`    | Tiered pricing packages                                                | PK `id` (uuid); unique `slug`; `price`, `billing_period`, optional `caption_text`, `price_amount`, `alt_price_text`, `alt_period_text`, `alt_caption_text`, `alt_price_amount` (`CHECK >= 0` when set), `featured`, `cta_label`                                                                                                                                                 |
| `pricing_features` | Ordered bullet items per pricing plan                                  | PK `id` (uuid); FK `plan_id -> pricing_plans.id` (`ON DELETE CASCADE`); index on `(plan_id, sort_order)`                                                                                                                                                                                                                                                                        |
| `team_members`     | Agency team profiles                                                   | PK `id` (uuid); unique `slug`; nullable FK `avatar_media_id -> media.id` (`ON DELETE SET NULL`)                                                                                                                                                                                                                                                                                 |
| `testimonials`     | Client testimonials (seeded empty by default)                          | PK `id` (uuid); unique `slug`; nullable FK `avatar_media_id -> media.id` (`ON DELETE SET NULL`)                                                                                                                                                                                                                                                                                 |
| `hero_stats`       | Hero statistics counters                                               | PK `id` (uuid); unique `slug`; `value`, `label`                                                                                                                                                                                                                                                                                                                                 |
| `site_settings`    | Singleton configuration (`id = 1`)                                     | PK `id` (`CHECK (id = 1)`); company copy, hero/about copy, contact details, `pricing_option_primary_label`, `pricing_option_alt_label` (optional), `social_links` JSONB, `footer_links` JSONB, `marquee_media` JSONB, `decorative_images` JSONB, `section_visibility` JSONB (`NOT NULL DEFAULT '{}'`, missing key means visible), SEO defaults, `og_image_media_id -> media.id` |

### 4. Leads, Email & Operations

| Table              | Purpose                                                 | Key Constraints & Indexes                                                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `leads`            | Contact form submissions                                | PK `id` (uuid); `CHECK (status IN ('new', 'contacted', 'qualified', 'closed', 'spam'))`; indexes on `status`, `created_at`, `email`                                                                                                           |
| `lead_notes`       | Internal notes on leads                                 | PK `id` (uuid); FK `lead_id -> leads.id` (`ON DELETE CASCADE`); FK `author_id -> user.id` (`ON DELETE SET NULL`); index on `lead_id`                                                                                                          |
| `rate_limits`      | Atomic database-backed sliding/fixed window rate limits | PK `key`; `CHECK (count >= 0)`; `window_start`, `expires_at`; index on `expires_at`                                                                                                                                                           |
| `email_deliveries` | Outbound Resend email delivery tracking & retry history | PK `id` (uuid); `CHECK (kind IN ('lead_admin', 'lead_confirmation', 'password_reset', 'invitation'))`; `CHECK (status IN ('pending', 'sent', 'failed', 'skipped'))`; `CHECK (attempts >= 1)`; FK `lead_id -> leads.id` (`ON DELETE SET NULL`) |
| `audit_logs`       | Immutable security & CMS audit trail                    | PK `id` (uuid); FK `actor_id -> user.id` (`ON DELETE SET NULL`); `action`, `entity_type`, `entity_id`, `details` JSONB; indexes on `actor_id`, `(entity_type, entity_id)`, `action`, `created_at`                                             |

---

## Seeding Policy (`src/db/seed.ts`)

- **Idempotent**: Uses `ON CONFLICT DO NOTHING` (and child inserts only execute when parent row insertion returns a newly created row), so re-running `npm run db:seed` never overwrites or duplicates subsequent admin edits.
- **Unconfirmed placeholder safety**:
  - `projects`, `pricing_plans`, `team_members`, and `hero_stats` from Phase 1 are seeded as **`draft`**.
  - `testimonials` is seeded with **0 rows** (no unconfirmed quotes exist).
  - `services` (core agency capabilities) and `site_settings` (with empty `social_links`) are seeded so the homepage remains intact without placeholder `#` social links or unverified claims.
