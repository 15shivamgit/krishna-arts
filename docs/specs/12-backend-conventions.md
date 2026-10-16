# Backend Conventions

Copied from Kratavo (`docs/04-api/error-handling.md`, `docs/03-database/indexes-and-conventions.md`), trimmed for Krishna Arts. Reuse the Kratavo files named here.

## Route handlers
Every handler is created through one of three wrappers (`src/lib/admin-route.ts`, `src/lib/api-route.ts`):
```ts
export const GET = adminRoute(async ({ searchParams }) => {
  const query = adminPaintingQuerySchema.parse(searchParamsToObject(searchParams))
  const page = await listAdminPaintings(query)
  return ok(page.items, page.meta)
})
```
- `adminRoute`: 401 anonymous, 403 customer (role re-read from DB), same-origin check on mutations.
- `userRoute`: 401 anonymous; handler must scope every query to `user.id`.
- `publicRoute`: same-origin check on mutations.
- All three run inside `handleRoute`, which turns `AppError` and `ZodError` into the standard error and anything else into a 500 with a request id.
- `tests/admin-endpoints.test.ts` finds every file under `src/app/api/admin` and asserts 401/403 for every method.

## Response format
Success: `{ "success": true, "data": ..., "meta": { "nextCursor": "...", "hasMore": true } }` (`meta` only on lists).
Error: `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Please check the highlighted fields.", "fields": { "price": "Enter a price" } } }`

| Status | code | When |
|---|---|---|
| 400 | VALIDATION_ERROR | Zod failure, with `fields` |
| 400 | BAD_REQUEST | malformed request |
| 401 | UNAUTHENTICATED | login required |
| 403 | FORBIDDEN | wrong role, not owner, bad origin |
| 404 | NOT_FOUND | missing, or belongs to someone else |
| 409 | CONFLICT | duplicate slug/email, total changed, status already changed |
| 409 | OUT_OF_STOCK | painting sold |
| 402 | PAYMENT_FAILED | signature or amount mismatch |
| 429 | RATE_LIMITED | with `Retry-After` |
| 503 | SERVICE_UNAVAILABLE | integration not configured (Cloudinary, Razorpay) |
| 500 | INTERNAL_ERROR | generic message + requestId; details only in logs |
Helpers: `ok(data, meta?)`, `fail(code, message, status?, fields?)`, `throw new AppError(code, message, { fields })`.
The UI shows `message`; forms map `fields` onto inputs.

## Validation
- Zod schemas in `src/lib/validations/<area>.ts`, shared by the form (zodResolver) and the route.
- `.strict()` on request bodies. Trim strings, cap lengths, coerce query numbers.
- Money enters as rupees in forms and is converted to paise once, in the schema (`MoneyInput` component + `rupeesToPaise`).

## Services
- One file per area in `src/services` (`paintings.ts`, `orders.ts`, ...). Services receive validated input and return plain objects (no Prisma Decimal or Date leaks to the client; convert in the service).
- Money- or stock-moving work runs in `runTransaction` (`src/lib/db-transaction.ts`, retries on P2034). No emails or external calls inside the callback; send them after commit.
- Status changes are conditional updates (`where: { id, status: expected }`); 0 rows updated -> 409 "Someone else changed this order, reload".

## Pagination
Cursor based (`src/lib/pagination.ts`): `take: limit + 1`, `cursor: { id }`, `skip: 1`, stable `orderBy` with `id` tiebreaker. Page sizes: shop 12, admin 20. "Load more" buttons, no page numbers.

## Settings
`src/lib/settings-schema.ts` holds `SETTING_DEFINITIONS`: key -> { schema, default }. The seed writes defaults; `getSettings()` reads with cache tag `settings`; admin PUT validates each key with `parseSetting`. Keys marked `[OWNER]` are placeholders until the owners give values (OPEN-QUESTIONS.md).

## Migrations and seed
- `npm run db:migrate` (dev), `db:deploy` (prod), `db:seed`, `db:reset` (dev only), `db:studio`.
- Every schema change is a named migration in Git; never edit an applied migration. New money/quantity columns get a CHECK constraint in their migration.
- `prisma/seed.ts` is idempotent: looks records up by a natural key and creates only if missing; never overwrites admin edits. Creates the admin from `SEED_ADMIN_EMAIL/PASSWORD`, settings defaults, categories, ~12 sample paintings with placeholder images, 2 banners, media items, testimonials, and in development only: 2 customers, sample orders in every status and custom requests in every status (so admin screens can be built before checkout exists).
- `database/schema.sql` and `database/seed.sql` from the old Phase 1 are deleted.

## Scripts (system cron in production)
- `job:cancel-unpaid`: cancel PENDING orders older than 30 min, restore stock.
- `job:purge-carts`: delete guest carts untouched for 30 days.

## Logging
`console.error` with request id for unexpected errors. Never log passwords, tokens, full payment payloads or addresses.
