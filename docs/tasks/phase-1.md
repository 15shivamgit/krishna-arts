# Phase 1: Project Setup (Next.js, redone)

**Goal:** A running Next.js 15 + TypeScript app with tooling, design tokens, base layout and the shared backend helpers.

The first Phase 1 (Vite `client/` + Express `server/`, commit 3b01485) is replaced; see DECISIONS.md 2026-10-16.

Read first: specs/02-architecture.md, specs/09-design.md, specs/12-backend-conventions.md, specs/13-kratavo-reuse.md, guides/02-coding-standards.md

## Tasks
- [ ] Branch `phase-1-nextjs`. Create the Next.js 15 app at the repo root (App Router, TypeScript strict, Tailwind, ESLint, `src/`, `@/` alias), Node 22 (`.nvmrc`)
- [ ] Install shadcn/ui, lucide-react, Zod, React Hook Form, next-intl; Prettier; scripts `lint`, `typecheck`, `test`, `format`
- [ ] Design tokens (gold palette) in `globals.css`/Tailwind config; fonts via `next/font` (Playfair Display, Poppins, Noto Sans Devanagari)
- [ ] next-intl: `/` English, `/hi` Hindi, `messages/en.json` + `hi.json`, language toggle in header
- [ ] Copy from Kratavo: `env.ts`, `prisma.ts` (Prisma 7 + MariaDB adapter, connected, no models yet), `api-response.ts`, `errors.ts`, `api-route.ts`, `security.ts`, `money.ts`, `slug.ts`, `pagination.ts`, `rate-limit.ts`, `utils.ts`, `components/ui/*`
- [ ] Security headers and Cloudinary image host in `next.config.ts`
- [ ] `GET /api/health` (database check) and show the result on the home page
- [ ] Logo assets from the chosen PNG: cropped transparent header logo, round emblem favicon/app icons (09-design.md)
- [ ] Base layout: header (logo, menu, cart and account icons, EN/हिं), mobile drawer, footer, floating WhatsApp button (placeholder number), 404 and error pages
- [ ] Gold page progress bar in the root layout; motion tokens and `Reveal` component; reduced-motion support (14-performance-and-motion.md)
- [ ] `next/image` configured for Cloudinary (AVIF/WebP, sizes)
- [ ] Vitest with tests for money and api-response
- [ ] Keep `.env.example` / `.env` in sync with `env.ts` (both already created at the root), README setup steps
- [ ] Delete `client/`, `server/`, `database/` once the new app runs

## Done when
`npm run dev`, `lint`, `typecheck`, `build`, `test` pass; home renders on 360px and desktop in both languages; env validation fails loudly when DATABASE_URL is missing; owner has tested.
