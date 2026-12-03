# Pre-Launch Content & Copy Checklist (`docs/CONTENT-TODO.md`)

Everything listed below is currently **placeholder, draft, or external sample content** and must be replaced or confirmed in `/admin` (or codebase where noted) **before** setting `ALLOW_INDEXING=true` in Production.

---

## 1. Draft Projects & Placeholder Images (`src/data/projects.ts` / `/admin/projects`)

- **Dev DB Draft Projects**: `NovaPay Dashboard`, `Aura Brand System`, and `Solaris Digital` were kept in `draft` status until you confirm whether any of them represent real client work or replace them with authentic case studies.
- **External `images.higgs.ai` URLs**: `src/data/projects.ts` seeds 9 sample project media attachments pointing to `https://images.higgs.ai/?...`. Upload owned high-resolution photography/renders to Cloudinary via `/admin/media`, attach them cleanly to published projects in `/admin/projects`, and assign collage flags where desired (`<= 20` images for `#products`).
- **Existing dev `media` row alt text**: Media item `stim-portfolio/rzb1roajt8yfi2jbdwuz` currently has an empty `altText` (`""`) — add descriptive alt text or attach real case-study media cleanly before publishing.

## 2. External Marquee GIFs (`src/data/gifs.ts` / `/admin/settings`)

- `src/db/seed.ts` populates `site_settings.marquee_media` with 21 external GIF reels hosted on `https://motionsites.ai/assets/` (~30+ MB total external GIF payload).
- Replace all 21 marquee entries with owned, lightweight MP4/WebP/Cloudinary showcase reels via **Admin → Site Settings** before launch (and once replaced, remove `https://motionsites.ai` from `img-src` / `remotePatterns` in `next.config.ts`).

## 3. External Decorative 3D Illustrations (`src/db/seed.ts` / `/admin/settings`)

- `site_settings.decorative_images` (`moon`, `p59`, `lego`, `grp` used around `#about` and hero accents) currently point to `https://shrug-person-78902957.figma.site/_components/v2/...`.
- Replace all 4 entries with owned artwork uploaded to Cloudinary via **Admin → Site Settings**, then remove `https://shrug-person-78902957.figma.site` from `next.config.ts`.

## 4. Draft Process Steps (`#process` / `/admin/process`)

- All 5 seeded timeline steps (`Discovery and Strategy`, `Design`, `Development`, `Testing and QA`, `Launch and Support`) are in `draft` status and hidden from public visitors.
- Edit titles, phase labels, week spans (`1–12`), and icons in `/admin/process`, then publish when confirmed.

## 5. Draft Pricing, Team, Testimonials & Hero Stats (`/admin/content`)

- **Services (5)**: Currently `published` (`Web Design & Development`, `UI / UX Design`, `Mobile Applications`, `Branding & Identity`, `AI & Automation`), but all 5 have empty `tags` arrays and `0` attached preview images. Add real capability pills and preview images if desired.
- **Pricing Plans (3)**: `Starter`, `Growth`, `Enterprise` remain `draft` (hidden cleanly on `/`). Confirm real packages/prices or leave hidden.
- **Team Members (4)**: `Alex Chen`, `Maya Patel`, `Jordan Lee`, `Sam Rivera` are fictional placeholders in `draft` status. Replace with real leadership/team profiles and avatars before publishing.
- **Hero Stats (3)**: `Projects Delivered`, `Happy Clients`, `Years Experience` remain `draft`. Update with verified metrics before publishing.
- **Testimonials (0)**: Seeded empty. Add and publish real client quotes when approved.

## 6. Contact Info, Social Links & Company Copy (`/admin/settings`)

- **Contact Email / Website / Hours**: Seeded as `hello@stimsolutions.com`, `www.stimsolutions.com`, and `Mon–Fri, 9am–6pm` — verify/update to your active inbox and business hours.
- **Social Links**: `{ x, linkedin, behance, github }` are seeded empty `{}` (icons hidden cleanly). Add official agency social profile URLs in `/admin/settings`.
- **Company Copy & SEO**: Review `heroHeadline`, `heroSubheadline`, `aboutText`, `footerTagline`, `seoTitle`, `seoDescription`, and custom `ogImage` if different from `/brand/generated/og-image.png`.

## 7. Legal Drafts (`/privacy` and `/terms`)

- Both `src/app/privacy/page.tsx` (`/privacy`) and `src/app/terms/page.tsx` (`/terms`) currently display a yellow **`DRAFT — Pending Legal Review`** banner and generic starter copy.
- Have your legal team / business owner review and replace the copy and remove the draft banner before public indexing.
