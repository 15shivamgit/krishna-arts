# Phase 9: Custom Orders (customer side)

**Goal:** Customers request a painting, accept a quote and pay advance and balance.

Read first: specs/01-requirements.md (Custom order), specs/07-pages.md (Custom order, Account), specs/06-admin-module.md (module 3)

## Tasks
- [x] Custom order page: explainer, form, up to 3 reference images (signed upload), form kept while logging in
- [x] My Custom Requests: list, detail with quote, admin message, timeline
- [x] Accept or decline (with reason)
- [x] Pay advance (or full) and later the balance through Razorpay, using the same `confirmOnlinePayment`; status moves to ACCEPTED when the advance is paid
- [x] Emails: request received (admins), quote ready, payment received
- [x] Tests: cannot pay twice, cannot ship before fully paid, another customer's request is a 404

## Done when
End to end on staging: request -> quote in admin -> accept -> pay advance -> READY -> pay balance -> SHIPPED -> DELIVERED; owner has tested.

## Checked (2026-10-17)
- Lint, type check, 194 tests (6 new in `tests/db/custom-requests.test.ts`) and the production build pass.
- `tests/db/custom-requests.test.ts`: another customer's request is a 404 (data, API, answer, pay; their address cannot be used); request -> quote -> accept -> advance (browser signature) -> READY -> balance (webhook) -> SHIPPED -> DELIVERED; shipping refused before full payment; nothing to pay after full payment; two advance attempts that both succeed are flagged for refund once; decline, then a late payment flagged for refund; 0% advance accepted at once; an edited quote closes the old payment and needs the new amount.
- Browser (Edge, 360 px, Razorpay test mode): guest fills the form, is sent to login and comes back with the text kept; photo upload to Cloudinary; request KAC-2026-0025 sent; quote (by service script) -> accept with address -> advance ₹500 paid with the test card -> admin cannot ship -> READY -> balance ₹500 paid -> SHIPPED -> DELIVERED with tracking; Hindi page; someone else's request 404; no sideways scroll.
- Open: owner test, and the end-to-end run on staging (needs hosting). Emails still need the sender domain verified in Resend.
