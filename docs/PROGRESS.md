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

### Hero WebGL Fluid Dye Hover Effect (Blue Palette)

- **Done**:
  - Replaced all earlier headline hover effects (`WaterLetterText`, `.hero-water-*`, `tests/unit/water-letter-text.test.tsx`) with a client-only lazy-loaded WebGL2/WebGL1 stable-fluids dye simulation (`src/lib/fluid/config.ts`, `shaders.ts`, `engine.ts`, `text-mask.ts`, `src/components/public/FluidHeadline.tsx`, `FluidCanvasLayer.tsx`, integrated into `src/sections/Hero.tsx`).
  - Adapted from Pavel Dobryakov's MIT-licensed `WebGL-Fluid-Simulation` (license notice in `src/lib/fluid/shaders.ts`) with an anti-aliased DOM-aligned `Range` + `alphabetic` baseline text mask (`text-mask.ts`) rebuilt on resize, font load, and breakpoint changes.
  - Switched to a monochromatic **blue-only** palette (`BlueFluidPaletteConfig`, `hueRange: [205, 225]` deg) derived at runtime from the CSS `--accent` (`#0071e3`) variable, removing all hue-cycling code:
    - Deep navy-blue (`~#04244e` / `[0.016, 0.142, 0.304]`) for swirl troughs and outer curl borders
    - Main accent blue (`#0071e3` / `[0.0, 0.443, 0.890]`) for the dye body
    - Lighter sky blue (`~#49a8fa` / `[0.286, 0.659, 0.980]`) for flowing bands
    - Near-white blue (`~#d7edff` / `[0.843, 0.929, 1.0]`) for thin bright curl edges & highlights
  - Soft-clamps dye density in `SPLAT_SHADER` (`clamp(base + splat * (1 - 0.65 * base))`) and blends over the white-to-grey DOM gradient via dye density alpha so thin areas transition seamlessly without washing out.
  - CSS fallback highlight (`.hero-fluid-css-fallback`) also uses `--accent` blue only. Pauses off-screen / hidden tabs, caps DPR at 2, scales below `45 fps`, stops when idle, and disables on `(hover: none)` and `(prefers-reduced-motion: reduce)`.
- **Verified**:
  - `typecheck`, `lint`, `format:check`, `vitest` (`8` files, `35/35` tests with `--fileParallelism=false`), `build`, and `test:e2e` (`7/7` against `next start`, zero console errors).
  - Rendered pixel hue audit on `mid-swirl-1440.png`: `120,119` chromatic pixels sampled inside the heading measured **`204.7°` to `220.0°`** with **`0` non-blue pixels**.
  - Screenshots verified at `1440px` (before hover, mid-swirl, after fade-out) and `360px`.

### Services Hover & Focus Glowing Band (`#services`)

- **Done**:
  - Extended `services` schema (`src/db/schema.ts`, migration `drizzle/0001_add_service_tags_and_media.sql`, `docs/SCHEMA.md`) with `tags` (`text[]`, `CHECK (cardinality(tags) <= 8)`) and `service_media` (`service_id -> services.id ON DELETE CASCADE`, `media_id -> media.id NOT NULL ON DELETE CASCADE`, `UNIQUE (service_id, media_id)`, `alt_text`, `sort_order >= 0`).
  - Applied migration to dev Neon (`ep-misty-field-bib3mfvi`) via `npm run db:migrate`; updated `src/db/seed.ts` to keep `tags: []` and zero `service_media` rows idempotently across consecutive runs.
  - Enforced tag rules in Zod (`src/lib/validation/cms.ts`: trimmed, 1–40 chars, max 8, plain text, no case-insensitive duplicates) and image-only `media.resourceType === 'image'` checks in `saveServiceAction` (`src/app/admin/actions/content.ts`) plus usage warnings (`Service preview image: <name>`) in `getMediaUsageSummary` (`src/lib/media/cloudinary.ts`).
  - Updated `/admin/content` (`src/app/admin/content/page.tsx`, `src/components/admin/ContentCmsClient.tsx`) Services editor to manage tags and attach, order, alt-text-edit (with empty-alt warning when both override and media alt text are empty), and remove Cloudinary image previews.
  - Updated `src/lib/services/public-content.ts` (`PublicService.tags`, `PublicService.previewMedia` with override-first alt fallback) and built interactive Services band (`src/sections/Services.tsx`, `src/styles/globals.css`) with 450ms `cubic-bezier(0.22, 1, 0.36, 1)` height expansion, `--accent`-derived blue gradient + pure-CSS drifting crescent orb, title left-to-right underline + outer-arrow-to-badge handoff, lazy Cloudinary `next/image` preview (`110×75`, preloaded only on first hover/focus/tap, 1.2s multi-image crossfade), 60ms staggered blurred tag pills (screen-reader readable even collapsed, omitted cleanly when empty), keyboard focus parity (`aria-expanded`, `<button>`), mobile/touch accordion (`(hover: none)` or `< 768px`), and `prefers-reduced-motion` simplification.
- **Content Remaining**:
  - All 5 seeded published services (`Web Design & Development`, `UI / UX Design`, `Mobile Applications`, `Branding & Identity`, `AI & Automation`) have empty `tags` and zero `service_media` previews until added in `/admin/content`.
- **Verified**:
  - `typecheck`, `lint`, `format:check`, Vitest (`9` files, `43/43` tests), `build`, Playwright E2E (`8/8`), and screenshots (`1440px` idle/hover/mid-transition + `360px` expanded).

### Project Timeline Section & Hero Cleanup (`#process`)

- **Done**:
  - Removed Hero animated penguin illustration, glow platform, `Magnet` wrapper, and `TICKER_ITEMS` marquee strip from `src/sections/Hero.tsx`, tightened Hero vertical rhythm for `360px`/`768px`/`1440px`, deleted unused `src/components/public/Penguin.tsx` and `src/components/public/Magnet.tsx`, removed unused `.ticker-*` / `.hero-penguin-size` CSS rules, and removed the Penguin SVG test from `tests/unit/home.test.tsx`.
  - Added `process_steps` table (`title`, `phase_label`, `week_start`, `week_end`, `icon`, `sort_order`, `status`, `CHECK (week_start >= 1 AND week_end <= 12 AND week_start <= week_end)`) plus `process_title` (`DEFAULT 'How the work gets done'`) and `process_subtitle` (`DEFAULT ''`) on `site_settings` (`src/db/schema.ts`, additive migration `drizzle/0002_add_process_steps_timeline.sql`, `docs/SCHEMA.md`).
  - Confirmed `0001` already applied in `drizzle.__drizzle_migrations`, applied `0002` cleanly to dev Neon (`ep-misty-field-bib3mfvi`), and verified idempotent seeding of 5 draft placeholder steps (`Discovery and Strategy`, `Design`, `Development`, `Testing and QA`, `Launch and Support`).
  - Added Zod constraints (`title` 1–80, `phaseLabel` 1–24, `weekStart`/`weekEnd` 1–12 with `weekStart <= weekEnd`, `PROCESS_STEP_ICONS` allow-list) in `src/lib/validation/cms.ts`, public data loading + `CACHE_TAGS.PROCESS` in `src/lib/services/public-content.ts`, editable heading/subtitle in `Site Settings`, and full CRUD/reorder/publish/audit actions + live preview at `/admin/process` (`src/app/admin/actions/process.ts`, `src/app/admin/process/page.tsx`, `src/components/admin/ProcessAdminClient.tsx`, `AdminNav.tsx`) accessible to both admins and editors.
  - Built `ProcessTimeline` (`src/sections/ProcessTimeline.tsx`, `src/components/ui/ScrollRevealText.tsx`, `src/components/ui/inline-icons.tsx`, `src/components/public/ProcessStepIconView.tsx`, `src/components/public/MotionProvider.tsx`, `src/styles/globals.css`) placed directly after `#services` on `src/app/page.tsx` (leaving Hero flowing straight into Marquee cleanly, with crisp `#services` light-to-dark boundary and zero gaps):
    - Omitted cleanly when 0 published steps exist; week-driven descending staircase CSS Grid (`Start` / `Week 2..8+`), `--accent`-only blue shade cards starting as empty outlines and filling `0 -> 1`, semantic `<ol>`/`<li>` markup, and single-DOM text without duplicate `aria-label` or `sr-only` copies (`aria-hidden="true"` on inline icon slots).
    - Replaced glossy/gradient badges with flat white `lucide-react` stroke inline icons (`Zap`, `Compass`, `Palette`, `Code2`, `ShieldCheck`, `Rocket`), Lenis layout-level smooth scroll (`lerp: 0.08`, disabled under `prefers-reduced-motion`), `useSpring` scroll progress smoothing, reversible word-by-word color reveal (`0.25 -> 1` with `overlap = 4`), `280vh` desktop sticky pin (`HOLD_END = 0.08`), and non-pinned `<768px` vertical rail scroll reveal around viewport center.
    - Also fixed flex/grid `minWidth: 0` on `/admin` Overview audit table container for `360px` viewports and switched `src/app/page.tsx` `generateMetadata()` to `getPublicSiteSettings()`.
  - Investigated Next.js dev overlay "1 Issue": `.next/dev/logs/next-development.log` confirmed `fdprocessedid="..."` injected on buttons/inputs by a local Chrome browser extension caused the hydration mismatch; clean Playwright Chromium shows `0` issues across load, fluid hover, tab switch, resize, and HMR.
- **Unconfirmed Draft Content**:
  - All 5 seeded `process_steps` (`Discovery and Strategy`, `Design`, `Development`, `Testing and QA`, `Launch and Support`) remain `draft` placeholders pending owner review and publishing in `/admin/process`.
- **Verified**:
  - `typecheck`, `lint`, `format:check`, Vitest (`10` files, `49/49` tests with `--fileParallelism=false`), `build`, Playwright E2E (`9/9` including DOM order directly after Services, `0%`/`50%`/`100%` desktop sticky pin/unpin/reverse, and `360px` non-pinned vertical reveal), and `1440px`/`360px` screenshots (Services boundary, 25%, 60%, 100%).
  - **Lighthouse Home Page (`next start` on `127.0.0.1:3100`)**: Before `Perf 99 / A11y 93 / BP 96 / SEO 100 / CLS 0` -> After `Perf 99 / A11y 100 / BP 96 / SEO 100 / FCP 1.1 s / LCP 1.1 s / CLS 0 / TBT 100 ms / SI 3.1 s`.

### "Products we offer" Scroll Collage (`#products`)

