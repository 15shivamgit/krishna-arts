# Phase 5: Admin Panel B (orders, custom requests, customers, dashboard)

**Goal:** Every admin screen exists and works on seeded orders and custom requests, before checkout is built.

Read first: specs/06-admin-module.md (modules 1, 2, 3, 9), specs/03-data-model.md (Orders, Custom orders), specs/05-integrations.md (PDFs, Email)

## Tasks
- [ ] `src/lib/order-status.ts` (forward-only rules) and the same for custom requests
- [ ] Orders: list, filters, search, detail with timeline; status changes (conditional update), courier + tracking, cancel with stock return, mark refunded, internal notes; status emails
- [ ] Custom requests: list, detail with images, send/edit quote, status flow, cancel; emails
- [ ] PDFs: invoice, packing slip, certificate of authenticity (embedded Noto fonts, signature image, certificate number)
- [ ] Customers: list, detail, deactivate/reactivate, make/remove admin with last-admin guard
- [ ] Dashboard: cards, 30-day sales chart, recent lists, warnings; 60 s cache
- [ ] Export (CSV, Excel, PDF) for orders, paintings, customers, custom requests
- [ ] Tests: status rules, two admins changing one order, cancel returns stock once, last-admin guard
- [ ] Staging deploy so owners can start entering real data

## Done when
All admin acceptance criteria in 06-admin-module.md pass; owner has shipped a seeded order and quoted a seeded custom request on a phone; owner has tested.
