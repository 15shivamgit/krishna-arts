# Phase 8: Customer Account

**Goal:** Customers follow their orders and download documents.

Read first: specs/07-pages.md (Account), specs/05-integrations.md (Email, PDFs)

## Tasks
- [x] My Orders list and detail with status timeline (internal notes hidden), courier and tracking
- [x] Cancel before PACKED (stock returned, refund note to admin)
- [x] Invoice download; certificate download per painting after DELIVERED
- [x] Status emails link to the order page
- [x] Access rule: another customer's order is a 404 (test)

## Done when
A customer sees an order move from PLACED to DELIVERED (changed in admin) and downloads the certificate; owner has tested.

## Checked (2026-10-17)
- Lint, type check, 188 tests (5 new in `tests/db/customer-orders.test.ts`) and the production build pass.
- `tests/db/customer-orders.test.ts`: another customer's order is a 404 (page data, API, invoice); two cancels at once return the painting only once and leave a refund note; a PACKED order cannot be cancelled; an order moved PLACED -> SHIPPED -> DELIVERED in admin shows tracking, then the certificate number and downloadable certificate.
- Browser (Edge, 360 px): order list, delivered order (certificate and invoice download), shipped order with tracking and no cancel button, someone else's order 404, cancelling the paid test order KA-2026-000027 (refund note shown), Hindi page; no sideways scroll.
- Open: owner test. Status emails still fail to send until the email sender domain is verified in Resend (owner action from Phase 7).