- **Done**:
  - Added `project_media.show_in_products_collage` (`boolean NOT NULL DEFAULT false`) and `project_media.products_sort_order` (`integer NOT NULL DEFAULT 0`, `CHECK >= 0`) with index `project_media_products_collage_idx`, plus `site_settings.products_title` (`DEFAULT 'Products we offer'`), `products_subtitle` (`DEFAULT ''`), `products_cta_label` (`DEFAULT 'Start a Project'`), and `products_cta_href` (`DEFAULT '#contact'`, `CHECK (products_cta_href ~ '^(#|/|https://)')`) in `src/db/schema.ts` and additive migration `drizzle/0003_add_products_collage.sql`.
  - Applied `0003_add_products_collage.sql` cleanly on dev Neon (`ep-misty-field-bib3mfvi`); verified idempotent `npm run db:seed` runs leaving seeded projects `draft` and `0` flagged collage images.
  - Added Zod bounds in `src/lib/validation/cms.ts` (`productsTitle` 1–80, `productsSubtitle` <=200, `productsCtaLabel` 1–40, `productsCtaHref` `/^(#|\/(?!\/)|https:\/\/)/`), transactional row locking (`site_settings WHERE id = 1 FOR UPDATE` + flagged `project_media` rows `FOR UPDATE`) with image-only validation and strict max-20 collage cap in `saveProjectAction` (`src/app/admin/actions/projects.ts`), settings validation (`src/app/admin/actions/settings.ts`), public query filtering (`fetchPublishedProductsCollageUncached` in `src/lib/services/public-content.ts` excluding unconfirmed `images.higgs.ai` URLs and bumping cache keys `'public-site-settings-v2'` / `'public-home-data-v4'`), and Admin UI controls at `/admin/projects` (`ProjectsAdminClient.tsx`) and `/admin/settings` (`SettingsAdminClient.tsx`).
  - Created Cloudinary portrait smart-crop helper (`src/lib/media/transforms.ts`: `ar_3:4,c_fill,g_auto,f_auto,q_auto`, `360w`/`720w`) and scroll choreography engine (`src/lib/products/collage-motion.ts`: 8-column grid, 20 photo slots + 10 structural placeholders, `270vh` desktop pin track, Spring config, Wall -> Flank transition + horizontal spread + counter-drift columns + center copy settle).
  - Built `<ProductsCollage />` (`src/sections/ProductsCollage.tsx`, `src/styles/globals.css`) placed directly after `#services` and before `#process` on `src/app/page.tsx`: omitted cleanly when 0 flagged images exist, `IntersectionObserver`-gated `will-change`, linked `/projects/[slug]` titles on hover/focus, `.btn-primary-light` dark CTA pill, `prefers-reduced-motion` static flank state, and under-`768px` non-pinned 2-column parallax layout capped at `<= 8` images (`<picture>`/CSS media gate).
  - Also updated `src/sections/Marquee.tsx` `IntersectionObserver` to `{ threshold: 0.05 }` so offscreen GIF assets below Hero stay within Lighthouse budgets, and added `reference/` to `.gitignore`.
- **Unconfirmed Placeholder Seed URLs (not flagged, excluded from collage)**:
  - Seeded placeholder `projects` in `src/data/projects.ts` (`NovaPay Dashboard`, `Aura Brand System`, `Solaris Digital`) remain `draft` with `show_in_products_collage = false` and carry 9 unconfirmed external `images.higgs.ai` URLs (`c1a`/`c1b`/`c2` per project).
- **Verified**:
  - `typecheck`, `lint` (0 warnings), `format:check`, Vitest (`11` files, `54/54` tests with `--fileParallelism=false`), clean `npm run build`, Playwright E2E (`10/10` on isolated `next start` `127.0.0.1:3100` covering Services -> `#products` -> `#process` DOM order, omitted when unflagged, Wall -> Flank pin/unpin, `<= 8` mobile images), and `1440px`/`360px` screenshots (`0%`–`100%` + above/below seams).
  - **Populated Collage Image Payload (`capture-products.mjs`)**: Desktop (`1440×900`): `22` image requests, `636,903` bytes total; Mobile (`360×800`): `8` DOM collage images (`17` image requests total), `656,887` bytes total.
  - **Lighthouse Home Page (`next start` on `127.0.0.1:3100`)**: Before `Perf 99 / A11y 100 / BP 96 / SEO 100 / FCP 1.1 s / LCP 1.1 s / CLS 0 / TBT 100 ms / SI 3.1 s` -> After `Perf 98 / A11y 100 / BP 96 / SEO 100 / FCP 1.1 s / LCP 1.1 s / CLS 0 / TBT 160 ms / SI 2.2 s`.
- **Next Step (Owner Actions)**:
  - Upload real project photos in `/admin/media` (once Cloudinary `cloud_name` credentials in `.env.local` match), attach them to published projects in `/admin/projects`, flag up to 20 images with "Show in Products collage" + sort order, and customize heading/subtitle/CTA in `/admin/settings`.

### `#products` Collage Smoothness & Compositor Optimization

- **Done**:
  - Updated [src/lib/products/collage-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/products/collage-motion.ts): extended track to `PRODUCTS_SCROLL_TRACK_DESKTOP_VH = 320` (`320vh`), tuned critically damped `PRODUCTS_SPRING = { stiffness: 105, damping: 30, mass: 0.8, restDelta: 0.0005 }`, replaced ease-out piecewise curves with C2-continuous quintic `smootherstep` (`6t^5 - 15t^4 + 10t^3`, zero start/end velocity and acceleration), staggered overlapping column scroll windows (`[0, 0.96]`, `[0.04, 1]`, `[0.06, 0.86]`, `[0.10, 0.90]`), narrowed travel ranges (`30 -> -44`, `58 -> -68`, `14 -> -146`, `24 -> -176`), extended center fade (`[0.10, 0.78]`), heading entry (`+32px -> 0px` over `[0.04, 0.72]`), and flank scale (`0.94 -> 1.00`).
  - Refactored [src/sections/ProductsCollage.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/ProductsCollage.tsx) & [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css): precomputed section geometry on mount and `ResizeObserver` (`zero getBoundingClientRect()` inside scroll loop), consolidated desktop animations to one compositor `translate3d`/`scale` transform per column wrapper + shared `centerOpacity` / `headingTransform` MotionValues, gated `will-change: transform, opacity` via DOM `data-active` attribute without React scroll re-renders, isolated card shadows on static `::before` pseudo-elements (`z-index: 0`), added `contain: layout paint` on cards & columns, enforced exact aspect `width`/`height` + `decoding="async"`, and added one-shot near-viewport `img.decode()` pre-decoding (`rootMargin: 1200px`).
  - Removed scroll-time React `setState` and `getBoundingClientRect` overhead in [src/sections/Marquee.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Marquee.tsx) (precomputed `ResizeObserver` + direct `translate3d` ref updates, `threshold: 0.35`) and [src/components/public/FadeIn.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/FadeIn.tsx) (CSS `IntersectionObserver` reveal with zero hydration `motion.div` overhead).
  - Scoped `Lenis` (`37,758` bytes bundled chunk in existing `lenis` dependency; `0 B` newly added dependency) in [src/components/public/MotionProvider.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/MotionProvider.tsx) and [src/app/admin/layout.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/admin/layout.tsx): skips `/admin*` (`data-lenis-prevent` + pathname guard), coarse touch pointers (`(hover: none) and (pointer: coarse)`), and `prefers-reduced-motion`, while routing hash anchors cleanly.
  - Fixed project card number contrast (`0.16 -> 0.42` alpha) in [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx) and updated [tests/unit/products-collage.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/products-collage.test.tsx) & [tests/e2e/home.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/home.spec.ts).
- **Verified (Playwright + Chrome CDP Trace on `next start` `127.0.0.1:3100`, 12 flagged collage images)**:
  - **Desktop 1440px (1x CPU)**: median `16.7 -> 16.7 ms`, p95 `66.7 -> 16.8 ms`, frames `>33 ms` `52 -> 0`, max card jump `14.67 -> 3.41 px`, `Layout` events `10 (1.15 ms) -> 11 (5.58 ms; 7 app-only without probe)`.
  - **Desktop 1440px (4x CPU)**: median `49.9 -> 16.7 ms`, p95 `183.3 -> 33.5 ms`, frames `>33 ms` `184 -> 62`, max card jump `236.38 -> 4.25 px`, max `Layout` duration `311.67 -> 60.44 ms` (`10` events).
  - **Mobile 360px (1x CPU)**: median `16.7 -> 16.7 ms`, p95 `33.3 -> 16.7 ms`, frames `>33 ms` `34 -> 0`, max card jump `1.08 -> 0.79 px`, `Paint` events `790 -> 245`, max `Layout` duration `1.66 -> 0.47 ms`.
  - **Lighthouse (`127.0.0.1:3100/`, warmed `/` with active published `tesstttt` project)**: `Perf 91 / A11y 100 / BP 96 / SEO 100 / FCP 1.1 s / LCP 1.1 s / CLS 0 / TBT 370 ms / SI 3.0 s` (`32.4 MB` including external `Marquee` GIFs).

### Scroll-Driven Horizontal Projects Card Gallery (`#projects`)

- **Done**:
  - Extracted 93 frames at 10 fps from `reference/projects-scroll.mp4` (`1918×498`, `1900px` viewport inner width) and measured geometry: card size `616×365` (`~5:3`, `32.4vw`), gap `37px` (`~1.95vw`), corner radius `18.7px`, zig-zag stagger `48px` (`±24px`), 1:1 scroll travel ratio (`dy = 0` during pin, `dx = -3092px`), and traced three exact right-side photo polygon variants (`polygon_overlay_check.png` overlay verified).
  - Created pure gallery engine and palette helpers in [src/lib/projects/gallery-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/gallery-motion.ts): `PROJECTS_MIN_PINNED_COUNT = 5`, `PROJECTS_SCROLL_DISTANCE_RATIO = 1.0`, `PROJECTS_END_HOLD_VH = 0.16`, `PROJECTS_SPRING = { stiffness: 105, damping: 30, mass: 0.8, restDelta: 0.0005 }`, `PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX = 24` / `MOBILE_PX = 12`, `PROJECTS_EAGER_PREDECODE_LIMIT = 8`, 3 traced `PROJECTS_CARD_POLYGON_VARIANTS`, and typed `PROJECTS_CARD_SURFACES` (`navy`, `accent`, `accent-light`, `neutral` using `--accent`, `--accent-2`, `--mid` with `>= 4.5:1` WCAG AA contrast on every surface).
  - Created dev-only preview generator in [src/lib/projects/dev-preview.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/dev-preview.ts) wired in [src/app/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/page.tsx) behind `process.env.NODE_ENV === 'development'` and `?previewProjects=1`, statically tree-shaken out of `.next/server` and `.next/static` production bundles (`0` matches).
  - Rebuilt [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx) & [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css): preserved `"Our Work"` / `"PROJECTS"` / `"All Case Studies →"` header block, `0`-project hidden state, `1..4`-project static centered/wrapped row, `>= 5`-project native `position: sticky; top: 0; height: 100vh` (`overflow: clip` to prevent focus `scrollLeft` hijacking) single-`translate3d` horizontal track with `ResizeObserver` precomputation, `IntersectionObserver`-gated `will-change` & `img.decode()` (`<= 8` eager, Cloudinary `c_fill,g_auto,ar_3:4,f_auto,q_auto` 420w/840w), `contain: layout paint` cards, decorative diagonal shape when no image is attached, keyboard focus scroll-into-view, `< 768px` `78vw` pinned scroll with `±12px` zig-zag, `prefers-reduced-motion` native horizontal `scroll-snap` strip, and seamless closing block (`OUR / WORK / PROJECTS` italic ghost parallax + `"All Case Studies →"` & `"Start a Project →"`).
  - Kept `.proj-card` in `src/styles/globals.css` (used by `/projects/page.tsx`) and removed unused `.proj-img-grid` rules from `src/styles/globals.css`.
  - Added [tests/unit/projects-gallery.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/projects-gallery.test.tsx) and [tests/e2e/projects-gallery.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/projects-gallery.spec.ts).
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run build` (`0` dev-preview matches in `.next/server` + `.next/static`).
  - Vitest (`12` files, `61/61` tests with `--fileParallelism=false`).
  - Playwright (`next start` on `127.0.0.1:3000`): `projects-gallery.spec.ts` (`2/2`), `auth.spec.ts` (`2/2`), `admin.spec.ts` (`1/1`), `home.spec.ts` Public pages (`5/5`) — note: `home.spec.ts:264` (`#process` test) expects `#products` absent (`services.nextElementSibling === process`), which differs in dev DB while `novapay-dashboard` has 1 flagged collage image.
  - **Chrome CDP Performance Trace (`next start` `127.0.0.1:3105`, 6 temp published projects)**:
    - `1440px (1x CPU)`: median `16.7 -> 16.7 ms`, p95 `33.3 -> 16.7 ms`, frames `>33 ms` `10 -> 2`, `Paint` total `124.66 -> 36.09 ms` (max `40.01 -> 3.48 ms`), `Layout` `0 -> 1` (`0.89 ms`, `stack: null`).
    - `1440px (4x CPU)`: median `16.7 -> 16.7 ms`, p95 `16.8 -> 16.8 ms`, frames `>33 ms` `5 -> 1`, `Paint` total `389.26 -> 82.30 ms` (max `10.17 -> 4.37 ms`), `Layout` `3 -> 4` (`5.04 ms`, `stack: null`).
    - `360px (1x CPU)`: median `16.7 -> 16.7 ms`, p95 `16.8 -> 16.7 ms`, frames `>33 ms` `1 -> 0`, `Paint` total `80.84 -> 30.74 ms`, `Layout` `1 -> 1` (`0.28 ms`).
    - **CLS & Image Payload (`1440px`)**: `CLS = 0`, `10` image requests (`1,958,900` bytes total on full page).
