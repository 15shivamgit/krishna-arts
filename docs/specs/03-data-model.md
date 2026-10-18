# Data Model (Prisma, MySQL 8)

`prisma/schema.prisma` is the source of truth (written in Phase 2). Conventions in 12-backend-conventions.md: `cuid()` ids, money in integer paise, models PascalCase mapped to snake_case plural tables, columns camelCase, `createdAt`/`updatedAt` on mutable tables, enums UPPER_SNAKE_CASE.

## Enums
- Role: CUSTOMER, ADMIN
- OrderStatus: PENDING (awaiting payment), PLACED (paid), PACKED, SHIPPED, DELIVERED, CANCELLED
- PaymentStatus: PENDING, PAID, FAILED, REFUNDED
- PaymentKind: FULL, ADVANCE, BALANCE
- CustomStatus: REQUESTED, QUOTED, ACCEPTED, DECLINED, IN_PROGRESS, READY, SHIPPED, DELIVERED, CANCELLED
- ShippingZone: BIHAR, REST_OF_INDIA, INTERNATIONAL
- StockReason: INITIAL, SALE, CANCEL_RESTORE, SOLD_OFFLINE, ADJUSTMENT
- MediaType: NEWS, MELA, VISIT

## Accounts
- **User** (`users`): id, name, email (unique), phone, passwordHash, role, isActive, passwordChangedAt?, lastLoginAt?, createdAt, updatedAt
- **PasswordResetToken**: id, userId, tokenHash (unique), expiresAt, usedAt?, createdAt
- **Address**: id, userId, fullName, phone, line1, line2?, city, state, pincode, country (ISO code, default "IN"), isDefault, createdAt, updatedAt

## Catalog
- **Category**: id, nameEn, nameHi?, slug (unique), imageUrl?, sortOrder, isActive, deletedAt?, createdAt, updatedAt parentId? (self relation "CategoryTree", Restrict; one level, enforced in services/categories.ts; 2026-10-18).
- **Painting**: id, slug (unique), titleEn, titleHi?, descriptionEn?, descriptionHi?, categoryId, price (Int paise), offerPrice? (paise, below price), offerStartsAt?, offerEndsAt? (2026-10-18), widthCm (Decimal 5,1), heightCm (Decimal 5,1), sizeNote?, material, isFramed, weightGrams?, dispatchDays (default 3), stock (default 1), isFeatured, isPublished, metaTitle?, metaDescription?, deletedAt?, createdAt, updatedAt. Index (categoryId, isPublished, deletedAt), (isFeatured, isPublished). Sold = `stock = 0`.
- **PaintingImage**: id, paintingId, url, publicId? (Cloudinary, for deletion), alt?, sortOrder. First by sortOrder is the cover.
- **Tag** (2026-10-18): id, slug (unique, lower case, no "#", letters of any script, words joined by "-"), createdAt. **PaintingTag**: paintingId, tagId (composite key), sortOrder; cascades with the painting or tag.
- **StockMovement**: id, paintingId, change (Int, + or -), reason, note?, orderId?, adminId?, createdAt

## Cart
- **Cart**: id, userId? (unique), guestToken? (unique), createdAt, updatedAt
- **CartItem**: id, cartId, paintingId, quantity, createdAt. Unique (cartId, paintingId). No price stored (Kratavo ADR-033).

## Orders and payments
- **SequenceCounter**: name (PK, e.g. `order-2026`, `custom-2026`, `certificate-2026`), lastNumber. Incremented atomically by `src/services/sequences.ts`.
- **Order**: id, orderNumber (unique, `KA-2026-000001`), userId, status, paymentStatus, addressSnapshot (Json), shippingZone, subtotal (after offers), shippingCharge, discount (coupon, default 0), couponId? (SetNull), couponCode? (as used), total = subtotal + shippingCharge - discount (all paise, CHECK), courierName?, trackingNumber?, customerNote?, idempotencyKey (unique), placedAt?, packedAt?, shippedAt?, deliveredAt?, cancelledAt?, cancelReason?, createdAt, updatedAt. Index (userId, createdAt), (status, createdAt).
- **Coupon** (2026-10-18): id, code (unique, upper case), note?, kind (PERCENT | FLAT), value (1-90 % or paise), maxDiscount? (paise, PERCENT), minOrder? (paise, on paintings not on offer), startsAt?, endsAt?, firstOrderOnly, usageLimit?, perCustomerLimit? (default 1), isActive, createdAt, updatedAt. A use = an order with it that is not cancelled.
- **OrderItem**: id, orderId, paintingId, titleSnapshot, slugSnapshot, imageSnapshot?, sizeSnapshot, materialSnapshot, unitPrice (what was charged), listPrice? (regular price when an offer applied), quantity, certificateNumber? (unique, set at DELIVERED, `KA-COA-2026-000123`)
- **OrderStatusHistory**: id, orderId, fromStatus?, toStatus, note?, adminId?, createdAt. Notes starting `[internal] ` are hidden from customers.
- **Payment**: id, orderId?, customRequestId? (exactly one is set; enforced by the payment services and tested, because MySQL refuses CHECKs on cascading foreign-key columns), kind, amount, status, razorpayOrderId (unique), razorpayPaymentId? (unique), failureReason?, paidAt?, createdAt, updatedAt
- **WebhookEvent**: id, eventId (unique), type, receivedAt

