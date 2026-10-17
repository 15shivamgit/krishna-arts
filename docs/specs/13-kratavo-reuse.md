# Reusing Kratavo

Kratavo is the owner's earlier store, same stack, tested and in production shape.
- Local: `D:\Code\Kratavo` (private repo github.com/15shivamgit/Kratavo)
- Read its docs first: `docs/02-architecture/architecture-decisions.md` (ADR-001 to 050), `docs/04-api/error-handling.md`, `docs/05-features/admin-*.md`.

## How to reuse
1. Copy the file, then rename Kratavo -> Krishna Arts, `kratavo/` Cloudinary folder -> `krishna-arts/`, `KRV` -> `KA`.
2. Delete what we don't have: GST, COD, coupons, variants, brands, tags, pincodes, reviews, wishlist, newsletter, SMS/OTP, Google login, guest checkout, dark mode.
3. Rename Product -> Painting and adapt fields (03-data-model.md).
4. Keep its tests for the parts you keep; they are the proof the copy still works.
Never copy Kratavo's content (text, images, brand colours, policies).

## Copy almost as is
| Kratavo file(s) | For |
|---|---|
| `src/lib/api-response.ts`, `errors.ts`, `admin-route.ts`, `api-route.ts`, `security.ts`, `request.ts`, `client-ip.ts` | route wrappers, error format, CSRF |
| `src/lib/env.ts` | Zod env validation (change the variable list) |
| `src/lib/prisma.ts`, `db-transaction.ts`, `db-errors.ts`, `prisma.config.ts` | Prisma 7 client, retrying transactions |
| `src/lib/auth.ts`, `auth-adapter.ts`, `auth-token.ts`, `session.ts`, `session-validity.ts`, `password.ts`, `route-access.ts`, `src/middleware.ts`, `secure-cookie.ts`, `redirect.ts` | NextAuth credentials, roles, 12 h admin session (remove Google parts) |
| `src/lib/rate-limit.ts` | Upstash + memory fallback |
| `src/lib/pagination.ts`, `slug.ts`, `money.ts`, `utils.ts`, `csv.ts` | helpers |
| `src/lib/settings-schema.ts`, `settings.ts`, `src/services/settings.ts` | settings registry (replace keys with ours) |
| `src/lib/cloudinary.ts`, `components/admin/cloudinary-upload.ts`, `image-uploader.tsx`, `image-url-field.tsx`, `/api/admin/upload/*` | signed uploads |
| `src/lib/email/*` | Resend/Brevo/console transports |
| `src/lib/pdf/pdf-kit.ts`, `invoice-pdf.ts`, `packing-slip-pdf.ts`, `src/lib/export/*`, `services/exports.ts`, `components/admin/export-menu.tsx` | PDFs and exports (remove GST lines; add certificate) |
| `src/lib/razorpay.ts`, `services/payment-gateway.ts`, `services/payments.ts`, `/api/payments/razorpay/*`, `/api/webhooks/razorpay` | payments (remove COD) |
| `src/lib/cart-token.ts`, `cart-route.ts`, `services/cart.ts` | signed guest cart + merge (remove variants, coupons) |
| `services/order-sequences.ts`, `order-cancel.ts`, `stock.ts`, `src/lib/order-status.ts` | numbering, cancel, stock moves, forward-only status |
| `components/admin/admin-shell.tsx`, `data-table.tsx`, `use-paged-list.ts`, `confirm-dialog.tsx`, `page-header.tsx`, `stat-card.tsx`, `count-up.tsx`, `sales-chart*.tsx`, `money-input.tsx`, `sortable-list.tsx`, `slug-change-warning.tsx`, `form-utils.ts` | admin UI kit |
| `components/ui/*` | shadcn components incl. toast, sheet, tabs |
| `scripts/db-check.ts`, `db-reset.ts`, `cancel-unpaid-orders.ts`, `purge-guest-carts.ts` | scripts |
| `tests/admin-endpoints.test.ts`, `tests/helpers/db.ts`, `e2e/admin.setup.ts`, `playwright.config.ts`, `vitest` config | test setup |
| `next.config.ts` | security headers, image hosts |

## Adapt (same idea, our rules)
| Kratavo | Krishna Arts change |
|---|---|
| `products-list.tsx`, `product-form.tsx` (1,289 lines) | paintings list and a much shorter form: no variants, tags, related, GST, MRP |
| `categories-manager.tsx` | flat list, no subcategories |
| `banners-manager.tsx` | add HI fields, max 3 active |
| `orders-list.tsx`, `order-actions.tsx`, `services/orders.ts` | our statuses (PLACED, PACKED, SHIPPED, DELIVERED), no COD/OFD, add certificate |
| `customers-list.tsx`, `customer-status-button.tsx` | add make/remove admin |
| `messages-inbox.tsx` | as is, our fields |
| `settings-manager.tsx` | our tabs (06-admin-module.md) |
| `services/dashboard.ts` | our cards; include custom-order payments in sales |
| `checkout-quote.ts`, `services/checkout.ts` | zone shipping, no GST/COD/coupon |
| storefront components (`product-card`, `product-gallery`, `image-zoom`, `share-button`, `whatsapp-button`, `catalog-controls`, `empty-state`) | painting fields, bilingual text |

## New in Krishna Arts (no Kratavo equivalent)
Custom requests (customer form, quote, advance/balance payments, admin module), certificate of authenticity PDF, media items, testimonials manager, shipping zones, Hindi (next-intl).
