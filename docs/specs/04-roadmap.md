# Roadmap

Stack switched to Next.js + TypeScript on 2026-10-16 (DECISIONS.md), so Phase 1 is done again. Admin comes before the storefront, as in Kratavo.

| Phase | Goal | Task file |
|---|---|---|
| 1 | Next.js project setup, tooling, shared helpers | tasks/phase-1.md |
| 2 | Database schema, migrations, seed | tasks/phase-2.md |
| 3 | Authentication, roles, account shell | tasks/phase-3.md |
| 4 | Admin panel A: shell, uploads, paintings, categories, banners, media, testimonials, messages, settings | tasks/phase-4.md |
| 5 | Admin panel B: orders, custom requests, customers, dashboard, PDFs, export | tasks/phase-5.md |
| 6 | Storefront: home, shop, painting detail, about, contact, policies, WhatsApp | tasks/phase-6.md |
| 7 | Cart, checkout, Razorpay | tasks/phase-7.md |
| 8 | Customer account: orders, cancel, invoice, certificate, emails | tasks/phase-8.md |
| 9 | Custom orders (customer side) and their payments | tasks/phase-9.md |
| 10 | Hindi, SEO, performance, polish | tasks/phase-10.md |
| 11 | Testing, security, deployment, go-live | tasks/phase-11.md |

Rules
- Finish, test and get owner approval for each phase before the next (guides/04-definition-of-done.md).
- Staging deploy after Phase 5 so owners can start entering real paintings, and again after Phase 7 to test payments on a phone.
- 06-admin-module.md, 07-pages.md, 08-api.md, 09-design.md, 12-backend-conventions.md and 13-kratavo-reuse.md apply to every phase that builds UI or endpoints.
