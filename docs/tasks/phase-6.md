# Phase 6: Storefront

**Goal:** Customers can browse everything the admin entered, in English and Hindi.

Read first: specs/07-pages.md, specs/09-design.md, specs/10-reference-sites.md, specs/02-architecture.md (Caching)

## Tasks
- [x] Catalog services with one "public painting" rule (published, not deleted, active category) and cached reads
- [x] Home: hero banners, trust row, featured, categories, meet the artists, as seen in, custom order banner, testimonials
- [x] Shop: grid, search, filters (category, price, size bucket, availability), sort, "Load more", filters in URL
- [x] Painting detail: gallery with zoom, facts (cm + inches), Sold state, Ask on WhatsApp, share, more from category; real 404 for unknown slugs
- [x] About (story + media), Contact (form, rate limited), policy pages from settings
- [x] WhatsApp button with prefilled painting name
- [x] Loading skeletons, empty and error states
- [x] Animations from 14-performance-and-motion.md (reveal, card hover, image fade, hero slides with slow zoom; cart bounce comes with the cart in Phase 7)
- [ ] Performance check: Lighthouse mobile >= 90 and JS budget on Home, Shop, Painting (JS budget met; Lighthouse 75-93 on this laptop, see Checked; follow-up in Phase 10)

## Checked
- 175 tests pass (new: the public painting rule, size/price/search filters, sort, cursor paging, Hindi fallback, contact form incl. honeypot); lint, typecheck, build pass.
- First-load JS: Home 142 KB, Shop 143 KB, Painting 142 KB (budget 150 KB). Zod was kept out of the Shop bundle; header account/cart icons and the WhatsApp fallback no longer prefetch form pages.
- Lighthouse mobile (production build, simulated slow 4G, three runs each): accessibility 98-100, best practices 96-100, SEO 100, CLS 0; performance 75-93 depending on the run (LCP about 3.4 s simulated, mostly "render delay" from framework JavaScript on the slow-phone model). Without throttling the pages paint in 0.3-0.8 s. Not yet a steady 90: follow-up in Phase 10 (fewer client messages and client components above the fold).
- Browser (Edge, 360 px and 1280 px, English and Hindi): home, shop with filters in the URL (sold toggle, price sort, search), painting page (gallery, facts, WhatsApp, share, more from category, real 404 for an unknown slug), about, contact (errors, then sent; message in Admin > Messages), policy pages. No sideways scroll.
- Fixed on the way: client components received functions as props (500 on home and painting pages); filters rendered twice; a ticked filter box jumped back until the URL updated; "[Sample]" markers showed to visitors; the rupee sign in the heading font.

## Done when
Pages in 07-pages.md render from admin data at 360px and desktop, in both languages; owner has tested.
