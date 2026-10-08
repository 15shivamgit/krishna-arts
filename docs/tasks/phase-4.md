# Phase 4: Cart and Payment

**Goal:** Customer can pay for paintings online.

Read first: specs/01-requirements.md, specs/02-architecture.md, specs/03-data-model.md

## Tasks
- [ ] API and UI: cart add/update/remove (guest cart in localStorage, merged at login)
- [ ] Re-check stock/is_sold at checkout; recompute totals on the server
- [ ] Address management at checkout
- [ ] Shipping charge calculation from settings (zone-based)
- [ ] Create Razorpay order on server and open checkout on client
- [ ] Verify payment signature and add idempotent webhook; decrement stock after payment
- [ ] Order confirmation page and confirmation email

## Done when
All tasks ticked, app runs without errors, owner has tested the phase.
