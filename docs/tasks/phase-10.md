# Phase 10: Language, SEO and Polish

**Goal:** Complete Hindi, good WhatsApp/Google previews, fast on slow phones.

Read first: specs/07-pages.md, specs/09-design.md

## Tasks
- [x] Every storefront string in `hi.json`; Hindi fields fall back to English when empty
- [x] Logo name/tagline fix if the owners redo it (OPEN-QUESTIONS.md #1): no answer yet, so the default applies (logo as is, site text "Krishna Arts")
- [x] Metadata per page, Open Graph image per painting, `hreflang` en/hi, sitemap, robots, JSON-LD (Product, Organization)
- [ ] Image sizes, lazy loading, no layout shift; Lighthouse mobile >= 90 on home, shop, painting (no layout shift anywhere; side-by-side gains on this computer, see Checked 2026-10-18; still open: PageSpeed Insights on staging, whose server is slow)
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

## Checked (2026-10-18, performance)
- Two changes (DECISIONS.md 2026-10-18): the stylesheet is a cached file instead of being inlined (it was also copied into the React payload), and the menu and cart drawers load when the browser is idle or on first tap.
- Lighthouse mobile, old and new build side by side on this computer, runs alternating, median of 5 (CPU benchmark 650-875, so Lighthouse warns the scores are low): Home 69 -> 72, Shop 70 -> 77, Painting 72 -> 81. LCP 4.1-4.3 s -> 3.7-3.9 s, TBT 502-699 ms -> 327-576 ms, CLS 0. HTML per page about half (Home 51 -> 25 KB gzip), JS 13-17 KB less.
- Browser at 360 px, English and Hindi: menu opens from the button and the keyboard, links navigate and close it, Escape closes it and focus returns to the button; the cart icon opens the (empty) cart drawer; axe finds nothing with either drawer open; no console errors. `check:pages` without a login: 36 of 36 public pages pass (360 px, light theme, both languages).
- Lint, type check and the production build pass; 108 tests pass. The database tests were not run: `.env` now points at the live Aiven database and they re-run the seed (DECISIONS.md). Later the same day, with `.env` back on the local MySQL: all 215 tests pass (27 files, database tests included), every main page answers 200 on `npm run dev`, and the drawer checks pass there too.
- Staging (https://krishna-arts.onslate.in, deployed by the owner from `main`, so without these changes yet): font preload links are present there (missing only in Windows builds). The server takes 0.6-5.5 s before the first byte, even for cached pages; on a phone that delay alone uses up most of the 2.5 s LCP budget. PageSpeed Insights could not be run from here (shared daily quota used up).
- Open: PageSpeed Insights on staging after this branch is deployed; a faster host or a CDN that serves cached pages (Phase 11); owner test.
