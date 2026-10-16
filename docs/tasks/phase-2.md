# Phase 2: Database

**Goal:** Full schema, migrations and an idempotent seed.

Read first: specs/03-data-model.md, specs/12-backend-conventions.md (Migrations and seed), specs/13-kratavo-reuse.md

## Tasks
- [x] `prisma/schema.prisma` from 03-data-model.md: 23 models, 8 enums, indexes, `@@map` to snake_case tables
- [x] Migration `init`; migration `check_constraints` (16 CHECKs: stock, prices, sizes, order totals, custom-request budget/quote/advance, counters)
- [x] `src/lib/settings-schema.ts`: 41 keys from 06-admin-module.md with Zod schemas and defaults, `OWNER_KEYS`, sample-text detection
- [x] `src/lib/db-transaction.ts` (`runTransaction` with P2034 retry) and `src/lib/password.ts` (argon2) from Kratavo
- [x] `src/services/sequences.ts`: KA-2026-000001, KAC-2026-0001, KA-COA-2026-000001 from atomic counters (IST year)
- [x] `src/lib/size.ts`: "45.7 × 61 cm (18 × 24 in)" and Small/Medium/Large buckets
- [x] `prisma/seed.ts` (idempotent): admin from env, settings, 4 categories, 12 sample paintings with placeholder images and stock movements, 2 banners, 4 media, 3 testimonials, `[Sample]` About/artist text; dev only: 3 customers (Bihar, Mumbai, London), 6 orders (one per status), 9 custom requests (one per status), 3 messages
- [x] Placeholder images (`npm run db:placeholders`, `public/placeholders`, 10-22 KB each)
- [x] Scripts: `db:migrate`, `db:deploy`, `db:seed`, `db:reset`, `db:studio`, `db:check`, `db:placeholders`
- [x] Database tests on the dev database (read-only or rolled back): seed twice adds nothing, every status present, stock = sum of movements, totals, one payment parent, consecutive numbers, CHECK constraints

## Checked
- `npm run db:seed` twice: second run creates nothing. Counts: 4 users, 41 settings, 12 paintings, 24 images, 6 orders, 9 custom requests, 12 payments, 18 stock movements.
- 46 tests pass (9 files); lint, typecheck and build pass.

## Done when
`npm run db:reset` builds a full dev database; Prisma Studio shows every table with sample rows; owner has tested.
