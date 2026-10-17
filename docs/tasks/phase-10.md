# Phase 10: Language, SEO and Polish

**Goal:** Complete Hindi, good WhatsApp/Google previews, fast on slow phones.

Read first: specs/07-pages.md, specs/09-design.md

## Tasks
- [x] Every storefront string in `hi.json`; Hindi fields fall back to English when empty
- [x] Logo name/tagline fix if the owners redo it (OPEN-QUESTIONS.md #1): no answer yet, so the default applies (logo as is, site text "Krishna Arts")
- [x] Metadata per page, Open Graph image per painting, `hreflang` en/hi, sitemap, robots, JSON-LD (Product, Organization)
- [ ] Image sizes, lazy loading, no layout shift; Lighthouse mobile >= 90 on home, shop, painting (no layout shift anywhere; Lighthouse 81-84 on this computer, see Checked)
- [x] Check every page at 360px in both languages
- [x] Accessibility: keyboard, focus, labels, alt text, contrast (axe in Playwright)
- [x] Google Analytics (if gaId set)

## Done when
All pages pass the checks above; owner has tested.

## Checked (2026-10-17)
- Lint, type check, 198 tests (4 new in `tests/seo.test.ts`) and the production build pass. First-load JS unchanged: Home 141 KB, Shop 143 KB, Painting 145 KB.
- `npm run check:pages` (new; axe WCAG 2.1 A/AA, sideways scroll, page and console errors) at 360 px, English and Hindi, logged in as a customer: 46 of 46 pages pass in the light theme and 46 of 46 in the dark theme. Fixed on the way: unnamed painting link on the order page, low contrast of the "Meet the artists" section in dark mode, Shop heading order.
- Keyboard: Tab order starts with "Skip to content"; every stop shows a focus ring (fixed: the "Add photo" button on Custom order).
- 360 px screenshots of the Hindi pages looked at; fixed "Buy now" / "Add to cart" buttons squashed to 24 px on phones (both languages).
- `/robots.txt`, `/sitemap.xml` (every public page and painting in both languages, with hreflang), canonical and hreflang links, Open Graph and Twitter cards, Product and Organization JSON-LD checked in the HTML.
- Lighthouse mobile (simulated slow 4G), median of 3 runs on this computer (production build): Home 81, Shop 82, Painting 84 (one run 92), About 75. Accessibility, Best practices and SEO 100 on all four. CLS 0 everywhere (Shop was 0.10). The images really appear in about 0.5 s; the simulated LCP of about 3.5 s comes from this computer's low CPU benchmark (about 1100-1250). Open: confirm >= 90 with PageSpeed Insights once the site is on staging (Phase 11).
- Google Analytics: script added and loads only when Settings > SEO has an ID; not yet tried with a real ID.
- Open: owner test.