- **Next Step (Owner Actions)**:
  - Publish at least 5 real projects with Cloudinary cover images in `/admin/projects` so the live homepage activates the pinned horizontal gallery automatically.

### Projects Gallery Closing Block Refinement

- **Done**:
  - Updated [src/lib/projects/gallery-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/gallery-motion.ts), [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx), and [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css):
    - **Ghost visibility**: switched color token to `--projects-closing-ghost-color: rgba(255, 255, 255, 0.11)` (`PROJECTS_CLOSING_GHOST_COLOR`, `PROJECTS_CLOSING_GHOST_ALPHA = 0.11`), decorative `aria-hidden="true"`, verified across normal, 55% dim, and 135% bright screenshots.
    - **Upward scroll parallax**: connected spring-smoothed `closingSmoothProgress` to `computeClosingGhostTranslateY` (`+18vh` → `-12vh` upward `translate3d` across the closing block, reversing on scroll-up), with dedicated `IntersectionObserver` `data-closing-active` gating `will-change: transform` and static `transform: none` under `prefers-reduced-motion`.
    - **Compact spacing & responsive alignment**: pulled closing block up by `-22vh` desktop / `-26vh` mobile in pinned mode (`88px` / `9.8vh` card-to-closing gap at 1440px, `92px` at 360px), vertically centered ghost text inside `min-height: clamp(320px, 64vh, 720px); max-height: 90vh`, kept `"All Case Studies →"` and `"Start a Project →"` side-by-side at bottom-left/bottom-right (`z-index: 3 > 1`) across `1440px`, `768px`, and `360px` with hover/focus states (`--accent-2` underline + focus ring) and zero `#pricing`/`#contact` overlap.
  - Added closing block unit & E2E tests in [tests/unit/projects-gallery.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/projects-gallery.test.tsx) and [tests/e2e/projects-gallery.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/projects-gallery.spec.ts).
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run build`.
  - Vitest (`12` files, `62/62` tests with `--fileParallelism=false`).
  - Playwright (`next start` on `127.0.0.1:3000`): `projects-gallery.spec.ts` (`2/2`), `auth.spec.ts` (`2/2`), `admin.spec.ts` (`1/1`).
  - Before/After closing block screenshots at `0%`, `50%`, `100%` on `1440px` and `360px` (`1440px` ghost Y `128.44 → 31.54 → -69.62 px`; `360px` ghost Y `104.61 → 24.29 → -58.35 px`).

### Projects Card Size Increase (+20% Proportional Scale)

- **Done**:
  - Added single typed `PROJECTS_CARD_DIMENSIONS` constant in [src/lib/projects/gallery-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/gallery-motion.ts): `desktopWidthClamp: 'clamp(280px, 39vw, 820px)'` (~`750×450 px` at `1920px`), `mobileWidthClamp: 'clamp(240px, 82vw, 540px)'`, `maxHeightVh: 62` (with `min(..., calc(62vh * 5 / 3))` preserving exact `5:3` aspect ratio on short laptop screens such as `1366×650`), `imageSmallWidth: 510`, `imageSmallHeight: 680`.
  - Scaled zig-zag offsets proportionally (`PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX = 29`, `MOBILE_PX = 14`), track gap (`clamp(20px, 2.35vw, 48px)`, `19px` mobile), and all card internals via `container-type: inline-size` (`cqw`) in [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css) (`border-radius: clamp(12px, 3.1cqw, 26px)`, padding `clamp(14px, 4.6cqw, 36px)`, badge `clamp(28px, 6.2cqw, 50px)`, category `clamp(9.5px, 1.85cqw, 14px)`, title `clamp(1rem, 4.45cqw, 2.15rem)`, `max-width: clamp(118px, 40cqw, 310px)` keeping titles strictly left of the photo diagonal edge).
  - Updated Cloudinary `buildCloudinaryPortraitSrcSet` width to `510w` (`1020w` 2x, `width=510, height=680`) in [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx) and added dynamic `computeClosingMarginTopPx` so the closing block follows within `6vh` (`39–54 px`) across `1440×900`, `1366×650`, and `360×800` with zero card overlap.
  - Updated [tests/unit/projects-gallery.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/projects-gallery.test.tsx) and [tests/e2e/projects-gallery.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/projects-gallery.spec.ts) covering `1440×900`, `1366×650`, and `360×800`.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run build`.
  - Vitest (`12` files, `63/63` tests with `--fileParallelism=false`).
  - Playwright (`next start` on `127.0.0.1:3000`): `projects-gallery.spec.ts` (`2/2`), `auth.spec.ts` (`2/2`), `admin.spec.ts` (`1/1`).
  - **Image bytes loaded (Cloudinary `1x`, `1440px`)**: `82,999 → 94,832` bytes (`w_420 → w_510`); full page `1,958,900 → 1,970,733` bytes (`10` requests).
  - **CDP Frame Times (`next start` `127.0.0.1:3111`, 6 temp published projects)**:
    - `1440px (1x CPU)`: median `16.7 ms`, p95 `16.7–16.8 ms`, `>33 ms: 0`, `Layout: 1 (0.31–0.53 ms)`.
    - `1440px (4x CPU)`: median `16.7 ms`, p95 `33.2 ms` (settled), `Layout: 3 (6.93 ms)`.
    - `360px (1x CPU)`: median `16.7 ms`, p95 `16.7 ms`, `>33 ms: 0`, `Layout: 1 (0.38–0.58 ms)`.

### Projects Gallery Closing Block Animation Upgrade

