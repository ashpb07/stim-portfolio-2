# Stim Solutions — Portfolio & Full-Stack Platform

Built with **Next.js (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, **Drizzle ORM (Neon PostgreSQL)**, **Better Auth**, **Resend**, and **Cloudinary**.

## Local Setup

```bash
cp .env.example .env.local
npm install
npm run db:migrate
npm run db:seed
npm run db:create-admin
npm run dev
```

- Public site: `http://localhost:3000`
- Projects index: `http://localhost:3000/projects`
- Admin login: `http://localhost:3000/login`
- Admin dashboard: `http://localhost:3000/admin`

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Create a production Next.js build (never seeds or resets database)
- `npm run start` — Start the production Next.js server
- `npm run typecheck` — Run TypeScript compiler checks (`strict` + `noUncheckedIndexedAccess`)
- `npm run lint` — Run ESLint
- `npm run format` / `npm run format:check` — Format or check formatting with Prettier
- `npm run test` — Run unit and integration tests with Vitest
- `npm run test:e2e` — Run end-to-end Playwright browser tests
- `npm run db:generate` — Generate Drizzle SQL migrations into `drizzle/`
- `npm run db:migrate` — Apply pending migrations using `DATABASE_URL_UNPOOLED`
- `npm run db:seed` — Idempotently seed initial site settings, published services, and draft placeholders
- `npm run db:create-admin` — Idempotently create or activate the initial admin from `ADMIN_*`

## Documentation

- [Database Schema](docs/SCHEMA.md)
- [Deployment Runbook](docs/DEPLOY.md)
- [Build Progress](docs/PROGRESS.md)
