# Phase 6: Storefront

**Goal:** Customers can browse everything the admin entered, in English and Hindi.

Read first: specs/07-pages.md, specs/09-design.md, specs/10-reference-sites.md, specs/02-architecture.md (Caching)

## Tasks
- [ ] Catalog services with one "public painting" rule (published, not deleted, active category) and cached reads
- [ ] Home: hero banners, trust row, featured, categories, meet the artists, as seen in, custom order banner, testimonials
- [ ] Shop: grid, search, filters (category, price, size bucket, availability), sort, "Load more", filters in URL
- [ ] Painting detail: gallery with zoom, facts (cm + inches), Sold state, Ask on WhatsApp, share, more from category; real 404 for unknown slugs
- [ ] About (story + media), Contact (form, rate limited), policy pages from settings
- [ ] WhatsApp button with prefilled painting name
- [ ] Loading skeletons, empty and error states
- [ ] Animations from 14-performance-and-motion.md (reveal, card hover, image fade, hero crossfade, cart bounce)
- [ ] Performance check: Lighthouse mobile >= 90 and JS budget on Home, Shop, Painting

## Done when
Pages in 07-pages.md render from admin data at 360px and desktop, in both languages; owner has tested.
