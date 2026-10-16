# Phase 5: Admin Panel B (orders, custom requests, customers, dashboard)

**Goal:** Every admin screen exists and works on seeded orders and custom requests, before checkout is built.

Read first: specs/06-admin-module.md (modules 1, 2, 3, 9), specs/03-data-model.md (Orders, Custom orders), specs/05-integrations.md (PDFs, Email)

## Tasks
- [x] `src/lib/order-status.ts` (forward-only rules) and the same for custom requests
- [x] Orders: list, filters, search, detail with timeline; status changes (conditional update), courier + tracking, cancel with stock return, mark refunded, internal notes; status emails
- [x] Custom requests: list, detail with images, send/edit quote, status flow, cancel; emails
- [x] PDFs: invoice, packing slip, certificate of authenticity (embedded Noto fonts, signature image, certificate number)
- [x] Customers: list, detail, deactivate/reactivate, make/remove admin with last-admin guard
- [x] Dashboard: cards, 30-day sales chart, recent lists, warnings; 60 s cache
- [x] Export (CSV, Excel, PDF) for orders, paintings, customers, custom requests
- [x] Tests: status rules, two admins changing one order, cancel returns stock once, last-admin guard
- [ ] Staging deploy so owners can start entering real data (blocked: domain and hosting are decided later, OPEN-QUESTIONS.md)

## Checked
- 170 tests pass (new: order and custom status rules; two admins on one order -> 409; two admins cancelling at once -> stock returned once; refund marked once; shipping needs courier + tracking; certificate numbers at delivery; custom quote / ship only when fully paid / cancel; self and last-admin guard; list, export and dashboard agree; invoice, slip, certificate PDFs); lint, typecheck, build pass; home first-load JS still 136 KB.
- PDFs checked by eye: invoice and certificate with ₹, a certificate with Hindi names and title (Devanagari shaped correctly).
- Browser (Edge, 360 px and 1280 px): dashboard -> "Orders to pack" -> order -> Mark as packed -> Mark as shipped (refused without courier and tracking, then shipped) -> Mark as delivered -> certificate; invoice, packing slip, sample certificate and exports (xlsx, pdf, csv) download; custom request quote with live advance preview; customers list and detail. No sideways scroll on any page.
- Fixed on the way: a background refresh closed the open "Mark as shipped" dialog; the long certificate button widened the order page on phones; chart date labels overlapped.
- Not done: staging deploy (needs the domain and hosting). Emails were checked in the console only (no email provider yet).

## Done when
All admin acceptance criteria in 06-admin-module.md pass; owner has shipped a seeded order and quoted a seeded custom request on a phone; owner has tested.
