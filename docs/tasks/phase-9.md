# Phase 9: Custom Orders (customer side)

**Goal:** Customers request a painting, accept a quote and pay advance and balance.

Read first: specs/01-requirements.md (Custom order), specs/07-pages.md (Custom order, Account), specs/06-admin-module.md (module 3)

## Tasks
- [ ] Custom order page: explainer, form, up to 3 reference images (signed upload), form kept while logging in
- [ ] My Custom Requests: list, detail with quote, admin message, timeline
- [ ] Accept or decline (with reason)
- [ ] Pay advance (or full) and later the balance through Razorpay, using the same `confirmOnlinePayment`; status moves to ACCEPTED when the advance is paid
- [ ] Emails: request received (admins), quote ready, payment received
- [ ] Tests: cannot pay twice, cannot ship before fully paid, another customer's request is a 404

## Done when
End to end on staging: request -> quote in admin -> accept -> pay advance -> READY -> pay balance -> SHIPPED -> DELIVERED; owner has tested.
