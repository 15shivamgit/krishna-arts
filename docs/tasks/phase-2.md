# Phase 2: Database

**Goal:** Full schema, migrations and an idempotent seed.

Read first: specs/03-data-model.md, specs/12-backend-conventions.md (Migrations and seed), specs/13-kratavo-reuse.md

## Tasks
- [ ] Write `prisma/schema.prisma` from 03-data-model.md (all models, enums, indexes, `@@map`)
- [ ] First migration `init`; second migration with CHECK constraints
- [ ] `src/lib/settings-schema.ts` with every key from 06-admin-module.md (Settings) and defaults
- [ ] `src/lib/db-transaction.ts` (`runTransaction` with P2034 retry)
- [ ] `prisma/seed.ts` (idempotent): admin from env, settings, 4 categories, 12 sample paintings with placeholder images, 2 banners, media, testimonials, About and artist story as `[Sample]` dummy text, logo URLs; dev only: 2 customers, orders in every status, custom requests in every status, contact messages
- [ ] Scripts: `db:migrate`, `db:deploy`, `db:seed`, `db:reset`, `db:studio`, `db:check`
- [ ] Database tests helper (separate test database) and a test that the seed runs twice without duplicates

## Done when
`npm run db:reset` builds a full dev database; Prisma Studio shows every table with sample rows; owner has tested.
