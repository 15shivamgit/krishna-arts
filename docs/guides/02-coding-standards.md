# Coding Standards

Same rules as Kratavo; details in specs/12-backend-conventions.md.

## General
- TypeScript strict, no `any`. ES modules. Prettier + ESLint clean.
- Small files, small functions, clear names. Comment only the "why".
- Never hardcode secrets. Use `.env`, document every variable in `.env.example`, validate in `src/lib/env.ts`.
- Money is integer paise everywhere except the input field and the display.

## Frontend (Next.js App Router)
- Server Components by default; `"use client"` only for interactive islands.
- Folders: `app/`, `components/{ui,layout,storefront,admin,account,checkout,auth}`, `hooks/`, `i18n/`.
- Storefront text goes through next-intl (`en.json` + `hi.json`). No hardcoded strings on customer pages. Admin text is English.
- Forms: React Hook Form + zodResolver with the shared schema; show field errors from the API.
- Mobile-first, test at 360px. Loading, empty and error states on every data view.
- Images through `next/image` (Cloudinary) with width/height or `fill` + `sizes`.

## Backend (Route Handlers + services)
- Every route uses `adminRoute`, `userRoute` or `publicRoute`. Routes stay thin; logic in `src/services`; Prisma only in services and the seed.
- Validate every input with Zod. Prisma only; raw SQL only through tagged `$queryRaw`.
- Throw `AppError` for expected failures; never return stack traces.
- Money/stock work in `runTransaction`; emails after commit.
- Schema changes only through `prisma migrate dev`.

## Tests
- Vitest for rules and services (database tests use a separate test database). Playwright for smoke flows.
- Every bug fix gets a test.

## Git
- Branch per phase (`phase-4-admin-a`). Commits: `feat: ...`, `fix: ...`, `docs: ...`, `test: ...`. One commit per finished task.
