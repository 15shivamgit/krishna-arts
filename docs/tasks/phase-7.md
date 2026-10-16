# Phase 7: Cart, Checkout and Razorpay

**Goal:** A customer pays online and the order appears in admin as PLACED.

Read first: specs/01-requirements.md (Shipping), specs/02-architecture.md (Payment safety rules), specs/05-integrations.md (Razorpay), specs/13-kratavo-reuse.md (cart, payments)

## Tasks
- [ ] Cart with signed guest cookie, merge at login, quantity capped by stock, sold items flagged (cart drawer + cart page)
- [ ] Buy now
- [ ] Checkout (login required): address pick/add, zone shipping from settings, quote, `expectedTotal` guard
- [ ] place-order in `runTransaction`: number, items snapshot, conditional stock decrement, payment row, Razorpay order
- [ ] Razorpay checkout, verify, failed, retry; webhook with `WebhookEvent`; `confirmOnlinePayment` idempotent
- [ ] Order success page; confirmation email to customer, alert to admin emails
- [ ] Cron script: auto-cancel unpaid orders after 30 min
- [ ] Tests: amount tampering, double webhook, two buyers for one painting, payment after auto-cancel
- [ ] Staging with Razorpay test keys; owners test on a phone

## Done when
A test payment on a phone creates a PLACED order visible in admin, stock drops to 0, emails arrive; failure paths behave as specified; owner has tested.