- **Done**:
  - Added [src/lib/projects/closing-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/closing-motion.ts): spring presets (`CLOSING_SPRING`, `CLOSING_CURSOR_SPRING`), palette-locked dim ghost fill (`rgba(255, 255, 255, 0.10)`) and stroke (`rgba(255, 255, 255, 0.22)`), opposing line motion (`+14vw -> -14vw` desktop alternating across `OUR / WORK / PROJECTS`, `±6vw` mobile `< 768px`, crossing `x = 0` at `p = 0.50`), per-line vertical parallax (`16vh..-12vh` / `13vh..-9vh` / `10vh..-6vh`), eased skew (`-6deg -> 0deg`) and scale (`0.92 -> 1.04`), staggered scroll-linked gradient sweep (`-65% -> 0%`), and links entrance evaluators (`evaluateClosingLineMotion`, `evaluateClosingLinksMotion`).
  - Added [src/components/public/ProjectsClosingBlock.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/ProjectsClosingBlock.tsx): renders each text shape once inside a shared `<svg>` `<defs>` (`textRendering="geometricPrecision"` so base stroke outline and CSS mask align cleanly) with `<mask maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox">` applied via HTML `mask-image` containers that translate the blue-to-light-blue-to-white sweep gradient layer (`width: 260%`), desktop-only `(hover: hover) and (pointer: fine)` spring-smoothed cursor spotlight, and active-gated 6s CSS shimmer exclusively via `transform`/`opacity` updates batched in `useMotionValueEvent` refs (`prefers-reduced-motion` falls back to static full blue gradient).
  - Updated [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx) and [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css): integrated `ProjectsClosingBlock` with `CLOSING_SPRING`, precomputed closing line geometry offsets (`lineStageRefs`, `closingMetricsRef`) on mount/resize/fonts-ready, gated `.projects-card-track` (`data-track-active`) and closing layer (`data-closing-active`) `will-change` + shimmer playback via `IntersectionObserver`, and added link hover/focus animations (`::before` blue glow, `::after` left-to-right gradient underline, `translate3d(5px, 0, 0)` arrow shift, and `:focus-visible` ring).
  - Updated [tests/unit/projects-gallery.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/projects-gallery.test.tsx) and [tests/e2e/projects-gallery.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/projects-gallery.spec.ts) verifying opposing line math, staggered sweep windows, dim/outlined SVG masks, link hover/focus/keyboard accessibility, and `prefers-reduced-motion`.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` warnings), `npm run build`.
  - Vitest (`--fileParallelism=false`): `12` files, `63/63` tests passed.
  - Playwright (`next start` on `127.0.0.1:3000`): `projects-gallery.spec.ts` (`2/2`), `auth.spec.ts` (`2/2`), `admin.spec.ts` (`1/1`), `home.spec.ts` `Public pages & responsiveness` (`5/5`).
  - **CDP Frame Times (`next start` `127.0.0.1:3112`, 6 temp published projects, scroll + cursor sweep)**:
    - `1440px (1x CPU)`: median `16.7 ms`, p95 `16.8 ms`, `>33 ms: 1`, `Layout: 0 (0 ms)`.
    - `1440px (4x CPU)`: median `16.7 ms`, p95 `16.7 ms`, `>33 ms: 1`, `Layout: 1 (1.1 ms)`.
    - `360px (1x CPU)`: median `16.7 ms`, p95 `16.7 ms`, `>33 ms: 0`, `Layout: 0 (0 ms)`.

### Repository Audit & Vercel Production Readiness

- **Done**:
  - Audited `186` tracked files and all `43` commits across git history (`0` leaked secrets or credentials found; `0` tracked build/env/cache files needing `git rm --cached`).
  - Cleaned dev Neon DB per confirmation: deleted test project `tesstttt` (slug `tesstttt`), switched `Solaris Digital`, `NovaPay Dashboard`, and `Aura Brand System` to `draft`, and normalized `stim-portfolio/rzb1roajt8yfi2jbdwuz` URL from `http://` to `https://`.
  - Updated [.gitignore](file:///c:/vscode/stim/stim-portfolio-2/.gitignore) and added [.gitattributes](file:///c:/vscode/stim/stim-portfolio-2/.gitattributes), [.editorconfig](file:///c:/vscode/stim/stim-portfolio-2/.editorconfig), and [.vercelignore](file:///c:/vscode/stim/stim-portfolio-2/.vercelignore) (keeping `public/brand/favicon.png` and source brand artwork tracked in Git while excluding them from Vercel uploads since the app serves `/brand/generated/*` only).
  - Hardened [next.config.ts](file:///c:/vscode/stim/stim-portfolio-2/next.config.ts) (`reactStrictMode: true`, `poweredByHeader: false`, `images: { unoptimized: true }` with dynamic `res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/**` failing build if `CLOUDINARY_CLOUD_NAME` is unset, tightened CSP + `frame-src 'none'`, default `X-Robots-Tag: noindex, nofollow`), [src/lib/seo/indexing.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/seo/indexing.ts) (`ALLOW_INDEXING=false` default + Preview/`*.vercel.app` crawl block across `robots.ts`, `sitemap.ts`, `layout.tsx`), [src/app/global-error.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/global-error.tsx) + sanitized error boundaries, [src/db/cli-guard.ts](file:///c:/vscode/stim/stim-portfolio-2/src/db/cli-guard.ts) (`--confirm-production` + hostname printout across `db:migrate`, `db:seed`, `admin:create`), HTTPS Cloudinary normalization across media helpers, `EMAIL_TRANSPORT=mock` production guard, and removed unused exports (`listAllPricingFeaturesForPlan`, `isRemoteImageHost`).
  - Updated [.env.example](file:///c:/vscode/stim/stim-portfolio-2/.env.example), [README.md](file:///c:/vscode/stim/stim-portfolio-2/README.md), [docs/DEPLOY.md](file:///c:/vscode/stim/stim-portfolio-2/docs/DEPLOY.md), and created [docs/CONTENT-TODO.md](file:///c:/vscode/stim/stim-portfolio-2/docs/CONTENT-TODO.md).
  - Added unit tests in [tests/unit/production-readiness.test.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/production-readiness.test.ts).
- **Verified**:
  - `npm ci` (clean install, `0` prod vulnerabilities in `npm audit --omit=dev`; `4` moderate dev-only via `drizzle-kit`/`esbuild`), `npm run typecheck`, `npm run lint` (`0` warnings), `npm run format:check`, `npm run build` (`40` chunks, `1,465.7 KB` total uncompressed JS/CSS, largest chunk `228.8 KB`).
  - Vitest (`--fileParallelism=false`): `13` files, `68/68` tests passed.
  - Playwright (`next start` on `127.0.0.1:3000`): all `12/12` E2E tests passed across `auth.spec.ts`, `admin.spec.ts`, `projects-gallery.spec.ts`, and `home.spec.ts`.
  - Production headers & Lighthouse (`127.0.0.1:3118/`): `X-Powered-By` absent, `X-Robots-Tag: noindex, nofollow`, `/robots.txt` (`Disallow: /`), empty `/sitemap.xml`, `0` console/CSP errors; Lighthouse `Perf 98 / A11y 100 / BP 96 / SEO 66 (noindex active by default)` (`FCP 1.1 s`, `LCP 1.1 s`, `CLS 0`, `TBT 160 ms`, `SI 2.6 s`).

### Company-Grade README, Screenshots & `SECURITY.md`

- **Done**:
  - Replaced [README.md](file:///c:/vscode/stim/stim-portfolio-2/README.md) (`357` lines) following the full section structure with light/dark theme-aware `<picture>` brand header and footer using `public/brand/generated/wordmark-tagline-light.png` (`19,684` B) and `public/brand/generated/wordmark-tagline.png` (`22,841` B), true shields.io badges (`package.json` versions + static workflow link badge), verified architecture Mermaid diagram, collapsible project tree & `.env.example`-matched env reference, exact `package.json` script table, testing/security/roadmap/contributing guides, and proprietary notice.
  - Added [SECURITY.md](file:///c:/vscode/stim/stim-portfolio-2/SECURITY.md) configuring GitHub Security Advisories as the private disclosure path until a dedicated security contact email is confirmed.
  - Captured `7` sanitized `1440×900` WebP screenshots against `next start` into `docs/images/` (`hero.webp` `30,988` B, `services.webp` `37,852` B, `process-timeline.webp` `26,300` B, `products-collage.webp` `19,238` B, `projects-gallery.webp` `16,506` B, `admin-dashboard.webp` `68,390` B, `lead-inbox.webp` `33,358` B; `232,632` B total; temporary sample DB records reverted cleanly).
- **Verified**:
  - Link/anchor/script/env-table/secret-leak verification script (`0` broken targets, `0` leaked `.env.local` values/cloud names/personal emails), visual light & dark `<picture>` rendering in headless Chromium (`0` broken images), `npm run format:check`, `npm run typecheck`, `npm run lint`, `npx vitest run --fileParallelism=false` (`13` files, `68/68`), and `npm run build`.

### Remove 5-Project Threshold Fallback & Enforce Admin Sort Numbering (`#projects`)

- **Done**:
  - Removed the `< 5` projects static-grid fallback completely: deleted `PROJECTS_MIN_PINNED_COUNT = 5` in [src/lib/projects/gallery-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/gallery-motion.ts), removed `'static'` / `.projects-static-wrap` / `.projects-card-track-static` in [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx) and [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css), added `flex-wrap: nowrap` and `margin: 0 auto` on `.projects-card-track` (centering `1–2` cards cleanly inside the vertically centered sticky viewport without wrapping or overlapping), and set `shouldPinProjectsGallery(count, reducedMotion)` to activate for `>= 1` published projects.
  - Added `PROJECTS_MIN_SCROLL_VH = 0.6` in `computeTrackScrollSpec` (`max(trackWidth - viewportWidth, 0.6 * viewportHeight) * ratio`), giving 1–3 card tracks a real `>= 540 px` (at `900px` height) vertical scroll range and `~424 px` horizontal slide across 3 cards at `1440px`.
  - Fixed badge numbering (`02, 01, 03` mismatch when `Aura Brand System` at `sortOrder = 0` had stored `numberLabel = '02'` and `NovaPay Dashboard` at `sortOrder = 1` had `numberLabel = '01'`) by deriving rendered card sequence labels via `formatProjectCardNumber(index)` (`01, 02, 03` left to right from `asc(sortOrder), asc(createdAt)` DB order) in [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx) and [src/app/projects/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/projects/page.tsx).
  - Updated [tests/unit/projects-gallery.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/projects-gallery.test.tsx) (`11` unit tests covering `1+` pinning, `0.6 * vh` floor math, and `01, 02, 03` sequence override) and added a 3-project `1440px` Playwright test in [tests/e2e/projects-gallery.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/projects-gallery.spec.ts) verifying zero bounding-box intersection, ascending `01, 02, 03` numbers, vertical centering, and sticky pinning across `0%`, `50%`, and `100%`.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint`, `npx vitest run --fileParallelism=false` (`13` files, `70/70` passed), `npm run build`, `npx playwright test tests/e2e/projects-gallery.spec.ts --workers=1` (`3/3` passed), and `next start` `1440×900` screenshots at `0%` (`x = -0.2 px`), `50%` (`x = -275.5 px`), and `100%` (`x = -424 px`, `stageTop = 0 px`, `01 -> 02 -> 03`). Full `npm run test:e2e` run saw `home.spec.ts:264` (`#process` expect `0`) fail because the dev DB currently has all 5 `process_steps` published and 1 collage flag enabled.

### Word-Level `RevealText` & Hero/About Typography Refinement

- **Done**:
  - Fixed mid-word line splits (`"exc / eptional"`, `"brandin / g"`, `"s / caling"`, `"proj / ect"`) caused by per-character `text.split('')` `inline-block` spans (`<Char>`) without word wrappers in [src/components/public/RevealText.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/RevealText.tsx). Rebuilt `RevealText` around `tokenizeRevealWords()` to wrap each word in an unbreakable `<motion.span className="reveal-word">` (`display: inline-block; white-space: nowrap`), preserve regular space text nodes for clean wrapping & copy/paste selection, animate word-by-word opacity (`[0.12, 1]`), mark `.sr-only` with `user-select: none` so screen readers read once without duplicating selections, and render full-opacity (`opacity: 1`) static words under `prefers-reduced-motion`.
  - Updated [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css), [src/sections/Hero.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Hero.tsx), and [src/sections/About.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/About.tsx): centered `max-width: 62ch` desktop (`42ch` under `768px`, `18 px` horizontal container padding on mobile), `overflow-wrap: normal; word-break: normal; hyphens: manual`, `clamp(1.125rem, 0.9167rem + 0.9259vw, 1.75rem)` (`18 px -> 28 px`) with `line-height: 1.62` and `text-wrap: pretty` on `.about-body-text`, `clamp(1.25rem, 1.0417rem + 0.9259vw, 1.875rem)` (`20 px -> 30 px`) with `line-height: 1.58` and `text-wrap: balance` on `.hero-tagline-text`, and heavier `DM Sans` `500` weight (`.reveal-word-emphasis`, matching existing color palette) on `web design`, `development`, `branding`, and `AI`.
  - Added unit tests in [tests/unit/reveal-text.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/reveal-text.test.tsx) (`3` tests) and Playwright word-rect/overflow/reduced-motion verification at `360px`, `768px`, and `1440px` in [tests/e2e/home.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/home.spec.ts).
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint`, `npx vitest run --fileParallelism=false` (`14` files, `73/73` passed), `npm run build` (`12/12` routes), `Public pages & responsiveness` Playwright suite (`6/6` passed against `next start`), and `360px` / `1440px` production screenshots confirming exact `20/18 px` (`360px`) and `30/28 px` (`1440px`) fluid sizes, zero mid-word breaks, and zero overflow.

### Reorder Process Section Before Services & Unify `SectionHeading`

- **Done**:
  - Created [src/components/public/SectionHeading.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/SectionHeading.tsx) (`SECTION_HEADING_TOKENS`, `SectionHeading`) and shared `.section-heading*` rules in [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css) matching the Services reference scale (`Kanit 800`, `clamp(3.5rem, 10vw, 120px)`, `line-height: 0.92`, `letter-spacing: -0.04em`, `uppercase`, and `11 px DM Sans 500` `0.12em` uppercase eyebrow with `16 px` gap; `.section-heading--light .section-heading-eyebrow` set to `rgba(0, 0, 0, 0.58)` for `>= 4.5:1` contrast on `--off-white`).
  - Applied `SectionHeading` across [src/sections/ProcessTimeline.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/ProcessTimeline.tsx) (`eyebrow="Our Process"`), [src/sections/Services.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Services.tsx), [src/sections/ProductsCollage.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/ProductsCollage.tsx) (`eyebrow="Our Products"`), and [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx), aligning container left offsets (`1000 px` max-width + `clamp(20px, 5vw, 52px)` horizontal padding: `220 px` at `1440px`, `38.4 px` at `768px`, `20 px` at `360px`).
  - Fixed the empty gap between `"WORK"` and `"GETS DONE"` in `formatProcessHeading` by removing the hidden `{zap}` `ScrollRevealIconSlot` injection, raised initial `#process-heading` `dimOpacity` to `0.36` (`0.48` subtitle) so words meet WCAG AA contrast at `scrollY = 0` while preserving white scroll reveal and `prefers-reduced-motion`, removed `transform: translateZ(0)` on `.process-sticky` and `.products-sticky-stage`, and set explicit section backgrounds (`--black` / `--off-white`) to prevent compositing seams at section boundaries.
  - Reordered public page flow to `Hero -> Marquee -> About -> Process -> Services -> Products -> Projects -> Pricing -> Team -> Testimonials -> Contact -> Footer` in [src/app/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/page.tsx) and synchronized `visibleSections` (`process`, `products`) and link order in [src/components/public/Navbar.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Navbar.tsx), [src/components/public/Footer.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Footer.tsx), [src/app/projects/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/projects/page.tsx), and [src/app/projects/[slug]/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/projects/[slug]/page.tsx).
  - Added [tests/unit/section-heading.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/section-heading.test.tsx) and updated [tests/unit/process-timeline.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/process-timeline.test.tsx), [tests/unit/home.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/home.test.tsx), and [tests/e2e/home.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/home.spec.ts) (`Section order (Process -> Services -> Products) & shared SectionHeading parity`).
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` warnings), `npx vitest run --fileParallelism=false` (`15` files, `75/75` passed), and `npm run build` (`12/12` routes).
  - Isolated `next start` (`127.0.0.1:3138`) E2E runs (`--workers=1`): `tests/e2e/home.spec.ts` `--grep "Public pages|Section order"` (`7/7`), `tests/e2e/projects-gallery.spec.ts` (`3/3`), `tests/e2e/auth.spec.ts` (`2/2`), and `tests/e2e/admin.spec.ts` (`1/1`); total `13/13` passed (`CMS-driven Collage & Timeline` admin-DB tests at `home.spec.ts:443`/`706` skipped here because dev DB currently has published process/collage rows).
  - Isolated `next start` (`127.0.0.1:3118`) header & Lighthouse check: Accessibility `100`, Best Practices `96`, CLS `0`, `consoleErrors: []`, Performance `55` (`FCP 1.1 s`, `LCP 5.2 s`, `TBT 1,280 ms`, `SI 3.1 s` under 4x mobile CPU throttling with all DB sections published), SEO `69` (`noindex, nofollow` active by default).

### Transparent Viewfinder Navbar & Full-Screen Overlay Menu

- **Done**:
  - Audited `reference/nav-reference.mp4.mp4` (`1906×132`, `10.47s`, `105` extracted 10 fps frames in `%TEMP%\nav-ref-frames`), confirming header height (`132 px`), left square pad (`78 px`), right-aligned 3-bar hamburger (`23 / 15 / 23 px`, `2 px` stroke), `START A PROJECT` (`185×42 px`), `MENU` (`140×42 px`), `77 px` gap, `73 px` viewport right margin, and `19 px` horizontal / `7–8 px` vertical viewfinder brackets.
  - Added [src/lib/navigation/site-nav.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/navigation/site-nav.ts) (`HOME_SECTION_SEQUENCE`, `buildSectionNavLinks`, `filterOverlaySocialLinks`, `resolveActiveNavTheme`) as the single source of truth shared across [src/app/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/page.tsx), [src/components/public/Navbar.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Navbar.tsx), and [src/components/public/Footer.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Footer.tsx).
  - Rebuilt [src/components/public/Navbar.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Navbar.tsx) as a Server Component shell (`position: fixed; inset: 0 0 auto 0`, `--nav-height: clamp(72px, 6.7vw, 128px)`, transparent background with `pointer-events: none` container and `pointer-events: auto` controls), keeping the existing penguin icon (`26×26`) + `wordmark-light.png` (`height: 14 px`) logo link to `/` unchanged, adding `[ BUILD. SCALE. GROW. ]` (`aria-hidden`, visible `>= 1024px`), `Start a Project` link (`var(--accent)` `#0071e3`, shortening visually to `"START"` below `768px` while retaining `aria-label="Start a Project"`), and `MENU` trigger.
  - Added [src/components/public/CornerBrackets.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/CornerBrackets.tsx) (4 L-shaped `8px`/`1px` corner marks with `600ms` compositor intro, `4px`/`2px` hover/focus close-in, and static reduced-motion fallback), [src/components/public/NavThemeObserver.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/NavThemeObserver.tsx) (single center-sliced `IntersectionObserver` updating `<header data-theme>` directly without scroll listeners or layout reads), [src/components/public/NavbarMenu.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/NavbarMenu.tsx) (full-screen `role="dialog" aria-modal="true"` overlay with `CLOSE` + X morph, Lenis stop/start via [src/components/public/MotionProvider.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/MotionProvider.tsx), background `inert`, scroll lock, focus trap, `Escape` focus return, staggered `transform`/`opacity` reveals, and social/email links when non-empty), and `data-nav-theme="dark" | "light"` across every top-level section and secondary page.
  - Removed old `.nav-blur`, `.nav-link`, `.nav-desktop-links`, `.nav-desktop-cta`, `.nav-mobile-toggle`, and `.nav-mobile-drawer` styles in [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css) and added `scroll-padding-top: var(--nav-height)`.
  - Added [tests/unit/navigation.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/navigation.test.tsx) and updated [tests/unit/home.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/home.test.tsx) and [tests/e2e/home.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/home.spec.ts).
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` warnings), `npx vitest run --fileParallelism=false` (`16` files, `79/79` passed), and `npm run build` (`12/12` routes).
  - Isolated `next start` (`127.0.0.1:3138`) E2E runs (`--workers=1`): `tests/e2e/home.spec.ts` `--grep "Public pages|Section order|Transparent viewfinder navbar"` (`8/8`), `tests/e2e/projects-gallery.spec.ts` (`3/3`), `tests/e2e/auth.spec.ts` (`2/2`), and `tests/e2e/admin.spec.ts` (`1/1`); `14/14` passed (omitting the 2 empty-DB-expecting CMS creation tests on dev DB).
  - Isolated `next start` (`127.0.0.1:3118`) header & Lighthouse audit: Accessibility `100`, Best Practices `96`, CLS `0`, `consoleErrors: []`, Performance `62` (`FCP 1.1 s`, `LCP 5.5 s`, `TBT 660 ms`, `SI 3.1 s` on mobile 4x-CPU throttling with all seeded sections published), SEO `69` (`noindex, nofollow` default).
  - Measured `next start` DOM dimensions at `1906px`: `headerH: 127.7 px`, `padLeft/Right: 76.24 px`, `tagline left: 304 px` (`18 px`), `startBtn: 186×42 px`, `menuBtn: 140×42 px` (`distRight: 76 px`), `btnGap: 77 px`, `brackets: 19 px H / 7–8 px V`.

### Brand Logo Blue Tokens & Theme-Switched Wordmarks (`Navbar`)

- **Done**:
  - Sampled lossless original brand PNGs ([logo-full.png](file:///c:/vscode/stim/stim-portfolio-2/public/brand/generated/logo-full.png), [STIM Logo 1k x 1k PNG.png](file:///c:/vscode/stim/stim-portfolio-2/public/brand/STIM%20Logo%201k%20x%201k%20PNG.png), [STIM Text with Tag 1k PNG.png](file:///c:/vscode/stim/stim-portfolio-2/public/brand/STIM%20Text%20with%20Tag%201k%20PNG.png), and [wordmark.png](file:///c:/vscode/stim/stim-portfolio-2/public/brand/generated/wordmark.png)): most frequent `"STIM SOLUTIONS"` lettering pixel `--brand-navy: #163067` (`12.71:1` white-text contrast, `11.67:1` on `--off-white`) and most frequent hat blue pixel `--brand-blue: #3078b9` (`4.65:1` white-text contrast — passes `>= 4.5:1` without darkening). Added both tokens to [src/styles/variables.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/variables.css).
  - Updated [src/components/public/Navbar.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Navbar.tsx) and [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css):
    - Light sections (`data-theme="light"`): `START A PROJECT` uses `--brand-navy` fill with white text; `MENU` uses transparent fill (`--nav-menu-bg` CSS variable), `1.5 px` `--brand-navy` border/text/icon (inverts on hover); tagline & corner brackets use `--brand-navy`; switches CSS visibility to the unmodified navy `440×40` wordmark ([wordmark.png](file:///c:/vscode/stim/stim-portfolio-2/public/brand/generated/wordmark.png)) with zero layout shift while keeping `icon-64.png` untouched.
    - Dark sections (`data-theme="dark"`): `START A PROJECT` uses `--brand-blue` fill with white text; `MENU` uses transparent fill with `1.5 px` white border/text/icon (inverts on hover); tagline (`rgba(255, 255, 255, 0.72)`, `10.02:1+` contrast) and brackets use light white; displays white wordmark (`wordmark-light.png`).
    - Overlay controls (`CLOSE`, bottom `Start a Project` link, and section index hover/accent) use the matching `--brand-blue` and `--white` tokens.
  - Updated [tests/unit/navigation.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/navigation.test.tsx) and [tests/e2e/home.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/home.spec.ts) verifying computed `--brand-navy` / `--brand-blue` fills, `MENU` transparent/border styling, `wordmark.png` vs `wordmark-light.png` CSS switching, and `>= 4.5:1` contrast across both `1440px` and `360px` viewports.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` warnings), `npx vitest run --fileParallelism=false` (`16` files, `79/79` passed), and `npm run build` (`12/12` routes).
  - Isolated `next start` (`127.0.0.1:3138`) E2E runs (`--workers=1`): `tests/e2e/home.spec.ts` `--grep "Public pages|Section order|Transparent viewfinder navbar"` (`8/8`), `tests/e2e/projects-gallery.spec.ts` (`3/3`), `tests/e2e/auth.spec.ts` (`2/2`), and `tests/e2e/admin.spec.ts` (`1/1`); `14/14` passed, plus updated `1906px`, `1440px` dark/light/overlay, and `360px` dark/light/overlay screenshots.
  - Isolated `next start` (`127.0.0.1:3118`) Lighthouse audit: Accessibility `100`, Best Practices `96`, CLS `0`, `consoleErrors: []`, Performance `56` (`FCP 1.1 s`, `LCP 5.4 s`, `TBT 1,130 ms`, `SI 3.2 s`), SEO `69` (`noindex, nofollow` default).

---

### Visual Polish: Hero Eyebrow Badge & Process Timeline (feat/fullstack)

- **Hero Eyebrow Badge (`src/components/public/Badge.tsx`, `src/sections/Hero.tsx`, `src/styles/globals.css`)**:
  - Extracted into reusable `Badge` component (`splitBadgeSegments`, `Badge`) rendering one readable screen-reader string (`"Tech Creative Agency"`) with CSS middot separators (`aria-hidden="true"`), pulsing blue status dot (`hero-badge-ring`, 2.4s `transform` + `opacity`), pill container (`padding: 8px 16px`, `border-radius: 9999px`, inset top highlight, translucent fill derived with `color-mix()` from `--black` and `--white` without `backdrop-filter`), one-shot 500ms rise + sweep intro, and static rendering under `prefers-reduced-motion` (`window.matchMedia('(prefers-reduced-motion: reduce)')` + CSS media query).
- **Process Timeline Polish (`src/lib/process/timeline-geometry.ts`, `src/sections/ProcessTimeline.tsx`, `src/styles/globals.css`)**:
  - Kept existing pinned scroll track (`SCROLL_TRACK_VH = 280`, `HOLD_END = 0.08`, `SPRING`, `GROUP_OVERLAP = 0.4`) and database content intact while removing duplicate inline title icons (single `.process-icon-tile` per card), adding refined multi-stop navy-blue gradients derived via `color-mix()` from existing tokens (`--brand-navy`, `--brand-blue`, `--accent`, `--accent-2`, `--near-black`, `--white`), top-edge start/end marker dots centered on bar corners, precomputed orthogonal rounded SVG elbow connectors (`buildConnectorPath`) drawn via `stroke-dashoffset`, consistent `Week 1`–`Week 8` headers settling at `opacity: 1` by `1 - HOLD_END`, compositor-driven sweeping playhead vertical line + edge-clamped week pill chip (`translate3d`), semantic `<ol>`/`<li>` (`aria-labelledby` / `aria-describedby`), optional `description` support when non-empty, `data-near-viewport` `will-change` gating, and polished vertical connected mobile layout (`<= 767px`).
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` warnings), `npx vitest run --fileParallelism=false` (`17` files, `81/81` passed), and `npm run build` (`12/12` routes).
  - Isolated `next start` (`127.0.0.1:3138`) E2E runs (`--workers=1`): `tests/e2e/home.spec.ts` `--grep "Public pages|Section order|Transparent viewfinder navbar|Hero Badge & Process Timeline"` (`9/9`), `tests/e2e/projects-gallery.spec.ts` (`3/3`), `tests/e2e/auth.spec.ts` (`2/2`), and `tests/e2e/admin.spec.ts` (`1/1`); `15/15` passed.
  - CDP scroll trace across `#process` (`next start` `127.0.0.1:3143`): `drawFrames: 145`, `medianFrameMs: 16.65 ms`, `p95FrameMs: 18.74 ms`, `layoutEventsDuringScroll: 10`, `paintEventsDuringScroll: 1307`; isolated Lighthouse (`127.0.0.1:3118`): Accessibility `100`, Best Practices `96`, CLS `0`, `consoleErrors: []`, Performance `48` (`FCP 1.1 s`, `LCP 5.6 s`, `TBT 3,470 ms`, `SI 4.1 s`), SEO `69` (`noindex, nofollow`).

---

### Simplify `#projects` Closing Block (Remove Ghost Text & Motion)

- **Removed**:
  - Deleted [src/components/public/ProjectsClosingBlock.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/ProjectsClosingBlock.tsx) and [src/lib/projects/closing-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/closing-motion.ts) (three-line `OUR / WORK / PROJECTS` SVG defs/masks, cursor spotlight, gradient sweep/shimmer layers, opposing line parallax, and links reveal motion values).
  - Removed ghost/closing constants & helpers (`PROJECTS_CLOSING_GHOST_ALPHA`, `PROJECTS_CLOSING_GHOST_COLOR`, `PROJECTS_CLOSING_PARALLAX_START_VH`, `PROJECTS_CLOSING_PARALLAX_END_VH`, `computeClosingGhostTranslateY`, `computeClosingMarginTopPx`) from [src/lib/projects/gallery-motion.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/projects/gallery-motion.ts) and removed `closingRawProgress`, `closingSmoothProgress`, `closingRef`, `lineStageRefs`, `closingMetricsRef`, and `data-closing-active` observer logic from [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx).
  - Removed unused CSS rules from [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css): `.projects-track-container + .projects-closing-block`, `.projects-closing-defs-svg`, `.projects-closing-ghost`, `.projects-closing-line-motion`, `.projects-closing-block[data-closing-active='true'] ...`, `.projects-closing-line-stage`, `.projects-closing-line-base`, `.projects-closing-line-lit-mask`, `.projects-closing-sweep-layer`, `.projects-closing-cursor-glow`, `@keyframes projectsClosingShimmer`, `.projects-closing-shimmer`, `.projects-closing-block[data-closing-active='true'] .projects-closing-shimmer`, `.projects-closing-lit-static`, and reduced-motion closing overrides.
- **Updated**:
  - Kept only `"All Case Studies →"` (`/projects`, left) and `"Start a Project →"` (`#contact`, right) inside `.projects-closing-block` in [src/sections/Projects.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Projects.tsx), preserving link typography, arrow shift, hover glow/underline, and `:focus-visible` ring with no `aria-hidden` on the links.
  - Updated [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css): `.projects-section` `padding-bottom: 0`, `.projects-closing-block` `padding: 48px clamp(20px, 5vw, 52px)` desktop (`32px clamp(20px, 5vw, 52px)` `<= 767px`), and `.projects-closing-links` (`max-width: 1000px`, `align-items: baseline`, `flex-wrap: wrap`, `gap: 16px 12px`) aligning with `.projects-header-wrap` and fitting cleanly at `360px` without overlap or overflow.
  - Updated [tests/unit/projects-gallery.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/projects-gallery.test.tsx) and [tests/e2e/projects-gallery.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/projects-gallery.spec.ts).
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint`, `npx vitest run --fileParallelism=false` (`17` files, `81/81` passed), `npm run build`, Playwright E2E, and `1440px`/`360px` `npm start` screenshots (`0px` gap after pinned stage and `0px` gap into `#contact`).

---

### Replace Hero Paragraph & Pill Badge with Shared `BracketLabel`

- **Shared Component ([src/components/public/BracketLabel.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/BracketLabel.tsx), [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css))**:
  - Extracted `.bracket-label` typography (`DM Sans 300`, `clamp(12px, 0.95vw, 18px)`, `letter-spacing: 0.14em`, `line-height: 1`, `text-transform: uppercase`, `rgba(255, 255, 255, 0.72)`) shared identically by [src/components/public/Navbar.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Navbar.tsx) (`<BracketLabel as="span" className="nav-tagline" ariaHidden />`, preserving `[ BUILD. SCALE. GROW. ]`, `>= 1024px` display, and light/dark theme switching) and [src/sections/Hero.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Hero.tsx) (`<BracketLabel text={eyebrow} className="hero-bracket-label" />` rendering `<p>` `[ TECH · CREATIVE · AGENCY ]` with `aria-hidden="true"` brackets/dots so assistive tech reads `"Tech Creative Agency"` as one string).
- **Removed**:
  - Stopped rendering `subheadline` (`site_settings.hero_subheadline` / `"We craft exceptional digital experiences..."`) in [src/sections/Hero.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Hero.tsx) and [src/app/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/page.tsx) while keeping `hero_subheadline` stored in DB, editable in `/admin/settings`, and leaving `seoDescription` metadata/OG/JSON-LD untouched.
  - Deleted [src/components/public/Badge.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/Badge.tsx), [tests/unit/badge.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/badge.test.tsx), and `.hero-badge*` / `@keyframes hero-badge-*` / `.hero-tagline-text` CSS rules from [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css).
- **Spacing & Motion**:
  - Preserved `28px` gap below the headline, tightened gap below the label to `36px`, rebalanced Hero bottom padding to `clamp(40px, 5.5vh, 68px)`, kept `0px` gap into `#marquee`, and added a one-shot `500ms` (`delay: 0.45`, `opacity: 0 -> 1`, `y: 8 -> 0`) reveal disabled cleanly under `prefers-reduced-motion`.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` warnings), `npx vitest run --fileParallelism=false` (`17` files, `82/82` passed), `npm run build` (`12/12` routes).
  - Playwright E2E (`next start` `127.0.0.1:3000`, `--workers=1`): `admin.spec.ts` + `auth.spec.ts` + `projects-gallery.spec.ts` (`6/6`), `home.spec.ts` `Public pages`, `Transparent viewfinder navbar`, and `Hero BracketLabel & Process Timeline Visual Polish` (`8/8`).
  - `npm start` screenshots & measurements (`1440px`, `768px`, `360px`): `CLS = 0`, `0` console errors, `10.5:1` contrast on `#000000`, `1`-line centered fit at `360px` (`208.2px` wide), `0px` gap into `#marquee`, and pixel-matched navbar/hero label typography at `1440px`; Lighthouse home page (`127.0.0.1:3000/`): `Perf 91 / A11y 100 / BP 96 / SEO 69 (noindex active by default)` (`FCP 1.1 s`, `LCP 1.1 s`, `CLS 0`, `TBT 380 ms`, `SI 2.5 s`).

---

### Invitation Email Diagnostics, Warning UI, Resend & Production URL Guard

- **Diagnostic Script ([scripts/diagnose-email.ts](file:///c:/vscode/stim/stim-portfolio-2/scripts/diagnose-email.ts))**:
  - Added read-only CLI script (not imported by the app or run in the build) calling Resend `domains.list()` / `domains.get()` without printing secrets; confirmed `0` domains verified in Resend while `.env.local` `EMAIL_FROM` uses `@resend.dev` (`onboarding@resend.dev` sends only to `ADMIN_NOTIFICATION_EMAIL`).
- **Invite URL Guard, Resend & Warning UI ([src/lib/auth/invitations.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/auth/invitations.ts), [src/lib/email/resend.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/email/resend.ts), [src/app/admin/actions/users.ts](file:///c:/vscode/stim/stim-portfolio-2/src/app/admin/actions/users.ts), [src/app/admin/users/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/admin/users/page.tsx), [src/components/admin/UsersAdminClient.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/admin/UsersAdminClient.tsx))**:
  - Added `resolveInviteSiteUrl` resolving from `NEXT_PUBLIC_SITE_URL` / `BETTER_AUTH_URL` (and `VERCEL_URL` on Preview) and refusing missing or `localhost` / `127.0.0.1` URLs in `NODE_ENV === 'production'`.
  - Added `sanitizeEmailError` and switched `/admin/users` feedback on failed email delivery from green success to the warning banner token (`#fcd34d` on `rgba(245,158,11,0.12)`): `"Invitation created, but the email was not sent"` + sanitized provider error.
  - Added a `Copy` button (`Copied` feedback) and one-time notice to the invite link box, added `Resend email` (`resendInvitation` / `resendInvitationAction`) creating a fresh single-use token (invalidating the old `tokenHash`, keeping the 48-hour `expiresAt`, and recording a new `email_deliveries` row + `audit_logs` `deliveryId`), and surfaced email delivery status + timestamps alongside `Pending`/`Expired`/`Revoked`/`Accepted` + `Revoke` in `/admin/users`.
- **Settings Diagnostics ([src/app/admin/settings/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/admin/settings/page.tsx), [src/app/admin/actions/settings.ts](file:///c:/vscode/stim/stim-portfolio-2/src/app/admin/actions/settings.ts), [src/components/admin/SettingsAdminClient.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/admin/SettingsAdminClient.tsx))**:
  - Added `getSenderEmailDiagnostics` / `isRestrictedSenderDomain` showing a persistent warning banner on `/admin/settings` when `EMAIL_FROM` is on `resend.dev` or a free-mail domain (`gmail.com`, `outlook.com`, `yahoo.com`, etc.), plus an admin-only rate-limited (`5 / 10 min`) `"Send test email"` button sending to `ADMIN_NOTIFICATION_EMAIL` only.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` warnings), `npx vitest run --fileParallelism=false` (`18` files, `87/87` passed with mocked Resend), `npm run build` (`12/12` routes), and Playwright E2E (`tests/e2e/admin.spec.ts`, `auth.spec.ts`, `projects-gallery.spec.ts`, and `home.spec.ts` public/nav/hero suites).

---

### Hero Stats Text Scramble Effect

- **Reference Measurement (`reference/text-scramble.mp4` @ 30 fps upscaled 3x)**:
  - Measured active hover scramble intervals across `ABOUT` (~467 ms active), `EVENTS` (~433–500 ms), `TEAMS` (~433–467 ms), and `GALLERY` (~500–567 ms), stepping characters roughly every `33–67 ms` (`~45 ms` average) with class-matched uppercase/lowercase/digit glyphs mixed with symbols and left-to-right resolution, plus ~233–267 ms label brightness fade-out after cursor leave.
- **Scramble Engine & Components ([src/lib/scramble.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/scramble.ts), [src/components/public/ScrambleText.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/ScrambleText.tsx), [src/components/public/HeroStats.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/HeroStats.tsx), [src/sections/Hero.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Hero.tsx), [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css))**:
  - Added framework-free `createScrambleSession` / `SCRAMBLE_CONFIG` (`charIntervalMs: 45`, `clamp(450, 380 + 28 * characterCount, 800)`, `lockJitterMs: 120`, `symbolChance: 0.3`, `Intl.Segmenter` grapheme splitting with `Array.from` fallback, whitespace preservation, injective `now()`/`random()`).
  - Added `ScrambleText` with SSR-rendered final text, `.sr-only` accessible copy + `aria-hidden="true"` visual slots, single `Range.getClientRects()` layout read at animation start locking `inline-block` centered widths released on completion, shared idle-stopping `requestAnimationFrame` coordinator writing directly to slot `Text` nodes, `visibilitychange` snap-to-complete cleanup, and instant static rendering for empty strings or `prefers-reduced-motion`.
  - Added `HeroStats` (`pointerenter`/`pointerleave` filtered to `mouse`/`pen`, `120 ms` label delay after number, mid-play re-entry guard, `200 ms`/`250 ms` label `color` transition to `rgba(255,255,255,0.9)` on hover, and `(hover: none)` one-shot `IntersectionObserver` threshold `0.6` staggered `150 ms`) and wired it into `src/sections/Hero.tsx` preserving exact stat fonts, tokens, and spacing.
- **Tests & Production Verification (`npm run build` + `npm start`)**:
  - Added [tests/unit/scramble.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/scramble.test.tsx) (`8/8` passed) and [tests/e2e/hero-stats-scramble.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/hero-stats-scramble.spec.ts) (`3/3` passed covering `1440px` hover scramble, `<= 0.5 px` box stability, label brightening & revert, mid-play re-entry guard, `prefers-reduced-motion`, touch scroll-once emulation, zero console errors, and zero `360px` overflow).
  - Full checks: `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` errors/warnings), `npx vitest run --fileParallelism=false` (`19` files, `95/95` passed), and `npm run build` (`12/12` routes). In `npm run test:e2e`, `15` passed (`auth`, `admin`, `hero-stats-scramble`, `projects-gallery`, and `home.spec.ts` up to line 405); `home.spec.ts:406` (`hides timeline when draft`) failed because dev DB currently has published `process_steps` (`#process` count `1`), leaving serial tests `17–20` unrun.
  - Chrome CDP hover trace (`no mid-hover screenshots`): `CLS = 0`, `forcedLayoutsCount = 0` (`layoutsInsideRafCount = 1` on initial delayed label measure; `28` sub-millisecond async Blink `Layout` passes during DOM text swaps), `0` long tasks `> 50 ms`, `153` `rAF` frames (`0.088 ms` avg, `2.442 ms` max). Before/after at-rest pixel diff at both `1440px` and `360px`: `0.0%` changed pixels (`maxChannelDiff = 0`). Desktop Lighthouse (`127.0.0.1:3000/`): `Performance 99`, `Accessibility 96` (`0` issues on hero stats; pre-existing `#about` fade & `#projects` card links), `Best Practices 96`, `SEO 69` (`is-crawlable` `noindex` active on local dev preview).

---

### Pricing Rolling-Digit Toggle & CTA Button Hover

- **Reference Measurement (`reference/pricing-reference.mp4`, `1916x902` @ `30 fps`)**:
  - Measured at `30 fps`: billing toggle thumb slide `~300–333 ms` (`320 ms` implemented), digit roll duration `~733–767 ms` (`720 ms` + `50 ms` right-to-left stagger, passing `5` numerals for `$15 ↔ $10` with `~0.65` digit overshoot peaking near `offset 0.54` / `~375–400 ms` via cubic-bezier `(0.25, 0.92, 0.45, 1)` -> `(0.32, 0, 0.4, 1)`), caption & period vertical roll + fade `~433–467 ms` (`440 ms`), and button fill + arrow swap `~267–300 ms` (`280 ms`).
- **Additive Nullable Schema & Admin Support ([drizzle/0004_add_pricing_toggle_and_alt_prices.sql](file:///c:/vscode/stim/stim-portfolio-2/drizzle/0004_add_pricing_toggle_and_alt_prices.sql), [src/db/schema.ts](file:///c:/vscode/stim/stim-portfolio-2/src/db/schema.ts), [src/lib/validation/cms.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/validation/cms.ts), [src/lib/services/public-content.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/services/public-content.ts), [src/app/admin/actions/content.ts](file:///c:/vscode/stim/stim-portfolio-2/src/app/admin/actions/content.ts), [src/app/admin/actions/settings.ts](file:///c:/vscode/stim/stim-portfolio-2/src/app/admin/actions/settings.ts), [src/components/admin/ContentCmsClient.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/admin/ContentCmsClient.tsx), [src/components/admin/SettingsAdminClient.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/admin/SettingsAdminClient.tsx))**:
  - Added nullable `caption_text`, `price_amount`, `alt_price_text`, `alt_period_text`, `alt_caption_text`, `alt_price_amount` (`CHECK >= 0`) on `pricing_plans` and `pricing_option_primary_label`, `pricing_option_alt_label` on `site_settings`; applied `0004` to dev DB only and left existing seed data unmodified (no invented alternate prices).
  - Updated admin Content & Settings forms with `"Leave empty to hide the toggle"` guidance, Zod validation (`optionalPlainTextSchema`, `optionalPriceAmountSchema`), and audit-log metadata (`hasAltPrice`, `pricingToggleConfigured`).
- **Pricing UI & Animation Components ([src/lib/pricing/rolling.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/pricing/rolling.ts), [src/components/public/RollingPrice.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/RollingPrice.tsx), [src/components/public/PricingToggle.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/PricingToggle.tsx), [src/components/public/PricingButton.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/PricingButton.tsx), [src/components/public/PricingSectionClient.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/PricingSectionClient.tsx), [src/sections/Pricing.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Pricing.tsx), [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css))**:
  - `Pricing` stays a Server Component rendering SSR price text; `RollingPrice` splits graphemes, right-aligns digits, locks proportional measured digit widths with `1.32x` vertical stride + edge fade mask + baseline-preserving `\u200B` strut (`contain: layout paint` on `.pricing-price-row`), uses WAAPI `translate3d` with mid-flight `DOMMatrixReadOnly` continuity for rapid clicks, and falls back to `RollingTextLine` for non-numeric prices/periods/captions.
  - `PricingToggle` implements accessible `radiogroup` / `radio` keyboard controls + sliding thumb + data-driven `-NN%` savings badge, rendering only when both option labels exist and at least one published plan sets `altPriceText`; otherwise `PricingSectionClient` runs a one-time `IntersectionObserver` (`threshold: 0.4`, `100 ms` card stagger) reveal roll on scroll. `PricingButton` slides the outgoing/incoming `aria-hidden` arrows over `280 ms` with token-derived hover/focus fill, disabled under `prefers-reduced-motion`.
- **Verification**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` errors/warnings), `npx vitest run --fileParallelism=false` (`21/21` files, `105/105` passed including [tests/unit/pricing-rolling.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/pricing-rolling.test.tsx) `9/9` and [tests/integration/pricing-admin.test.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/integration/pricing-admin.test.ts) `1/1`), `npm run build` (`12/12` routes).
  - Full Playwright run against production `next start` (`127.0.0.1:3199`): `17` passed (including [tests/e2e/pricing-rolling.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/pricing-rolling.spec.ts) `2/2` with `0.016 px` card height stability, `hero-stats-scramble`, `projects-gallery`, `admin`, `auth`); `home.spec.ts:406` (`hides timeline when draft`) failed because dev DB has published `process_steps` (`#process` count `1`), leaving serial tests `14–17` unrun.
  - Chrome CDP toggle trace (`no mid-roll screenshots`): `CLS = 0`, `0` long tasks `> 50 ms`, `67` `rAF`s (`0.094 ms` avg, `1.073 ms` max), `26` sub-millisecond (`0.19–1.05 ms`) contained `Layout` transitions inside `.pricing-price-row`. Before/after rest pixel diff (`diff > 5` per channel): `0.2837%` at `1440px` and `1.4871%` at `360px` (new `Get Started ->` arrow and layout-contained subpixel font metrics). Desktop Lighthouse (`127.0.0.1:3199/`): `Performance 92`, `Accessibility 96` (`#about` scroll-reveal contrast only), `Best Practices 96`, `SEO 69` (non-prod `noindex`).

---

### Hero Buttons Removal & BracketLabel Repositioning

- **Removed Hero CTA Row ([src/sections/Hero.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Hero.tsx), [src/app/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/page.tsx))**:
  - Deleted the Hero `<motion.div {...up(0.58)}>` CTA row containing `Start a Project` (`#contact`) and `View Work →` / `Explore Services →` (`#projects` / `#services`), along with the unused `visibleSections` prop on `Hero` (`HeroProps` and caller in `src/app/page.tsx`). Shared `.btn-primary` and `.btn-secondary` CSS rules in [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css) remain intact because admin, auth/error pages, `/projects`, and `#projects` closing links still use them. Navbar, menu overlay, and `#projects` closing links continue to reach `#contact` and `/projects` / `#projects`.
- **BracketLabel Placement, Reveal & Spacing ([src/sections/Hero.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Hero.tsx), [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css))**:
  - Moved the single `<BracketLabel text={eyebrow} className="hero-bracket-label" />` (`[ TECH · CREATIVE · AGENCY ]`) into the former button row slot with `76px` gap below the headline (`marginBottom: 76` on the headline wrapper), `56px` gap above the stats row (`marginBottom: stats.length > 0 ? 56 : 0`), and `delay: 0.58` reveal animation (`opacity: 0 -> 1`, `y: 8 -> 0`, disabled under `prefers-reduced-motion`).
  - Added `.hero-body` responsive vertical padding (`calc(var(--nav-height) + clamp(42px, 6.2vh, 72px))` top / `clamp(66px, 8.8vh, 98px)` bottom, and `calc(var(--nav-height) + 74px)` / `92px` under `640px`), keeping Hero heights at `738.6px` (`1440px`), `579.0px` (`768px`), and `676.5px` (`360px`) with `0px` gap into `#marquee`.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` errors/warnings), `npx vitest run --fileParallelism=false` (`21/21` files, `105/105` passed including updated [tests/unit/bracket-label.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/bracket-label.test.tsx)), and `npm run build` (`12/12` routes).
  - Playwright against production `next start` (`127.0.0.1:3199`): `17` passed in full run (`admin`, `auth`, `hero-stats-scramble` `3/3`, `pricing-rolling` `2/2`, `projects-gallery` `3/3`, and `home.spec.ts` public/services/word-wrap specs verifying zero hero links/buttons, skip-link & post-navbar keyboard focus, and navbar `Start a Project` Lenis smooth scroll); `home.spec.ts:433` (`hides timeline when draft`) failed because dev DB currently has published `process_steps`, leaving serial tests `14–17` unrun in the combined pass; targeted `Hero BracketLabel & Process Timeline Visual Polish` (`home.spec.ts:1634`) passed `1/1` verifying `76px` / `56px` gaps, horizontal centering (`<= 1px`), `360px` single-line fit with `0` overflow, reduced motion, and `0px` bottom boundary gap.

---

### Hero Stats Rolling-Digit Numbers (Shared `RollingNumber`)

- **Shared Generalized Component ([src/lib/rolling-number.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/rolling-number.ts), [src/lib/pricing/rolling.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/pricing/rolling.ts), [src/components/public/RollingNumber.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/RollingNumber.tsx), [src/components/public/PricingSectionClient.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/PricingSectionClient.tsx), [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css))**:
  - `reference/rolling-numbers.mp4` was not present, so motion follows the pricing `RollingNumber` specification (`ROLLING_NUMBER_CONFIG`: `digitRollDurationMs: 720`, `digitStaggerMs: 50` right-to-left, `heroStatRevealStaggerMs: 150` left-to-right, `heroStatIntersectionThreshold: 0.5`, `overshootDigits: 0.65`, `widthTransitionMs: 320`).
  - Generalized `RollingPrice` into shared `RollingNumber` supporting prefixes/infixes/suffixes (`50+`, `24/7`, `1.5k`, `$1,499`), optional `announceLive="off"` (used by hero stats so scroll reveals produce zero `aria-live` chatter), `staticNonNumeric`, expanded clip padding (`0.08em 0.06em` with equal negative margins on `.rolling-number-slot` so numerals and `+` never clip), and layout containment (`contain: layout` on `.hero-stat-value`). Deleted superseded `RollingPrice.tsx` and re-exported helpers from [src/lib/pricing/rolling.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/pricing/rolling.ts).
- **Hero Stats Integration ([src/components/public/HeroStats.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/HeroStats.tsx))**:
  - Numbers switched to `<RollingNumber>` (`IntersectionObserver` threshold `0.5` plays once on first scroll into view, `0/150/300 ms` left-to-right stagger; desktop `(hover: hover) and (pointer: fine)` replays only after the initial reveal finishes without mid-roll restarts; touch devices do not replay on pointer events; `prefers-reduced-motion` renders static text).
  - Kept existing `<ScrambleText>` and brightness transition strictly on stat **labels** and removed scramble from numbers so both effects never compete on the numbers.
- **Verified**:
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` errors/warnings), `npx vitest run --fileParallelism=false` (`22/22` files, `109/109` passed including [tests/unit/rolling-number.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/rolling-number.test.tsx) `4/4`), and `npm run build` (`12/12` routes).
  - Full Playwright run against production `next start` (`127.0.0.1:3199`): `20` passed (`hero-stats-rolling.spec.ts` `3/3`, `hero-stats-scramble.spec.ts` `3/3`, `pricing-rolling.spec.ts` `2/2`, `projects-gallery.spec.ts` `3/3`, `admin`, `auth`, `home.spec.ts` tests `7–12`); `home.spec.ts:433` failed on populated dev `process_steps` (`#process` count `1`), leaving serial tests `17–20` unrun.
  - Chrome CDP hover trace (`no mid-roll screenshots`): `CLS = 0`, `0` long tasks `> 50 ms`, `113` `rAF`s (`0.08 ms` avg, `0.31 ms` max), `39` sub-millisecond (`0.25–1.32 ms`) contained `Layout` passes across stat value & scramble label slots. At-rest pixel diff (`diff > 5` per channel): **`0.0%`** (`0` changed pixels at `1440px`, `768px`, and `360px`). Desktop Lighthouse (`127.0.0.1:3199/`): `Performance 97` (`FCP 0.3 s`, `LCP 0.3 s`, `TBT 130 ms`, `CLS 0`, `SI 1.2 s`), `Accessibility 96` (`#about` scroll-reveal `.reveal-word` only), `Best Practices 96`, `SEO 69` (non-prod `noindex`).

---

### About Us Button Removal & Spacing Rebalance

- **Removed Button & Spacing Adjustments ([src/sections/About.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/About.tsx))**:
  - Deleted the `<FadeIn delay={0.2} y={16}>` CTA wrapper and `<a href="#contact" className="btn-primary">Start a Project</a>` button below the paragraph, along with the paragraph's trailing `marginBottom: 'clamp(44px,6vw,76px)'` and the section's fixed `minHeight: '100vh'` (no shared `.btn-primary` CSS rules removed because other sections and pages reuse them). Navbar, menu overlay, and `#projects` closing links still reach `#contact`.
  - Updated `#about` vertical padding to `'clamp(96px,10vw,140px) clamp(18px,5vw,52px) clamp(138px,11vw,148px)'`, sizing section heights cleanly to content (`774.8px` at `1440px`, `632.4px` at `768px`, `706.4px` at `360px`) with corner artwork clear of the final line, `0px` boundary gap to the next section, and `<RevealText>` still reaching full `opacity: 1` (`offset: ['start 0.85', 'end 0.3']`) before `#about` leaves the viewport.
- **Verified**:
  - Added `#about` button-absence unit check in [tests/unit/home.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/home.test.tsx) (`6/6`) and E2E assertions for control removal, bottom padding, zero gap, full scroll-reveal opacity, navbar `#contact` reachability, and zero `360px` overflow in [tests/e2e/home.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/home.spec.ts).
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` errors/warnings), `npx vitest run --fileParallelism=false` (`22/22` files, `110/110` passed), and `npm run build` (`12/12` routes).
  - Full Playwright run against production `next start` (`127.0.0.1:3199`): `20` passed (`admin`, `auth`, `hero-stats-rolling` `3/3`, `hero-stats-scramble` `3/3`, `pricing-rolling` `2/2`, `projects-gallery` `3/3`, and `home.spec.ts` `6/6` public/responsive/word-wrap specs); `home.spec.ts:485` (`hides timeline when draft`) failed because dev DB currently has published `process_steps` (`#process` count `1`), leaving serial tests `17–20` unrun.

---

### Hero Stats Static Labels (Scramble Removal)

- **Removed Label Effects & Unused Scramble Code ([src/components/public/HeroStats.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/public/HeroStats.tsx), [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css))**:
  - Removed `<ScrambleText>`, `hovered` state / `data-hovered`, `handlePointerLeave`, `.hero-stat-label` color transition & hover brightening CSS, and reduced-motion override for `.hero-stat-label`. `.hero-stat-label` now renders `{stat.label}` as a plain selectable text node with zero child spans or `aria-hidden` duplicates, while `.hero-stat-item` keeps `onPointerEnter` solely for `RollingNumber` desktop hover-replay on the numbers.
  - Deleted unused files after confirming nothing else imports them: `src/lib/scramble.ts`, `src/components/public/ScrambleText.tsx`, `tests/unit/scramble.test.tsx`, and `tests/e2e/hero-stats-scramble.spec.ts`.
- **Verified**:
  - Updated [tests/unit/rolling-number.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/rolling-number.test.tsx) (`4/4`) and [tests/e2e/hero-stats-rolling.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/hero-stats-rolling.spec.ts) (`3/3`) to assert hovering directly on `.hero-stat-label` leaves text, computed color, and bounding box unchanged (`0` children) while number rolling continues working cleanly.
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` errors/warnings), `npx vitest run --fileParallelism=false` (`21/21` files, `102/102` passed), and `npm run build` (`12/12` routes).
  - Full Playwright run against production `next start` (`127.0.0.1:3199`): `17` passed (`admin`, `auth`, `hero-stats-rolling` `3/3`, `pricing-rolling` `2/2`, `projects-gallery` `3/3`, `home.spec.ts` `6/6` public/responsive/word-wrap specs); `home.spec.ts:485` failed on populated dev `process_steps` (`#process` count `1`), leaving serial tests `14–17` unrun.
  - At-rest `.hero-stats-row` pixel diff (`max channel diff > 5`): **`0.0%`** (`0` changed pixels at `1440px`, `768px`, and `360px`).

---

### Products We Offer Button Removal

- **Removed Button & Unused Styles ([src/sections/ProductsCollage.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/ProductsCollage.tsx), [src/app/page.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/app/page.tsx), [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css))**:
  - Removed `<div className="products-cta-wrap">...</div>` (`Start a Project →` button), `ArrowRight` import, `sanitizeCtaHref`, and `ctaLabel` / `ctaHref` props from `ProductsCollage` and its caller in `src/app/page.tsx` while keeping `site_settings.products_cta_label` / `products_cta_href` intact in DB and admin settings.
  - Deleted unused `.btn-primary-light`, `.btn-primary-light:hover`, and `.products-cta-wrap` rules from [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css) after confirming nothing else in the repo uses them.
  - Preserved `.products-center-block` flex vertical centering inside the `100vh` sticky stage, `PRODUCTS_HEADING_OFFSET_PX` scroll transform, `2880px` desktop pin track height, and `-28px` boundary overlap into `#projects`. Navbar, menu overlay, and `#projects` closing links still reach `#contact`.
- **Verified**:
  - Updated [tests/unit/products-collage.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/products-collage.test.tsx) (`5/5`) and [tests/e2e/home.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/home.spec.ts) to assert zero `"Start a Project"` links inside `#products` while keeping sticky pinning, release, and `360px` zero-overflow intact.
  - `npm run format:check`, `npm run typecheck`, `npm run lint` (`0` errors/warnings), `npx vitest run --fileParallelism=false` (`21/21` files, `102/102` passed), and `npm run build` (`12/12` routes).
  - Full Playwright run against production `next start` (`127.0.0.1:3199`): `17` passed (`admin`, `auth`, `hero-stats-rolling` `3/3`, `pricing-rolling` `2/2`, `projects-gallery` `3/3`, `home.spec.ts` `6/6` public/responsive/word-wrap specs); `home.spec.ts:505` failed on populated dev `process_steps` (`#process` count `1`), leaving serial tests `14–17` unrun.

---

### Our Work in Motion (Marquee) Loading & Media Library Fix

- **Diagnosed Root Causes**:
  - `site_settings.marquee_media` in dev DB (seeded from `src/db/seed.ts` / `data/gifs.ts`) contained `21` legacy hotlinks on `https://motionsites.ai/assets/*.gif`. Direct requests to `motionsites.ai` returned `HTTP 404` (`Content-Type: text/html; charset=utf-8`), causing Chromium `net::ERR_BLOCKED_BY_ORB` (`naturalWidth: 0` broken icons) for the first `4` tiles per row (`8` total).
  - The remaining `34` tiles (`idx 4..41` at `x >= 1672px` after loop duplication) used `loading="lazy"` inside horizontally translated `translate3d` tracks and never initiated network requests.
  - `.mq-tile` lacked a sized placeholder frame and `onError` removal handler.
- **Implemented Fixes**:
  - Removed dead `https://motionsites.ai` host from CSP `img-src` and `images.remotePatterns` in [next.config.ts](file:///c:/vscode/stim/stim-portfolio-2/next.config.ts) (kept `https://res.cloudinary.com/<cloudName>/`, `https://images.higgs.ai`, and `https://shrug-person-78902957.figma.site`).
  - Stopped seeding dead `motionsites.ai` hotlinks in [src/db/seed.ts](file:///c:/vscode/stim/stim-portfolio-2/src/db/seed.ts) (`marqueeMedia: []`) and filtered legacy `motionsites.ai` fallback URLs in [src/lib/services/public-content.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/services/public-content.ts) so no third-party `motionsites.ai` files are hotlinked.
  - Added Cloudinary animated GIF-to-MP4 (`f_mp4,q_auto,w_420,c_limit`) and `so_0` poster URL helpers in [src/lib/media/urls.ts](file:///c:/vscode/stim/stim-portfolio-2/src/lib/media/urls.ts).
  - Updated [src/sections/Marquee.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/sections/Marquee.tsx) and [src/styles/globals.css](file:///c:/vscode/stim/stim-portfolio-2/src/styles/globals.css): `.mq-tile-frame` (`aspect-ratio: 14 / 9`, neutral `#111114` placeholder), `IntersectionObserver` (`rootMargin: '400px 0px'`), `loading="eager"` for visible/looping tiles, `onError` removal across both loop copies without layout gaps, muted `playsInline` `loop` `<video>` with poster & `prefers-reduced-motion` static first frame, and automatic full-section hide (`return null`) when empty or all tiles fail.
  - Enhanced [src/components/admin/SettingsAdminClient.tsx](file:///c:/vscode/stim/stim-portfolio-2/src/components/admin/SettingsAdminClient.tsx) with Media Library selection, row assignment, Up/Down ordering controls, alt text input, Clear All, and legacy external URL warning.
- **Verified**:
  - Added [tests/unit/marquee.test.tsx](file:///c:/vscode/stim/stim-portfolio-2/tests/unit/marquee.test.tsx) (`5/5` passed) and [tests/e2e/marquee.spec.ts](file:///c:/vscode/stim/stim-portfolio-2/tests/e2e/marquee.spec.ts) (`2/2` passed at `1440px` and `360px` on `npm start`).
  - Verified on `npm run build` + `npm start` (`127.0.0.1:3199`): empty state hides section with `0px` gap; populated Cloudinary + deliberately broken `/non-existent-marquee-tile.png` test removes the broken tile cleanly (`0` remaining, `8/8` loaded `naturalWidth > 0`, `0` CSP errors, `0` horizontal overflow at `1440px` and `360px`).
