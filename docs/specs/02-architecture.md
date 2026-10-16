# Architecture

One Next.js app serves the storefront, the admin panel and the API. Kratavo (`D:\Code\Kratavo`) uses the same architecture; reuse its code where 13-kratavo-reuse.md says so.

## Stack
| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 15, App Router | Server Components, Route Handlers, ISR for storefront pages |
| Language | TypeScript strict | No `any` |
| UI | Tailwind CSS, shadcn/ui (Radix), lucide-react | |
| Forms | React Hook Form + zodResolver | Same Zod schema as the API |
| i18n | next-intl | `/` English, `/hi` Hindi; admin English only |
| Database | MySQL 8, utf8mb4 | |
| ORM | Prisma 7 + `@prisma/adapter-mariadb` | Client in `src/generated/prisma`; migrations with `prisma migrate` |
| Auth | NextAuth v4, credentials, JWT sessions | Roles CUSTOMER, ADMIN |
| Passwords | argon2 (`@node-rs/argon2`) | |
| Validation | Zod 4 | `src/lib/validations/*` |
| Images | Cloudinary, signed direct uploads, no SDK | |
| Payments | Razorpay (online only) | Server-side verify + webhook |
| Email | Resend or Brevo via fetch; console in dev | |
| PDF | pdf-lib (+ embedded Noto fonts for certificate) | Invoice, packing slip, certificate, exports |
| Rate limit | Upstash Redis, in-memory fallback | |
| Charts | Recharts, admin only, dynamic import | |
| Tests | Vitest, Playwright | |
| Node | 22 or newer (24 on this machine) | |

## Folder structure
```
krishna-arts/
  docs/
  prisma/            schema.prisma, migrations/, seed.ts, seed-data/
  public/            logo, placeholder images, fonts for PDFs
  scripts/           db-check, db-reset, maintenance jobs (cron)
  src/
    app/
      [locale]/      storefront pages (home, shop, painting/[slug], cart, checkout, custom-order,
                     about, contact, policies, account/*, auth pages)
      admin/         admin panel (English only), layout runs requireAdminPage()
      api/           route handlers; api/admin/* all use adminRoute()
      sitemap.ts, robots.ts
    components/
      ui/            shadcn components
      layout/        header, footer, mobile menu, WhatsApp button
      storefront/    painting card, gallery, filters, cart
      admin/         admin shell, data table, uploader, forms per module
      account/ checkout/ auth/
    i18n/            next-intl config, messages/en.json, messages/hi.json
    lib/             prisma, env, auth, session, api-response, errors, admin-route, api-route,
                     money, slug, pagination, settings-schema, settings, cloudinary, razorpay,
                     email/, pdf/, export/, rate-limit, security, validations/
    services/        business logic and all database access
    types/
    middleware.ts
  tests/             vitest (unit + db)
  e2e/               playwright
```

## Layering rules
- `app/` routes stay thin: parse and validate input, call a service, return `ok()` / throw `AppError`.
- Business rules (stock, totals, shipping zone, status changes, payments) live in `src/services`, never in components.
- Database access only in `src/services` and `prisma/seed.ts`.
- Admin list screens are client components over `usePagedList` + the admin API; create/edit pages are server components that load the record and render a client form (Kratavo ADR-025).
- Storefront pages never read the session while rendering (keeps them static/ISR). Per-user bits (cart count, account link) load in the browser after hydration.

## Access control (three layers)
1. `src/middleware.ts` (`evaluateAccess`, JWT only): redirects `/admin/*` and `/account/*` to login, returns 401/403 JSON for `/api/admin/*` and `/api/account/*`.
2. Every route handler: `adminRoute()`, `userRoute()` or `publicRoute()`. `adminRoute` re-reads the role from the database, and all three apply the same-origin check on POST/PUT/PATCH/DELETE.
3. Server pages: `requireAdminPage()` in `app/admin/layout.tsx`, `requireUserPage()` in the account layout.

## Security
- Security headers in `next.config.ts`: CSP (self, Razorpay checkout, Cloudinary images, Google Analytics), HSTS, X-Frame-Options SAMEORIGIN, nosniff, Referrer-Policy, Permissions-Policy.
- Rate limits per IP: login/register 10 per 15 min, forgot password 5 per hour, contact 5 per hour, create order 20 per 10 min, search 60 per min.
- Generic auth errors (no "email not found"). Reset tokens: 32 random bytes, stored hashed, single use, 30 min.
- Uploads: signed by the server with folder and formats fixed (jpg, png, webp, max 5 MB).
- Admin-entered text is rendered as plain text (paragraphs split on blank lines), never as HTML.
- Secrets only in env, validated at boot in `src/lib/env.ts`.

## Payment safety rules
- Amount always computed on the server from the database (paintings + shipping setting); the client sends the total it saw only as a guard (409 if different).
- `confirmOnlinePayment` is the only code that marks a payment PAID; browser verify (HMAC of `order_id|payment_id`, timing-safe) and webhook (raw body signature, `WebhookEvent` unique `eventId`) both call it. Idempotent.
- Stock is decremented with a conditional update (`stock >= qty`) inside the order transaction run by `runTransaction` (retries on deadlock). Unpaid orders are auto-cancelled after 30 minutes by a cron script, which returns the stock.
- A payment that arrives for an already cancelled order is recorded as PAID, the order stays CANCELLED and the history says "Refund the customer manually".

## Caching
Storefront reads use `unstable_cache` with tags `paintings`, `painting:{slug}`, `categories`, `banners`, `media`, `testimonials`, `settings` and a 5 minute safety revalidate. Every admin mutation revalidates the tags it touches. Dashboard aggregates are cached 60 s.

## Environment variables (`.env` at repo root, documented in `.env.example`)
| Name | Needed from | Note |
|---|---|---|
| DATABASE_URL, SHADOW_DATABASE_URL | Phase 1 | `mysql://user:pass@localhost:3306/krishna_arts?allowPublicKeyRetrieval=true` locally; shadow database `krishna_arts_shadow` is for `prisma migrate dev` |
| NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_SITE_NAME | Phase 1 | |
| AUTH_SECRET, NEXTAUTH_URL | Phase 3 | `openssl rand -base64 32`; NEXTAUTH_URL required in production |
| SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD | Phase 2 | used only by the seed; 12+ chars in production |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME | Phase 4 | optional in dev (paste-URL fallback) |
| EMAIL_PROVIDER (resend/brevo), RESEND_API_KEY or BREVO_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO | Phase 3 | console transport in dev |
| UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, TRUSTED_PROXY_HOPS | Phase 3 | optional; in-memory fallback |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Phase 7 | test keys until launch |
| NEXT_PUBLIC_GA_ID | Phase 10 | optional |
Each phase makes its own variables required in `env.ts` (Kratavo ADR-014). Admin alert emails are a setting, not env.
