# Performance and Motion

The owner wants the site fast and lively. Rule: motion must never cost speed. Based on Kratavo `docs/02-architecture/performance.md`, `src/components/layout/navigation-progress.tsx` and `src/components/motion/reveal.tsx`.

## Targets (mobile, slow 4G, mid-range Android)
| Metric | Target |
|---|---|
| Lighthouse (all four categories) | >= 90 on Home, Shop, Painting, About |
| LCP | < 2.5 s |
| CLS | < 0.1 |
| INP | < 200 ms |
| First-load JS | < 150 KB gzip on Home, Shop, Painting |
Checked before every phase handoff from Phase 6 and in Phase 10/11.

## Rendering
| Page | Strategy |
|---|---|
| Home, About, policies | Static + on-demand revalidation by tag |
| Shop | Server-rendered from cached queries; filters change the URL |
| Painting detail | Static (`generateStaticParams` for published paintings) + revalidation by tag |
| Cart, checkout, account, admin | Dynamic, never cached |
Storefront pages never read cookies while rendering; cart count and account icon load in the browser.

## Images (Cloudinary)
- Every photo lives on Cloudinary and is shown with `next/image`: AVIF/WebP, `sizes` per layout, so a phone downloads a phone-sized file.
- Blur placeholder (tiny Cloudinary thumbnail) while loading, then a 200 ms fade-in.
- The hero / main painting image gets `priority`; everything else lazy.
- Width/height or aspect-ratio always set (cards 4:5) so nothing jumps.
- Admin uploads are resized in the browser to max 2400 px before upload.

## JavaScript and assets
- Server Components by default; client components only for cart, filters, gallery, forms.
- Dynamic import: image zoom, admin charts, Razorpay script (checkout only), YouTube embeds (click-to-load thumbnail), menu and cart drawers (downloaded when idle after load, or on first tap).
- The stylesheet is one cached CSS file, not inlined (inlining duplicated it in the React payload).
- No animation library on the storefront; CSS only.
- Fonts via `next/font`, self-hosted, `display: swap`, only the weights used.
- Google Analytics with `next/script` `lazyOnload`.
- Nginx: brotli/gzip, HTTP/2, static assets cached 1 year (immutable).

## Database
Indexed queries only (03-data-model.md), select only needed columns, cursor pagination, dashboard cached 60 s.

## Page progress bar
- Thin (3 px) gold bar fixed at the top of the window, store and admin, from the root layout.
- Starts on an internal link click or back/forward, creeps toward 90 %, completes when the new page arrives; same-page filter changes finish after 0.7 s; hides itself after 10 s at most.
- Transform and opacity only; `aria-hidden` (each route's `loading.tsx` skeleton carries the accessible state).
- Copy Kratavo `navigation-progress.tsx` + `src/lib/navigation-click.ts`.

## Animations (CSS, subtle, gold-themed)
| Where | Animation | Duration |
|---|---|---|
| Sections below the fold | fade up 16 px once when scrolled into view (`Reveal`, stagger max 300 ms) | 500 ms |
| Painting card | lift 4 px + soft shadow, image zoom 1.04 on hover (desktop only) | 250 ms |
| Images | fade in when loaded | 200 ms |
| Hero banner | slow crossfade between slides (max 3, pauses on touch), no auto-play if reduced motion | 6 s per slide |
| Buttons | colour and slight press scale (0.98) | 150 ms |
| Add to cart | cart icon bounce + count change | 300 ms |
| Drawer, dialog, toast | slide / fade | 200 ms |
| Gold shimmer | one-time shimmer across the logo/heading on Home first load | 1.2 s |
| Skeletons | soft pulse while loading | |
Rules: animate only `transform` and `opacity`; content is visible without JavaScript; above-the-fold content is never hidden; `prefers-reduced-motion: reduce` turns all of it off; no parallax, no auto-playing video, no pop-ups.

## Tokens
`--duration-micro: 150ms`, `--duration-standard: 250ms`, `--duration-reveal: 500ms`, `--ease-smooth: cubic-bezier(0.2, 0, 0, 1)` in `globals.css` (as in Kratavo's Tailwind config).