## Custom orders
- **CustomRequest**: id, requestNumber (unique, `KAC-2026-0001`), userId, description, size?, colors?, budgetMin?, budgetMax? (paise), neededBy? (Date), status, quotedPrice?, advancePercent?, estimatedDays?, adminMessage?, declineReason?, courierName?, trackingNumber?, addressSnapshot? (Json, chosen when accepting the quote), quotedAt?, acceptedAt?, deliveredAt?, createdAt, updatedAt. Index (userId, createdAt), (status, createdAt).
- **CustomRequestImage**: id, requestId, url, sortOrder (max 3 per request)
- **CustomRequestHistory**: id, requestId, fromStatus?, toStatus, note?, adminId?, createdAt

## Content
- **Banner**: id, imageUrl, mobileImageUrl?, titleEn, titleHi?, subtitleEn?, subtitleHi?, ctaLabelEn?, ctaLabelHi?, ctaHref?, sortOrder, isActive, startsAt?, endsAt?, createdAt, updatedAt. At most 3 active.
- **MediaItem**: id, type, titleEn, titleHi?, url? (news link or YouTube), imageUrl?, date?, isPublished, sortOrder, createdAt, updatedAt
- **BlogPost**: id, slug (unique), type (STORY, PHOTOS, VIDEO, NEWSPAPER), titleEn, titleHi?, excerptEn?, excerptHi?, bodyEn?, bodyHi? (Text), videoUrl? (YouTube), sourceName?, sourceUrl?, publishedAt (Date), isPublished, isFeatured, metaTitle?, metaDescription?, createdAt, updatedAt. Index (isPublished, publishedAt), (isPublished, type, publishedAt).
- **BlogImage**: id, postId, url, publicId?, alt?, sortOrder (max 20 per post; the first is the cover)
- **WishlistItem**: id, userId, paintingId, createdAt. Unique (userId, paintingId); deleted with the user or the painting.
- **NewsletterSubscriber**: id, email (unique), locale (en/hi), createdAt
- **Testimonial**: id, name, city?, quoteEn, quoteHi?, photoUrl? (the buyer), homePhotoUrl? (the painting on their wall, 2026-10-18), rating? (1-5 stars, 2026-10-18), isPublished, sortOrder, createdAt, updatedAt
- **Review** (2026-10-18): id, paintingId, userId, orderItemId (unique; the delivered order line that proves the purchase), rating (1-5, DB CHECK), body, photoUrl? (Cloudinary `krishna-arts/reviews` only), status PENDING | APPROVED | REJECTED, displayName ("Asha D.", captured when written), city? (from the order address), approvedAt?, createdAt, updatedAt. Unique (userId, paintingId): one review per buyer and painting. Cascades with the painting, user or order line.
- **ContactMessage**: id, name, email, phone?, message, isRead, createdAt
- **Setting**: key (PK), value (Json), updatedAt. Keys listed in 06-admin-module.md (Settings).

## Rules
- CHECK constraints (in a migration, Prisma does not model them): stock >= 0, price > 0, quantities > 0, amounts >= 0, advancePercent between 0 and 100, Payment has exactly one parent.
- Snapshots in OrderItem and Order.addressSnapshot so old orders never change.
- Orders, payments and custom requests are never deleted. Users with orders are deactivated, not deleted.
- Paintings in any order cannot be hard-deleted; soft delete renames the slug to `<slug>-deleted-<id>` so it can be reused.
