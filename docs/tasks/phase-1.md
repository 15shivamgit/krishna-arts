# Phase 1: Project Setup (Next.js, redone)

**Goal:** A running Next.js 15 + TypeScript app with tooling, design tokens, base layout and the shared backend helpers.

The first Phase 1 (Vite `client/` + Express `server/`, commit 3b01485) is replaced; see DECISIONS.md 2026-10-16.

Read first: specs/02-architecture.md, specs/09-design.md, specs/12-backend-conventions.md, specs/13-kratavo-reuse.md, guides/02-coding-standards.md

## Tasks
- [x] Branch `phase-1-nextjs`. Next.js 15 app at the repo root (App Router, TypeScript strict, Tailwind 3, ESLint, `src/`, `@/` alias); `.nvmrc` 24 (Node 22+ supported)
- [x] shadcn-style UI kit (Radix, cva), lucide-react, Zod, next-intl; Prettier; scripts `lint`, `typecheck`, `test`, `format`, `db:check`. React Hook Form is added in Phase 3 with the first form.
- [x] Design tokens (gold, maroon, navy) in `globals.css` + Tailwind config; fonts via `next/font` (Playfair Display, Poppins; Noto Sans Devanagari only on Hindi pages)
- [x] next-intl: `/` English, `/hi` Hindi, `src/i18n/messages/en.json` + `hi.json`, EN/हिं toggle in header and drawer
- [x] Copied from Kratavo: `env.ts` (our variables), `prisma.ts` (Prisma 7 + MariaDB adapter), `api-response.ts`, `errors.ts` (no coupon/pincode codes), `security.ts`, `money.ts`, `slug.ts`, `pagination.ts`, `rate-limit.ts` (our limits), `client-ip.ts`, `request.ts`, `utils.ts`, `navigation-click.ts`, `instrumentation.ts`, `components/ui/*`. `api-route.ts` moves to Phase 3 because it needs the session.
- [x] Security headers and Cloudinary image host in `next.config.ts`
- [x] `GET /api/health` (database check) and the result on the home page
- [x] Logo assets from the chosen PNG: transparent full logo and emblem (`public/brand`), favicon and apple icon (`src/app/icon.png`, `apple-icon.png`), all small (7–94 KB)
- [x] Base layout: header (emblem + "Krishna Arts" text, menu, account and cart icons, EN/हिं), mobile drawer, maroon footer, floating WhatsApp button (opens Contact until a number is set), localized 404, error pages
- [x] Gold page progress bar; motion tokens, `Reveal`, gold sheen, hover lift; reduced-motion support
- [x] `next/image` configured for Cloudinary (AVIF/WebP)
- [x] Vitest: money, api-response, env validation, navigation-click (23 tests)
- [x] `.env.example` / `.env` in sync with `env.ts`; README setup steps
- [x] Deleted `client/`, `server/`, `database/`

## Checked
- `npm run lint`, `typecheck`, `test`, `build` pass. Home first-load JS 136 KB (budget 150 KB); all store pages static.
- `/api/health` returns `database: ok` against MySQL 8.4 on port 3306.
- 360px: no horizontal scroll in English and Hindi; drawer menu works. Desktop 1366px checked.
- Unknown pages return a real 404 (English and Hindi); security headers present.

## Done when
`npm run dev`, `lint`, `typecheck`, `build`, `test` pass; home renders on 360px and desktop in both languages; env validation fails loudly when DATABASE_URL is missing; owner has tested.
