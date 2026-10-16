# API (Next.js Route Handlers, base path /api)

Format, error codes and wrappers: 12-backend-conventions.md.
Wrapper: (P) publicRoute, (U) userRoute, (A) adminRoute. Lists are cursor paginated (`?cursor=&limit=`).

## Auth (NextAuth + own routes)
- /api/auth/[...nextauth] (NextAuth credentials sign in/out)
- POST /api/auth/register?locale=en|hi (P, rate limited; locale picks the link language in the welcome email)
- POST /api/auth/forgot-password (P, rate limited, always the same answer; body `{ email, locale? }`)
- POST /api/auth/reset-password (P)

## Account (U)
- GET, PATCH /api/account/profile
- POST /api/account/change-password
- GET, POST /api/account/addresses; PATCH, DELETE /api/account/addresses/[id] (under /api/account so the middleware login check covers them; body `{ address, isDefault }`)

## Catalog (P)
Storefront pages read services directly on the server; these routes serve client-side filtering and search.
- GET /api/paintings?search=&category=&size=small|medium|large&minPrice=&maxPrice=(rupees)&sold=1&sort=newest|price-asc|price-desc&cursor=&limit=&locale=en|hi (Shop "Load more")
- Painting detail, categories and settings are read on the server only (no public API needed yet).

## Cart (cartRoute: user or signed guest cookie, merges on login)
- GET /api/cart?locale= (fresh prices and availability; never creates a cart)
- POST /api/cart/items `{ paintingId, quantity? }`; PATCH `{ quantity }`, DELETE /api/cart/items/[id] (each returns the whole cart)
- The merge happens inside every cart request once the visitor is signed in (no separate merge route).

## Checkout and payments
- POST /api/checkout/quote (U): totals for the chosen address
- POST /api/checkout/place-order (U, rate limited): `{ addressId, expectedTotal, idempotencyKey }` -> order + Razorpay order
- POST /api/payments/razorpay/verify (U)
- POST /api/payments/razorpay/failed (U)
- POST /api/payments/razorpay/retry (U) `{ orderNumber }`: pay again for the customer's own PENDING order (30 min)
- POST /api/webhooks/razorpay (no session; raw body + signature; idempotent)

## Orders (U)
- GET /api/orders (`cursor, limit`; own orders, newest first)
- GET /api/orders/[orderNumber] (own order only, otherwise 404; timeline without internal notes)
- POST /api/orders/[orderNumber]/cancel (`{ reason? }`; unpaid orders, or paid orders still PLACED; otherwise 409)
- GET /api/orders/[orderNumber]/invoice (PDF download)
- GET /api/orders/[orderNumber]/certificate/[itemId] (PDF download, after DELIVERED; otherwise 409)

## Custom requests (U)
- POST /api/uploads/custom-request/sign (signed upload for reference images, max 3)
- POST /api/custom-requests
- GET /api/custom-requests; GET /api/custom-requests/[id]
- POST /api/custom-requests/[id]/respond `{ accept: boolean, reason? }`
- POST /api/custom-requests/[id]/pay (advance, full or balance -> Razorpay order)

## Contact (P, rate limited)
- POST /api/contact `{ name, email, phone?, message, website? }` (5 per hour per IP; `website` is a honeypot: when filled, nothing is stored)

## Admin (A, all under /api/admin)
| Area | Routes |
|---|---|
| Dashboard | GET /dashboard |
| Uploads | POST /upload/sign, DELETE /upload `{ publicId, url? }` (server-side Cloudinary delete, our folder only, refused while the image is in use) |
| Paintings | GET, POST /paintings; GET, PATCH, DELETE /paintings/[id] (PATCH: full form with `expectedUpdatedAt`, or `{ isPublished }` / `{ isFeatured }`); POST /paintings/[id]/stock `{ action: "sold", note }` or `{ action: "adjust", stock, note? }` |
| Categories | GET, POST /categories; PATCH, DELETE /categories/[id]; POST /categories/reorder |
| (content) | Categories, banners, media, testimonials: lists are returned whole (no cursor); PATCH `{ enabled }` switches active/published |
| Banners | GET, POST /banners; PATCH, DELETE /banners/[id]; POST /banners/reorder |
| Media | GET, POST /media; PATCH, DELETE /media/[id]; POST /media/reorder |
| Testimonials | GET, POST /testimonials; PATCH, DELETE /testimonials/[id]; POST /testimonials/reorder |
| Orders | GET /orders (`search, status, payment, zone, from, to`; no status = all except unpaid); GET, PATCH /orders/[id] (`{ from, to, courierName?, trackingNumber?, note? }`, `{ courierName, trackingNumber }` or `{ note }`); POST /orders/[id]/cancel; POST /orders/[id]/mark-refunded; GET /orders/[id]/invoice; GET /orders/[id]/packing-slip; GET /orders/[id]/certificate/[itemId] |
| Custom requests | GET /custom-requests; GET, PATCH /custom-requests/[id] (`{ from, to, courierName?, trackingNumber? }` or `{ note }`); POST /custom-requests/[id]/quote `{ quotedPrice, advancePercent, estimatedDays, message? }`; POST /custom-requests/[id]/cancel `{ from, reason }` |
| Customers | GET /customers; GET, PATCH /customers/[id] (isActive, role) |
| Messages | GET /messages; PATCH, DELETE /messages/[id] |
| Settings | GET, PUT /settings (only the keys sent; each validated); GET /settings/sample-certificate (PDF) |
| Export | GET /export/[resource]?format=csv\|xlsx\|pdf&<list filters> (orders, paintings, customers, custom-requests; up to 10,000 rows) |
