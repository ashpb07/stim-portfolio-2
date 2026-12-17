# Pre-Launch Content & Copy Checklist (`docs/CONTENT-TODO.md`)

Everything below reflects **placeholder, sample, or unconfirmed copy/assets** that must be reviewed and replaced or confirmed in `/admin` (or source files where noted) **before** setting `ALLOW_INDEXING=true` in Production.

---

## 1. Sample Projects & Placeholder Images (`src/data/projects.ts` / `/admin/projects`)

- **Seeded Starter Projects**: `NovaPay Dashboard`, `Aura Brand System`, and `Solaris Digital` are seeded as `draft` by `src/db/seed.ts` (and toggled/published on the dev database for layout testing). Replace them with confirmed case studies, real project URLs, and deliverables or revert unused samples to `draft`.
- **External `images.higgs.ai` URLs**: `src/data/projects.ts` falls back to 9 external placeholder URLs on `https://images.higgs.ai/?...`. Upload owned high-resolution photography/renders to Cloudinary via `/admin/media`, attach them to published projects in `/admin/projects`, assign collage visibility (`show_in_products_collage`) where desired for `#products`, and later remove `images.higgs.ai` from `next.config.ts`.
- **Dev Media Alt Text**: Review all media items in `/admin/media` and ensure descriptive `altText` is populated before publishing.

## 2. "Our Work in Motion" Marquee Media (`/admin/settings`)

- `src/db/seed.ts` seeds `site_settings.marquee_media` empty (`[]`), and `public-content.ts` automatically filters legacy `motionsites.ai` hotlinks so the section hides cleanly (`return null`) when no owned items exist.
- Note: Existing rows on long-lived dev databases may still contain legacy entries in `site_settings.marquee_media`; clear or replace them via **Admin → Site Settings** with owned Cloudinary images/videos/GIFs (`<= 420px` auto-optimized) if you want the marquee shown.

## 3. Decorative 3D Illustrations (`#about` / `/admin/settings`)

- `src/db/seed.ts` populates `site_settings.decorative_images` (`moon`, `p59`, `lego`, `grp`) with placeholder URLs hosted on `https://shrug-person-78902957.figma.site/_components/v2/...`.
- Replace all 4 entries with owned artwork uploaded to Cloudinary via **Admin → Site Settings**, then remove `shrug-person-78902957.figma.site` from `next.config.ts`.

## 4. Process Timeline Steps (`#process` / `/admin/process`)

- Seeded timeline steps (`Discovery and Strategy`, `Design`, `Development`, `Testing and QA`, `Launch and Support`) start as `draft` (hidden on `/`). Confirm real milestones, week ranges (`1–12`), and Lucide icon keys in `/admin/process`, then publish.

## 5. Services, Pricing, Team, Testimonials & Hero Stats (`/admin/content`)

- **Services (5)**: Core offerings (`Web Design & Development`, `UI / UX Design`, `Mobile Applications`, `Branding & Identity`, `AI & Automation`) are seeded `published`, with empty `tags` arrays and `0` preview media items. Add confirmed capability pills (`<= 8`) and preview assets in `/admin/content` + `/admin/media`.
- **Pricing Plans (3)**: Seeded starter plans (`Starter`, `Growth`, `Enterprise` with sample pricing numbers in `src/data/pricing.ts`) are `draft` on fresh seeds and contain unconfirmed sample pricing. Replace with confirmed package figures (plus optional billing toggle labels and alternate prices) or leave `draft` to hide `#pricing`.
- **Hero Stats (3)**: Sample counters (`50+`, `30+`, `5+`) start `draft` on fresh seeds; update with verified figures before publishing.
- **Team Members (4)**: `Alex Chen`, `Maya Patel`, `Jordan Lee`, and `Sam Rivera` are fictional placeholders seeded as `draft`. Replace with real team profiles and avatars before publishing.
- **Testimonials (0)**: Seeded empty; add and publish verified client quotes only when approved.

## 6. Contact Settings, Social Links & Section Copy (`/admin/settings`)

- **Contact Settings**: Seeded defaults are `contactEmail`, `contactWebsite`, and `contactHours` placeholders in `src/db/seed.ts`; update to confirmed agency contact details in `/admin/settings`. Notice `#contact` heading (`Contact`), eyebrow (`Let's Talk`), intro sentence, and optional phone chip currently default in `src/sections/Contact.tsx` rather than `site_settings` database fields.
- **Social Links**: `{ x, linkedin, behance, github }` default to `{}` (hidden cleanly); populate verified profile URLs in `/admin/settings`.
- **Section Visibility (`section_visibility`)**: Verify **Projects** toggle state in `/admin/settings` before launch (`Products we offer` remains controlled by `project_media.show_in_products_collage` independently).
- **SEO Defaults**: Confirm `seoTitle`, `seoDescription`, and custom `ogImage` (defaults to `/brand/generated/og-image.png`).

## 7. Legal Drafts (`/privacy` and `/terms`)

- `src/app/privacy/page.tsx` (`/privacy`) and `src/app/terms/page.tsx` (`/terms`) currently render an explicit **`DRAFT — Pending Legal Review`** notice and starter template copy.
- Replace both pages with counsel-approved legal text and remove the draft banner before production indexing.
