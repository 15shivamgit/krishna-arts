# Phase 7: Cart, Checkout and Razorpay

**Goal:** A customer pays online and the order appears in admin as PLACED.

Read first: specs/01-requirements.md (Shipping), specs/02-architecture.md (Payment safety rules), specs/05-integrations.md (Razorpay), specs/13-kratavo-reuse.md (cart, payments)

## Tasks
- [x] Cart with signed guest cookie, merge at login, quantity capped by stock, sold items flagged (cart drawer + cart page)
- [x] Buy now
- [x] Checkout (login required): address pick/add, zone shipping from settings, quote, `expectedTotal` guard
- [x] place-order in `runTransaction`: number, items snapshot, conditional stock decrement, payment row, Razorpay order
- [x] Razorpay checkout, verify, failed, retry; webhook with `WebhookEvent`; `confirmOnlinePayment` idempotent
- [x] Order success page; confirmation email to customer, alert to admin emails
- [x] Cron script: auto-cancel unpaid orders after 30 min
- [x] Tests: amount tampering, double webhook, two buyers for one painting, payment after auto-cancel
- [ ] Staging with Razorpay test keys; owners test on a phone (blocked: domain and hosting later; a real test-mode payment was made locally, see Checked)

## Checked
- 183 tests pass (new: cart quantity cap and guest merge; Bihar shipping from settings; tampered total refused with nothing created; verify with a forged signature or someone else's account refused; one confirmation per payment and a repeated idempotency key returning the same order; two buyers for one painting -> exactly one order; a failed gateway call frees the painting; webhook with a wrong amount ignored, a correct one processed, a redelivery a duplicate; a payment after the 30 minute auto-cancel recorded with a refund note); lint, typecheck, build pass.
- Real Razorpay test-mode payment in Edge at phone size: guest adds a painting -> drawer -> Checkout -> login (cart merged) -> Bihar shipping in the total -> Razorpay sheet in the shop's colours -> Indian test card + OTP -> success page; order KA-2026-000027 is PLACED and PAID with a Razorpay payment id, the painting shows as sold.
- Also checked: an unpaid order holds the painting (the page shows Sold); "Cancel this order" frees it; a clear message when the customer's own unpaid order holds a cart painting; the international test card 4111 is refused by this Razorpay account (international cards are not enabled).
- First-load JS: Home 141 KB, Shop 143 KB, Painting 145 KB (budget 150 KB).
- Emails: the confirmation and admin alert were sent to Resend, which refused them: EMAIL_FROM uses example.com (not a verified domain) and the dev customers have example.com addresses. Owner action: verify the shop domain in Resend, or for testing set EMAIL_FROM to "Krishna Arts <onboarding@resend.dev>" and use your own email.
- Not done: staging (needs domain/hosting) and a webhook test from Razorpay (needs a public URL); the webhook logic is covered by tests.

## Done when
A test payment on a phone creates a PLACED order visible in admin, stock drops to 0, emails arrive; failure paths behave as specified; owner has tested.
