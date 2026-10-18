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
- Shop and GET /api/paintings also take `tag` (a hashtag, with or without "#"); `search` matches hashtags too (2026-10-18).
Storefront pages read services directly on the server; these routes serve client-side filtering and search.
- GET /api/paintings?search=&category=&size=small|medium|large&minPrice=&maxPrice=(rupees)&sold=1&sort=newest|price-asc|price-desc&cursor=&limit=&locale=en|hi (Shop "Load more")
- Painting detail, categories and settings are read on the server only (no public API needed yet).

## Cart (cartRoute: user or signed guest cookie, merges on login)
- GET /api/cart?locale= (fresh prices and availability; never creates a cart)
- POST /api/cart/items `{ paintingId, quantity? }`; PATCH `{ quantity }`, DELETE /api/cart/items/[id] (each returns the whole cart)
- The merge happens inside every cart request once the visitor is signed in (no separate merge route).

## Checkout and payments
- POST /api/checkout/quote (U) `{ addressId, couponCode? }`: totals for the chosen address; lines carry `unitPrice` (offer price while an offer runs) and `listPrice`; `discount`, `coupon`, or `couponProblem` (+ `couponMinOrder`) when the code cannot be used
- POST /api/checkout/place-order (U, rate limited): `{ addressId, expectedTotal, idempotencyKey, note?, couponCode? }` -> order + Razorpay order; a coupon that stopped working gives CONFLICT with `fields.couponCode` = the problem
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

## Reviews (U, 2026-10-18)
- POST /api/uploads/review/sign (signed upload to `krishna-arts/reviews`, 30 per hour)
- POST /api/reviews `{ orderItemId, rating (1-5), body (10-1500), photoUrl? (only our reviews folder) }` (10 per hour). The line must be in the caller's own DELIVERED order, otherwise 403 with `fields._ = "validation.reviewNotAllowed"`. A second review of the same painting edits the first; every new or edited review is PENDING. Returns `{ id, paintingId, rating, body, photoUrl, status }` (201).

## Custom requests (U)
Requests are addressed by their number (`KAC-2026-0001`); another customer's number is a 404.
- POST /api/uploads/custom-request/sign (signed upload to `krishna-arts/custom-requests`, 30 per hour)
- POST /api/custom-requests `{ description, size?, colors?, budgetMin?, budgetMax? (paise), neededBy? (YYYY-MM-DD, after today), images: url[] (max 3, only our Cloudinary folder) }` (5 per hour; a resend within 10 minutes returns the same request)
- GET /api/custom-requests (`cursor, limit`); GET /api/custom-requests/[requestNumber]
- POST /api/custom-requests/[requestNumber]/respond `{ accept: true, addressId }` or `{ accept: false, reason? }` (QUOTED only; returns `{ status, due }`)
- POST /api/custom-requests/[requestNumber]/pay `{ expectedAmount }` (advance, full price or balance, computed on the server -> Razorpay order; a different amount is 409 with `fields.expectedAmount`). Completed by /api/payments/razorpay/verify or the webhook, like orders

## Viewer and wishlist
- GET /api/viewer (P): `{ user: { name, image } | null, wishlist: paintingId[] }` for the header after the page loads (guests get `user: null`, no 401)
- POST /api/wishlist (U) `{ paintingId }` (public paintings only; saving twice is fine; up to 200); DELETE /api/wishlist/[paintingId] (U)
- POST /api/uploads/avatar/sign (U, 30 per hour); PUT /api/account/avatar (U) `{ image: url | null }` (only our `krishna-arts/avatars` folder; the old photo is deleted)

## Newsletter (P, rate limited)
- POST /api/newsletter `{ email, website? }` (5 per hour per IP; same answer for new and known addresses; `website` is a honeypot)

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
| Blog | GET, POST /blog (`search, type, published`); GET, PATCH, DELETE /blog/[id] (PATCH: full form with `expectedUpdatedAt`, or `{ isPublished }` / `{ isFeatured }`) |
| Banners | GET, POST /banners; PATCH, DELETE /banners/[id]; POST /banners/reorder |
| Media | GET, POST /media; PATCH, DELETE /media/[id]; POST /media/reorder |
| Testimonials | GET, POST /testimonials; PATCH, DELETE /testimonials/[id]; POST /testimonials/reorder |
| Coupons | GET, POST /coupons; PATCH, DELETE /coupons/[id] (PATCH `{ enabled }` switches it on/off; DELETE only when no order used it) |
| Orders | GET /orders (`search, status, payment, zone, from, to`; no status = all except unpaid); GET, PATCH /orders/[id] (`{ from, to, courierName?, trackingNumber?, note? }`, `{ courierName, trackingNumber }` or `{ note }`); POST /orders/[id]/cancel; POST /orders/[id]/mark-refunded; GET /orders/[id]/invoice; GET /orders/[id]/packing-slip; GET /orders/[id]/certificate/[itemId] |
| Custom requests | GET /custom-requests; GET, PATCH /custom-requests/[id] (`{ from, to, courierName?, trackingNumber? }` or `{ note }`); POST /custom-requests/[id]/quote `{ quotedPrice, advancePercent, estimatedDays, message? }`; POST /custom-requests/[id]/cancel `{ from, reason }` |
| Customers | GET /customers; GET, PATCH /customers/[id] (isActive, role) |
| Messages | GET /messages; PATCH, DELETE /messages/[id] |
| Reviews | GET /reviews?status=PENDING|APPROVED|REJECTED (cursor); PATCH /reviews/[id] `{ status: APPROVED | REJECTED }`; DELETE /reviews/[id] (all revalidate `reviews` and the painting) |
| Subscribers | GET /subscribers (`search`); DELETE /subscribers/[id] |
| Settings | GET, PUT /settings (only the keys sent; each validated); GET /settings/sample-certificate (PDF) |
| Export | GET /export/[resource]?format=csv\|xlsx\|pdf&<list filters> (orders, paintings, customers, custom-requests, subscribers; up to 10,000 rows) |
