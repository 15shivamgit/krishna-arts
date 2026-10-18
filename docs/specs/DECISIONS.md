# Decisions Log

Format: decision | reason. Newest at the bottom, with the date it was made.

## Initial (before Phase 1)
- Stack | React + Node.js + MySQL | Chosen by owner.
- Login required to order | Owner requirement; also needed for dashboard and custom orders.
- Docs in English | AI tools work best with English instructions.
- Shipping | Flat rate per zone | Simple for owners to manage. Size/weight-based shipping (option in the requirements PDF) is not built.
- Courier tracking | Manual entry in v1 | Keeps scope small.
- ORM | Prisma | Replaces the "Prisma or Sequelize" open choice in architecture; typed, simple migrations.
- Auth token | JWT in httpOnly, Secure, SameSite cookie | Safer than localStorage against XSS. CORS must allow credentials from CLIENT_URL only.
- Guest cart | Confirmed by owner. Cart lives in browser localStorage; merged into the DB cart at login | Visitors can browse and add before being forced to register.
- Stock | Paintings are mostly one-of-a-kind. Stock is decremented only after payment is verified; a painting that sold out while in a cart is flagged at checkout | Prevents selling the same painting twice.
- Currency | INR only in v1, international cards supported via Razorpay | Avoids multi-currency complexity.
- i18n | react-i18next is set up in Phase 1, not Phase 8 | Coding standard forbids hardcoded strings, so retrofitting later would mean rewriting every page.
- Tax | Owners are not GST-registered; prices are final, invoice shows no GST | Revisit if turnover requires registration.
- Payments table | Separate `payments` table for orders and custom requests | Advance + balance payments do not fit in one column on orders.
- Phases | 9 phases instead of the PDF's 10 | Content pages and polish merged; deployment is part of Phase 9.

## 2026-10-16 (docs review)
- Folder name | Repo folder is `krishna-arts` (the older `Tenjor` name is gone) | Matches the architecture doc.
- Validation | Zod (already installed), not Joi | One library only.
- Schema changes | Use `prisma migrate dev` from Phase 2 onwards, not `db push`. `database/schema.sql` is regenerated from Prisma (`prisma migrate diff`) | Production needs repeatable migrations; one source of truth.
- No Cash on Delivery | Confirmed by owner. Online payment only | Paintings are unique and costly; COD brings fake orders and returns. In PARKING-LOT.md.
- Sold as it is | Confirmed by owner. No frame choice; page says framed or unframed | Avoids product variants in cart and orders.
- Certificate of authenticity | Confirmed by owner. PDF generated per order item, downloadable after Delivered | Builds trust for handmade originals (seen on memeraki.com).
- Testimonials | Confirmed by owner. Entered by admin, shown on Home | Requirements PDF asks for testimonials; a customer review system stays out of scope.
- Sizes | Stored as width_cm and height_cm, shown in cm and inches | Needed for the size filter; Indian buyers use both units.
- Sold paintings stay visible | With a "Sold" badge and a link to order a similar custom painting | Shows the range of work; turns a dead end into a custom order.
- Custom order replies | One admin_message field, WhatsApp for longer chats | A message thread is more work than v1 needs.
- Status history | Timestamp columns on orders (paid_at, shipped_at, ...) instead of a history table | Enough for the customer timeline.
- Multiple admins | Admin can promote a registered user to admin | Owner, brother and sister-in-law all manage the site.
- Hosting | One VPS with Nginx + PM2 + MySQL is the default proposal | Same origin for cookies, lowest monthly cost. Owners to confirm (OPEN-QUESTIONS.md).

## 2026-10-16 (stack switch, follows the Kratavo project)
These replace the older entries they name (stack, auth token, bcrypt, guest cart in localStorage, react-i18next, 9 phases, timestamp-only status history, DECIMAL money, random order numbers). Kratavo (`D:\Code\Kratavo`, github.com/15shivamgit/Kratavo) is the reference codebase; see 13-kratavo-reuse.md.
- Stack | Next.js 15 (App Router) + TypeScript strict, one app for storefront, admin and API. Replaces "React (Vite) + Express" | Confirmed by owner. Kratavo's tested backend and admin code can be reused; one deployable unit. Only Phase 1 existed, so the switch is cheap.
- Phase 1 redone | The Vite `client/` and Express `server/` folders are replaced by the Next.js app at the repo root and deleted when the new Phase 1 passes | One codebase.
- Admin before storefront | Confirmed by owner. Full admin panel right after auth (Phases 4–5), storefront after | Owners load real paintings and content early; the storefront is built on real data (same order as Kratavo).
- Auth | NextAuth v4, credentials only, JWT session cookie with role; `requireAdmin()` re-reads the role from the database on every admin API call; admin sessions end 12 h after login. Replaces "JWT in httpOnly cookie, hand-made" | Kratavo ADR-004, 020, 021.
- Passwords | argon2 (`@node-rs/argon2`). Replaces bcrypt | Same as Kratavo.
- Access control in layers | middleware -> `requireUser/requireAdmin` in every route -> `requireAdminPage` in the admin layout. Every admin API is written with `adminRoute()` | Kratavo ADR-022, 024. A forgotten check is impossible.
- API format | `{ success: true, data, meta? }` and `{ success: false, error: { code, message, fields? } }` with fixed error codes. Replaces `{ success, data, message }` | Forms can show field errors; same helpers as Kratavo.
- Money | Integer paise in the database (`Int`), formatted at the UI edge. Replaces DECIMAL(10,2) | Kratavo ADR-001; no rounding bugs.
- IDs and naming | `cuid()` string ids; Prisma models PascalCase, tables snake_case plural via `@@map`, columns camelCase | Kratavo conventions; code copies cleanly.
- Prisma 7 with MariaDB adapter | Client generated in `src/generated/prisma` | Kratavo ADR-013.
- Guest cart | Stored in the database, keyed by a signed `cart_token` cookie, merged at login. Replaces "localStorage cart" | Kratavo ADR-034; one cart code path. Login is still required to check out.
- Sold | No `is_sold` column: a painting is sold when `stock = 0`. "Mark sold" (sold at a mela) sets stock to 0 with a stock movement | One source of truth.
- Status history | `OrderStatusHistory` and `CustomRequestHistory` tables (who, when, note; notes starting `[internal] ` are admin-only). Replaces "timestamp columns" | Kratavo ADR-043; admins see who changed what.
- Order numbers | `KA-<YYYY>-<6 digit sequence>` from a counter row; custom requests `KAC-<YYYY>-<4 digits>`. Replaces the random format | Kratavo ADR-038; access never depends on the number being secret.
- Soft delete | Paintings and categories get `deletedAt`; orders keep their references | Kratavo ADR-008.
- Settings | Key-value rows; every key, Zod schema and default lives in `src/lib/settings-schema.ts` | Kratavo ADR-011.
- Images | Signed direct-to-Cloudinary uploads, no SDK, folder `krishna-arts/...`; without keys the uploader falls back to a paste-URL field | Kratavo ADR-026.
- Email | Resend or Brevo through fetch; console transport in development; `sendEmail` never throws | Kratavo ADR-023.
- PDFs | pdf-lib for invoice, packing slip, certificate and admin exports. Certificate embeds a Unicode font (Noto Sans + Noto Sans Devanagari) so Hindi names and ₹ print | Kratavo ADR-042 uses built-in fonts, which cannot print Hindi.
- Admin export | CSV, Excel and PDF of the filtered list for orders, paintings, customers, custom requests | Kratavo ADR-049.
- Payments | One idempotent `confirmOnlinePayment` behind verify and webhook; webhook events stored by `eventId` | Kratavo ADR-040.
- i18n | next-intl. English at `/`, Hindi at `/hi/...`. Admin panel is English only in v1 | SEO for both languages; owners read English labels (open question in OPEN-QUESTIONS.md).
- UI kit | Tailwind + shadcn/ui (Radix) + lucide-react icons, React Hook Form + zodResolver; Zod schemas shared by forms and API | Same as Kratavo.
- Tests | Vitest (unit + database) and Playwright (smoke); a test asserts every `/api/admin` route returns 401 anonymous and 403 customer | Kratavo ADR-024.
- Hosting | VPS with PM2 + Nginx (default) or Vercel; both serve one origin now | Next.js needs a Node server, not shared hosting.

## 2026-10-16 (owner answers to OPEN-QUESTIONS)
- Logo | `docs/logo/Gemini_Generated_Image_wbvjkwwbvjkwwbvj.png` (Tanjore Krishna in a gold frame, maroon lettering) | Owner's choice. It is a wide PNG on a paper background, so Phase 1 makes a cropped transparent version for the header and a simple round icon (frame + Krishna) for the favicon. Admin can replace both in Settings.
- Everything the owners know goes in Admin > Settings | Contact details, social links, shipping charges per zone, international shipping on/off and countries, customs note, default dispatch days, default advance %, artist names and signature, About story and photos, alert emails: all editable by admins, no code change | Owner request.
- Settings and content changes show at once | Every admin save revalidates the cache tags it touches, so the storefront shows the new value on the next page load (seconds, no redeploy). The 5 minute revalidate is only a safety net | Owner request ("add karte hi UI update ho jaye").
- Placeholder content | The seed fills About story, artist story, testimonials and media with clearly marked dummy text (`[Sample]`); admins replace it in Settings/Media | Owner request. Dashboard warns while sample content is still published.
- Admin language | English only | Owner answer.
- Email | Both Resend and Brevo supported; `EMAIL_PROVIDER` picks one | Owner answer.
- Animations | Light CSS animations only: scroll fade-up (Kratavo `reveal.tsx`), hover lift on painting cards, image fade-in, drawer/dialog transitions. No animation library on the storefront. `prefers-reduced-motion` turns them off | Owner wants animation and a fast site; CSS keeps JavaScript small.
- Page progress bar | Thin gold bar at the top of the window during every page navigation, store and admin (Kratavo `navigation-progress.tsx`) | Owner request.
- Performance budget | Lighthouse mobile >= 90, LCP < 2.5 s on 4G, CLS < 0.1, INP < 200 ms, first-load JS < 150 KB on Home/Shop/Painting | Owner wants a fast site; details in 14-performance-and-motion.md.
- Images | All photos on Cloudinary, delivered through `next/image` (AVIF/WebP, right size per screen, blur placeholder) | Owner confirmed Cloudinary.
- `.env` | Created at the repo root with every variable and comments; owner fills the values | Owner request.

## 2026-10-16 (Phase 1 build)
- MySQL port | This machine's MySQL 8.4 (service MySQL84) listens on 3306, not 3307 | Found while connecting; `.env`, `.env.example` and docs updated.
- Node | `.nvmrc` 24 (installed LTS); engines `>=22` | Matches the machine and Kratavo.
- Tailwind 3 (not 4) | Same version and config style as Kratavo so its components copy unchanged | Reuse.
- Header wordmark | Header shows the round emblem image plus "Krishna Arts" as text, not the full logo image | The full logo says "KRISHNA ART" (OPEN-QUESTIONS #1) and is unreadable at header size; text is sharper and lighter.
- Hindi font on demand | Noto Sans Devanagari is attached only on `/hi` pages; every font `var()` has a fallback | Keeps English pages light. Without the fallback an undefined variable dropped the page to Times (bug found and fixed in Phase 1).
- No `loading.tsx` at `[locale]` level | Loading skeletons go on individual dynamic routes, with existence checks in a segment layout | A root loading boundary streams before `notFound()` and turns 404s into 200s (same as Kratavo ADR-032).
- Remembered language | next-intl keeps the visitor's last language in a cookie, so `/` opens Hindi for someone who chose Hindi | next-intl default; search engines (no cookie) always get English at `/`.
- WhatsApp button without a number | Opens the Contact page until Admin > Settings has a real number | A made-up number would send customers to a stranger.
- Dark mode | Owner request (after Phase 1). Moon/sun button in the header (in the drawer on phones), warm dark palette in `globals.css` `.dark`, next-themes with no flash. Default is light (the brand look); the choice is remembered per browser. The full logo sits on a cream plate in dark mode. Admin gets the same toggle. Replaces "light mode only / dark mode in PARKING-LOT" | Owner request.

## 2026-10-16 (Phase 2 build)
- Counters | One `SequenceCounter` table with named rows (`order-2026`, `custom-2026`, `certificate-2026`) instead of separate counter tables; the year is the IST calendar year | One atomic upsert for every number type.
- Payment parent rule | "Exactly one of orderId / customRequestId" is enforced in the payment services and a test, not a CHECK | MySQL error 3823: CHECKs cannot use columns of a cascading foreign key.
- Test database | Database tests run on the dev database and leave it unchanged (read-only, the idempotent seed, or a transaction that is always rolled back). No second test database | Simpler setup for the owners; same approach as Kratavo.
- Database collation | Keep MySQL 8's default `utf8mb4_0900_ai_ci` on the existing databases (also case-insensitive) | The databases were already created; no benefit in changing.
- Dev logins | Seeded dev customers (asha/rohan/anita .dev@example.com) use the same password as SEED_ADMIN_PASSWORD; skipped in production | No extra secrets to manage in development.
- Sample stock | Sold sample paintings either belong to a seeded dev order (SALE movement) or are marked "sold at a mela" (SOLD_OFFLINE), so stock always equals the sum of stock movements | The invariant is tested.

## 2026-10-16 (Phase 3 build)
- Phone numbers | Stored with country code: Indian mobiles typed as 10 digits (or with 0 / 91) become +91XXXXXXXXXX; other countries need a leading + and 8-15 digits | Buyers abroad; Kratavo accepted Indian numbers only.
- Translated form errors | Zod messages are i18n keys (`validation.*`), with a global default key for rules without a message; forms translate them, server field errors use the same keys; a test checks every key used in the code exists in English and Hindi | One schema for browser and API, errors in both languages.
- Addresses | Country (ISO code) first; India uses the state list and a 6-digit pincode, other countries a free state/region and postal code; the canonical Indian state name is stored so the shipping zone is reliable. API under /api/account/addresses (replaces /api/addresses) | Middleware login check covers it; international buyers.
- Locale-aware auth | Account and auth pages exist in English and Hindi; middleware redirects keep the /hi prefix; the reset link opens in the language it was requested from | Hindi visitors stay in Hindi.
- Admin panel root | /admin has its own root layout (English, outside the locale routing) that calls requireAdminPage | A new admin page cannot skip the check.
- No email verification and no Google login in v1 | Already in PARKING-LOT.md | Smaller scope; login is still required to order.
- Production needs an email provider | The server refuses to start in production without EMAIL_PROVIDER/EMAIL_FROM (password reset must work) | Seen in a local production test; deliberate.

## 2026-10-17 (Phase 4 build)
- Content admin API | Categories, banners, media and testimonials share one route factory (`src/lib/admin-content-routes.ts`): GET/POST list, PATCH/DELETE item, POST reorder. PATCH with only `{ enabled }` switches active/published from the list. These lists are short and returned whole (no cursor), because drag-to-reorder needs the full list | Same rules everywhere; less code.
- Optimistic lock on paintings | The painting form sends the `updatedAt` it loaded; a newer value in the database returns 409 "Someone else changed this painting" | Three admins share the panel (06-admin-module.md acceptance).
- Stock edits | Changing stock in the form writes an ADJUSTMENT movement; "Mark sold" writes SOLD_OFFLINE with a required note and uses a conditional update, so it cannot overwrite a sale that happened a moment earlier | Stock always equals the sum of movements.
- Deletes | Paintings and categories are soft deleted (kept for orders and certificates); a category with live paintings cannot be deleted (message gives the count). Banners, media, testimonials and messages are deleted for good | Orders and certificates must keep pointing at real rows.
- Photo size | Photos are shrunk in the browser to 2400 px on the longer side before upload (JPEG 90%, PNG kept for transparency). Files over 25 MB, wrong types, or still over 5 MB after shrinking are refused with a clear message. So a normal 6 MB phone photo uploads fine instead of being refused | Owners upload from phones on mobile data.
- Image cleanup | Removing or replacing an image (paintings, content, image settings) deletes it from Cloudinary after the save, only if it is in our `krishna-arts/media` folder and nothing else uses it. An image uploaded and removed before saving is deleted at once. Tests blank the Cloudinary keys | No orphaned files, never a deleted image that is still shown.
- Live settings on the store | Header, footer and WhatsApp button read name, logo, contact details and social links from Settings (cached, tag `settings`); a save revalidates the tag and the `[locale]` layout | Owner rule: every business value editable, visible at once.
- Admin dashboard in Phase 4 | A light start page (counts, "to fill in before launch", shortcuts); Orders, Custom requests and Customers show a "next phase" page. The full dashboard and paintings export come in Phase 5 with the other exports | Keeps the menu complete without half-built screens.

## 2026-10-17 (Phase 5 build)
- Unpaid orders | The Orders list and exports hide PENDING (unpaid) orders unless "Awaiting payment" is chosen; the dashboard's recent orders hide them too | They are not work yet and cancel themselves after 30 minutes.
- Status changes | Every order and custom-request change sends the status the admin saw (`from`) and updates only if it still matches; otherwise 409 "Someone else changed this order". Steps may be skipped forward (PACKED can go straight to DELIVERED for hand delivery); SHIPPED always needs courier and tracking | Two or three admins on phones.
- Certificate numbers | Given to each painting when its order is marked DELIVERED (KA-COA-YYYY-NNNNNN); the certificate PDF exists only after that | 05-integrations.md.
- Custom requests | The quote can be edited while QUOTED (email re-sent). SHIPPED/DELIVERED need the full quoted price paid. Cancelling after money was paid adds an internal "refund in Razorpay" note; refunds stay manual | Same as orders.
- Customers | Changing a role or deactivating signs the person out (passwordChangedAt). Nobody changes their own role or deactivates themselves; the last active admin cannot be removed (locking read, so two admins cannot demote each other at once) | 06-admin-module.md module 9.
- PDF fonts | Noto Sans, Noto Sans Devanagari and Noto Serif TTFs in `assets/fonts` (OFL) are subset into every PDF; `regenerator-runtime` is loaded because @pdf-lib/fontkit's Indic shaper needs it. Images in PDFs go through sharp (now a runtime dependency) so WebP photos work | ₹ and Hindi names print correctly; Kratavo's Helvetica PDFs printed "?".
- Dashboard chart | A plain SVG bar chart instead of recharts | No chart library in the bundle; the admin stays light.
- Painting soft delete | The slug becomes `<slug>-deleted-<id>` so the web address can be reused (03-data-model.md; missed in Phase 4) | Spec.
- Staging deploy postponed | Phase 5 task left open until the domain and hosting are chosen | Owner decision (later).

## 2026-10-17 (Phase 6 build)
- Public painting rule | One `PUBLIC_PAINTING` filter in `services/catalog.ts`: published, not deleted, category active and not deleted. Sold paintings are hidden from the shop by default ("Show sold paintings" shows them) but keep their page | One place decides what visitors see.
- Storefront caching | Home, About, policies and painting pages are static and revalidated by tag (5 minute safety). Shop renders per request from cached queries keyed by filters. Painting pages prerender every public slug | 14-performance-and-motion.md.
- Hero | Up to 3 banners on CSS scroll snap with autoplay (6 s, pauses on touch/hover/focus, off with reduced motion) and a slow zoom on the active picture, instead of a crossfade | Swipe works natively with no library; same as Kratavo.
- No cart buttons yet | Painting pages show "Ask on WhatsApp" and a note that online ordering opens soon; Add to cart / Buy now arrive with checkout (Phase 7) | No dead buttons.
- Sample markers | Text starting "[Sample]" from the seed is shown without the marker on the store; the admin still sees it | Owners know what to replace; visitors do not see "[Sample]".
- WhatsApp message per page | The floating button is a client component; a painting page sets its message ("I am interested in <title> (<link>)") while open | 05-integrations.md.
- Image fade-in | StoreImage fades in on load (priority images never); a `<noscript>` style keeps images visible without JavaScript | 14-performance-and-motion.md rule: content visible without JavaScript.
- Heading font | Playfair Display with one weight (600); two weights downloaded a 38 KB variable file | Speed.
- No loading.tsx under /shop | It would turn a painting 404 into a 200 (as at /[locale]); filters show progress with aria-busy instead | DECISIONS 2026-10-16.

## 2026-10-17 (Phase 7 build)
- Reserve at order time | Placing an order takes the painting at once (conditional stock decrement, SALE movement) while the order is PENDING; paying makes it PLACED; an unpaid order is cancelled after 30 minutes (cron `job:cancel-unpaid`, every 5-10 minutes) and the painting goes back on sale | One-of-a-kind paintings: two buyers must never pay for the same piece.
- Gateway call after commit | The order and its pending payment are committed first, then the Razorpay order is created; if that call fails the order is cancelled at once | No external calls inside a transaction (12-backend-conventions.md).
- Checkout needs login; the cart does not | Guests keep a signed `cart_token` cart that merges at login; `/checkout` is login-protected in middleware and on the page | 01-requirements.md; simpler order access (no guest order tokens).
- One unpaid order at a time | Checkout shows an open unpaid order with "Pay now" (fresh Razorpay order, same total) and "Cancel this order"; a cart painting held by it gets a clear message instead of "sold" | Seen in the browser test.
- Paid after auto-cancel | Payment recorded PAID, order stays CANCELLED, internal history note to refund; admin then uses Mark refunded | 02-architecture.md.
- Cache after cron | The cancel job runs outside Next.js and cannot clear page caches; a freed painting shows as available again within 5 minutes (cache safety revalidate) | Acceptable; on-demand revalidation from cron is a later improvement.
- Customer cancel in Phase 7 | POST /api/orders/[orderNumber]/cancel only cancels unpaid orders; paid orders before packing come in Phase 8 | Phase split.
- Seed | The dev PENDING order now reserves its painting like a real one (stock 0, SALE movement) | Keeps stock = sum of movements under the new rule.

## 2026-10-17 (Phase 8 build)
- Order access | Every customer order query filters by the signed-in user; another customer's order number returns 404 (never 403) on the page, the API and the documents | Does not reveal that the order exists.
- Customer timeline | Shows status changes only; same-status entries (admin notes) and "[internal]" notes are hidden; only the cancellation reason is shown as text | 07-pages.md: internal notes hidden.
- Customer cancel | Allowed while PENDING (unpaid) or PLACED. A paid PLACED order is cancelled with a conditional update, the painting goes back on sale once, an internal "refund in Razorpay, then Mark refunded" note is added and the admin emails get an alert; the customer's page says the refund is on its way. Refunds stay manual | Same rule as admin cancel (Phase 5).
- Certificate visibility | The certificate number and download appear to the customer only while the order is DELIVERED | 05-integrations.md.
- Email links | Order status and cancel emails link to `/account/orders/<orderNumber>` | Phase 8 task.
- Documents download | Customer invoice and certificate are sent as downloads (not opened inline) | Easier on phones.

## 2026-10-17 (Phase 9 build)
- Delivery address for custom paintings | The customer picks a saved address when accepting the quote; it is stored on the request (`addressSnapshot`, new column) and shown in admin | A custom painting must be shipped somewhere; same snapshot rule as orders.
- Quoted price includes delivery | No separate shipping charge on custom paintings; the admin includes it in the quote | One number for the customer.
- Accept, then pay | "Accept" saves the address; the request becomes ACCEPTED only when the advance (or full price) payment is confirmed. A 0% advance quote is accepted at once | 01-requirements.md: "status becomes Accepted when the advance is paid".
- One payment confirmation | Custom payments use the same `confirmOnlinePayment` (browser signature or webhook). Amount always from the server; the button amount is sent back as a guard. Money for a declined/cancelled request, or more than the price, is kept and an internal "refund in Razorpay" note is added | Same safety rules as orders.
- Balance any time after the advance | The balance can be paid from ACCEPTED on; the page asks for it at READY; SHIPPED still needs full payment | Some customers want to pay everything at once.
- Editing a quote | Unfinished payment attempts for the old amount are closed | The customer pays the new amount.
- Request numbers in URLs | Customer pages and APIs use `KAC-YYYY-NNNN` instead of ids (`/account/custom-requests/KAC-2026-0001`) | Same as orders; readable in emails.
- Form kept while logging in | The custom-order page is static; sending (or adding a photo) without a session saves the form in sessionStorage and goes to login, which returns to the page | 07-pages.md.
- Reference photos | Signed uploads to `krishna-arts/custom-requests` for signed-in customers; the server accepts only image URLs from that folder of our Cloudinary cloud | No arbitrary links on requests.
- Declined alert | Admins get an email when a customer declines a quote | Small addition to 05-integrations.md.
- Page weight | Custom order page first-load JS is 165 KB (form validation); the 150 KB budget applies to Home, Shop and Painting, which are unchanged | 14-performance-and-motion.md.

## 2026-10-17 (Phase 10 build)
- SEO text in two languages | Settings "Search title" and "Search description" are now English + Hindi; a value saved earlier as plain text is kept as the English. Page titles use the shop name from Settings | Hindi pages get Hindi titles and previews; owners edit everything in Admin > Settings.
- One SEO helper | `lib/seo.ts` gives every public page a canonical address, hreflang en-IN / hi-IN / x-default, and Open Graph + Twitter cards (default image: Settings > SEO sharing image, else the logo). Painting previews use the first photo cropped by Cloudinary to 1200 x 630 JPEG | WhatsApp and Google previews.
- Structured data | Product on painting pages, Organization + WebSite on Home; built by `jsonLdHtml` which escapes "<" | Google rich results; no script injection from admin text.
- Sitemap and robots | `/sitemap.xml` (public pages and paintings in both languages, hourly) and `/robots.txt` (admin, API, account, cart, checkout and login pages disallowed) | They were missing.
- Google Analytics | GA4 loads after the page is idle and only when Settings > SEO has an ID; never in the admin | Speed; owners decide.
- Client messages | The browser gets only the message groups its components use: a core set on every page, plus extra groups on account, checkout, login/register and the forms (`src/i18n/client-messages.tsx`) | 5-6 KB less per page after compression (more in Hindi).
- No prefetch for heavy links | Painting cards and links to Contact / Custom order do not prefetch | A grid downloaded every painting page (about 25 KB each) and the form code on every page.
- Shop filters from the server | The filter form gets the current filters as a prop instead of reading the URL in the browser | It was streamed in late and pushed the results down (CLS 0.10 -> 0).
- Page checks script | `npm run check:pages` (Playwright + axe, uses the installed Edge or Chrome) checks every storefront and account page at 360 px in both languages; dev tools `playwright-core` and `@axe-core/playwright` added | The phase asks for axe in Playwright; reusable before each release.
- Lighthouse on this computer | 81-84 (About 75) instead of >= 90; images appear in about 0.5 s but the simulation multiplies this computer's slow CPU timings. The target stays; it is checked with PageSpeed Insights on staging | Honest result; no hosting yet.
- Known English bits on Hindi pages | Painting material, city and the shop's own admin-entered texts without a Hindi version, server error messages for rare conflicts, and emails stay English | Owner-entered or by design (05-integrations.md).

## 2026-10-17 (owner requests after Phase 10)
- Instagram | `social.instagram` defaults to https://www.instagram.com/krishna_arts_tanjore_painting (the share-tracking part of the link removed) | Owner gave the link.
- Footer social icons | Round outline icons (Instagram, Facebook, YouTube, X, Pinterest, LinkedIn, Threads drawn as small SVGs because lucide has no brand icons; WhatsApp when a number is set) under the brand line; each icon appears once its link is entered in Settings > Social (no empty links on the site); the text links in the Contact column were removed | Owner request with a screenshot.
- Blog | A full blog (posts with their own pages), chosen by the owner over a simple gallery: new tables BlogPost and BlogImage, Admin > Blog, /blog and /blog/[slug], in the menu and sitemap, Settings > Blog (show in menu, intro). Media items (About page "As seen in") stay as they are | Photos, videos and newspaper features with text, editable later.
- Blog samples | Five "[Sample]" posts with placeholder photos are seeded only when the blog is empty, so deleted posts never come back | Owner asked for dummy content to replace later.
- Blog delete | Permanent, with photo cleanup (posts are not referenced by orders) | Simpler than soft delete for content.
- Blog page weight | Post page first-load JS 153 KB (gallery lightbox, video, share); the 150 KB budget covers Home, Shop and Painting, which are unchanged (Home 142 KB) | 14-performance-and-motion.md.
- FAQ in Settings | `faq.items` (up to 30 questions, English required, Hindi optional) edited in Admin > Settings > FAQ with add, remove and up/down; 8 starter questions written from our policies. Home shows the first 6 above the footer (a 9th home section, owner request), /faq shows all with FAQPage structured data | Owner asked for it in Settings, like Kratavo's section.
- Footer like Kratavo | Five columns (brand, quick links, shop categories, help and policies, community), a contact and legal row, a bottom bar, and a gold peacock feather on wide screens. Kratavo's layout and newsletter code reused; no Kratavo text or branding | Owner request with a Kratavo screenshot.
- Newsletter sign-up | Emails stored in NewsletterSubscriber (one row per address, honeypot, 5 per hour per IP, same answer for known addresses); Admin > Subscribers lists, exports and removes them. No sending or unsubscribe links yet: owners send from their own email tool | A working form instead of a dummy one; sending is a later step.
- Footer form without zod | The footer is on every page, so the email is checked with a small pattern in the browser and fully on the server | Keeps Home, Shop and Painting at 142-145 KB first-load JS.
- Legal details | Settings > Legal (business address, GSTIN, grievance officer name/email/phone) shown in the footer only when filled; no placeholders on the live site | Indian e-commerce rules; owners fill them before launch.
- Hindi letter spacing | The footer tagline is spaced out in English only; letter spacing breaks Devanagari conjuncts | Seen in the 360 px screenshot.
- Header search | Search box with suggestions (from Kratavo): 2+ characters, up to 5 paintings with photo and price from the cached /api/paintings, recent searches, arrow keys; Enter opens /shop?search=. Field from 1024 px, a search icon below | Owner request with a Kratavo screenshot.
- Wishlist | Signed-in customers save paintings with a heart on cards and the painting page (WishlistItem table); header heart with count; /account/wishlist. A guest's heart goes to login and the painting is saved on return. Only public paintings; hidden ones drop out; sold ones keep their badge | Owner request ("watchlist").
- One viewer request | The header's name/photo and the hearts come from one GET /api/viewer after the page loads, so pages stay static and cached | Speed; Kratavo used two requests.
- Profile photo | `User.image` (new column); customers upload a photo on the Profile page (signed upload to krishna-arts/avatars, old photo deleted); the header shows the photo, else the first letter, plus the first name from 1024 px | Owner asked for "photo or name".
- Header layout | The full menu shows from 1280 px (the header is up to 1360 px wide there); below that the drawer has the links and My account, so the name, search and icons fit without wrapping | Seen in 768-1366 px screenshots.
- You may also like | The painting page shows up to 8 related paintings instead of 4 from the same category only: same category first, then similar prices elsewhere, then newest, sold ones last; swipe row on phones. A small category no longer leaves the section empty | Owner request.

## 2026-10-18 (Phase 10 performance)
- Stylesheet as a file | `experimental.inlineCss` turned off. Inlining also copied the whole stylesheet (and the font rules) into the React payload, so every page carried it twice: Home HTML 51 -> 25 KB gzip, Shop 43 -> 17 KB, Painting 47 -> 20 KB; the CSS file (about 15 KB) is cached for later pages | Less main-thread work: TBT 1226 -> 753 ms on Home, 966 -> 444 ms on Painting in side-by-side Lighthouse runs.
- Drawers load later | The menu and cart drawers (Radix Dialog) are no longer in the first load: they download when the browser is idle after the page has loaded, or on the first tap (`use-idle-preload.ts`); the menu returns focus to its button on close | 13-17 KB less JS (gzip) on every storefront page.
- Measuring on this computer | Lighthouse warns on every run that this computer's CPU is slower than it expects (benchmark 600-1000; below 1000 triggers the warning). Builds made on Windows also lose the font preload links (Next.js 15.5 looks for "/next-font-loader/" with forward slashes; the Linux build on staging has them). So local scores are compared side by side (old and new build alternating) and the target is confirmed with PageSpeed Insights on staging | Honest, repeatable comparisons.
- Staging host (owner) | The owner deployed `main` to Zoho Catalyst Slate (https://krishna-arts.onslate.in, auto-deploy on) with the database on Aiven MySQL 8.4 (trial; 30 days left on 2026-10-18). Measured there: the server takes 0.6-5.5 s before the first byte even for cached pages and robots.txt (the same pages take 0.04-0.1 s on this computer); one request failed after 9 s | The slow server is now the largest part of the load time on a phone; hosting is settled in Phase 11 (OPEN-QUESTIONS #3).
- Tests and the live database | The local `.env` now points at the Aiven database. Database tests (`tests/db`, `admin-endpoints`) re-run the seed, which adds sample paintings and dev customers, so they are not run against it; they need a separate development database again | Phase 11 requires no dev seed data on the live site.

## 2026-10-18 (hosting)
- Slate stopped | Later the same day every Slate URL answered "You have exhausted the free tier allowance for Slate - Function size with 2048MB"; Slate runs the app as 2 GB functions and each request ran 1-5 s | A free serverless plan does not fit this app.
- Admin changes appear late on Slate | Admin saves call `revalidateTag`/`revalidatePath` correctly (`src/lib/cache.ts`), and the settings saved at 15:30 were on the live pages later, so changes arrived late rather than never. Most likely cause (not tested on Slate, which stopped first): several function copies each keep their own Next.js cache, a save clears only the copy that handled it, and the others serve the old page until the 5-minute safety revalidate. One long-running server (below) has one cache, so saves show at once | Owner report "admin changes do not show on the site".
- Cloudflare Workers not used | The free plan allows 10 ms CPU per request (Shop renders on every request, login hashing, PDFs and admin need more); the paid plan ($5/month) would need the OpenNext adapter, a replacement for the native argon2 module, Hyperdrive for MySQL and R2/D1 for the cache | Too much change and risk for now.
- Oracle Cloud Always Free for now | Option A of 11-deployment.md (Node 22, PM2, Nginx, HTTPS, MySQL on the machine, cron, daily backups) on a free Ampere A1 VM, 2 OCPU / 4 GB, Ubuntu 24.04, Mumbai or Hyderabad; a free DuckDNS address until a domain is bought; data moved from Aiven (trial ends in about 30 days). 4 GB rather than the free 12 GB so memory use stays above Oracle's 20% idle threshold (an Always Free VM with CPU, network and memory all below 20% for 7 days may be reclaimed). Guide: `docs/guides/05-oracle-cloud.md` | Owner choice: free until the shop has regular customers, then a paid VPS with the same steps.
- Database user | One MySQL user with rights on `krishna_arts` only (data, tables and indexes for migrations, LOCK TABLES for backups); no global rights. Backups run as root through the local socket | Least privilege without a separate migration user.
- Local only until a VPS (replaces the Oracle entry above) | Oracle declined the owner's Visa debit card, and the owner chose not to use free hosting: the site runs on the developer's computer until a VPS is bought. The local `.env` points at the local MySQL again (the Aiven line is kept as a comment), so the database tests can run again. The `deploy/` scripts target any Ubuntu 24.04 VPS (firewall with ufw); guide `docs/guides/05-vps-setup.md` | Owner decision; the VPS steps are ready for later.

## 2026-10-18 (owner request: home and header like memeraki.com)
- Reference memeraki.com, our look | The owner liked memeraki.com. We take its layout ideas only (announcement bar, two-row header with a Shop menu, picture tiles for themes, price ranges, a spotlight painting, an awards band, buyers' homes with reviews) and keep the Krishna Arts colours (gold, maroon, navy), fonts and content; none of its text, images or brand. Not taken: the offer pop-up (no pop-ups, 09-design.md), currency switch (PARKING-LOT), stores, India map, artist directory | Owner choices 2026-10-18: own colours, all four groups, Home stays at 8-9 sections.
- Header in two rows from 1024 px | Row 1: logo, a wide centred search, icons. Row 2: a maroon menu row (`bg-footer`, same colour as the footer) with the Shop menu, then the other pages; the logo replaces the Home link. The drawer now serves everything below 1024 px (was 1280) and also lists themes and price ranges | The Shop menu needs the room, and the second row leaves the search wide.
- Shop menu | A disclosure (button + panel of links, not an ARIA menu): opens on hover with a mouse, on click / Enter otherwise; Escape and an outside click close it. Lists only themes with paintings. Price ranges in `src/lib/price-ranges.ts`, inclusive and without overlap (Under ₹10,000 = up to ₹9,999) | Keyboard and screen reader friendly with little code.
- Announcement bar | Settings `header.announcement` (English + Hindi, hidden while English is empty) and `header.announcementHref` (site path or https link) in Settings > Brand | Festival dates and new arrivals without a code change.
- Hero peek from 1024 px | The current banner is 86% wide and centred with rounded corners; the neighbours show at the sides, dimmed. Phones keep full-width slides. Image `sizes` follow (86vw from 1024 px) | Layout idea from memeraki.com; no extra JavaScript.
- Theme tiles | "Shop by theme" moves up under the hero: 4:3 picture tiles (2 per row on phones, 4 from 1024 px) with the name on a maroon band, only themes that have paintings, and a last navy tile "Made for you" to Custom order, which replaces the separate custom-order banner (Home stays at 9 sections). A theme without its own picture shows its best painting (featured first, then the most expensive; `readCategoryTiles`) | New themes look right at once; owners can still set a picture in Admin > Categories.
- Price chips | The four price ranges as large chips under the tiles, the same ranges as the Shop menu | One tap to a budget, as on memeraki.com.
- Artist's pick | One painting large on Home with its first paragraph on a maroon card, "Buy for ₹…" and "Ask on WhatsApp" (when a number is set). Settings > Home and About has a painting chooser (`home.spotlightSlug`); Automatic or a sold / removed choice falls back to the first available featured painting (`spotlightCandidates`) | memeraki.com's founder's pick, with our owners' choice.
- Awards band instead of numbers | Real awards from the owners' visiting card as defaults (Patna Saras Praman Patra 2022, NRLM Award and Puraskar 2025, Ministry of Textiles artisan card), editable in Settings (`home.awards`, up to 6), with the four promises under them; the separate trust row under the hero is gone. No "24,000+ units sold"-style counters: we have no real figures yet | Never show made-up numbers.
- Settings defaults after a deploy | `getSettings()` fills keys missing from the cached copy with their defaults (`withDefaults`): the data cache outlives a deploy, and a page reading a new setting from an older copy crashed (seen with `home.awards`) | Robust deploys.
- Buyers' homes | Testimonial gets `homePhotoUrl` (the painting on the buyer's wall) and `rating` (1-5, optional), both nullable (migration `testimonial_home_photo_rating`). The reviews move up under "Meet the artists"; with any home photo the section is "In our buyers' homes". No "verified buyer" badge: testimonials are not linked to orders | memeraki.com's customer homes, without claims we cannot check.
- Home order and size | Hero, themes + prices, featured, artist's pick, awards + promises, meet the artists, reviews, as seen in, FAQ: still 9 sections (07-pages.md) | Owner chose to keep Home at 8-9 sections.

## 2026-10-18 (owner request: painting offers and coupons)
- Painting offers | `offerPrice` with optional start and end; `lib/pricing.ts` (effectivePrice) is the one rule for the storefront cards, the cart and checkout. The order line keeps `unitPrice` (what was charged) and `listPrice` (the regular price). Cards are cached up to 5 minutes, so an offer starts or ends on the site within that time; checkout always prices from the database at that moment and the existing total guard re-quotes if they differ | Owner chose "offer price + dates".
- Coupons | Percent (1-90, optional maximum) or rupees off; minimum order, dates, first order only, a total limit and a per-customer limit (default 1); switched on/off in Admin > Coupons (moved from PARKING-LOT). A use is an order with the coupon that is not cancelled, so cancelling (by anyone, or the 30-minute unpaid cleanup) gives the use back with no extra code. "First order" ignores unpaid attempts so a failed payment does not cost the welcome discount | Owner chose all four coupon features.
- No coupon on offer paintings | The discount and the minimum count only paintings not on offer; a cart of offer paintings only gets "Coupons do not apply to paintings already on offer" | Owner decision: one discount at a time.
- Coupon safety | The quote shows the discount or the reason (`couponProblem`, worded in the buyer's language). Placing the order re-checks the coupon inside the order transaction after locking its row (`SELECT ... FOR UPDATE`), so two buyers cannot take its last use; a coupon that stopped working since the quote stops the order with nothing charged. Discounts are whole rupees and always leave at least ₹1 to pay (Razorpay minimum). Shipping is never discounted | Payment safety rules, 02-architecture.md.
- Database rules | CHECKs: offer below price, list price above unit price, discount <= subtotal, total = subtotal + shipping - discount (replaces total = subtotal + shipping), coupon values and limits. Order.couponCode keeps the code if the coupon is ever deleted; a used coupon cannot be deleted, only switched off | The database backs up the services.
- Where the discount shows | Checkout summary, the customer's order page, admin order view, invoice PDF ("Coupon CODE - ₹X"), confirmation email, orders export (Discount and Coupon columns). Dashboard sales and "total spent" already use the order total, so they are net of discounts | Every list of amounts adds up.
- Filters and sort | Shop price filters, price sort and "similar price" use the regular price for now (PARKING-LOT) | Offers only lower prices; small effect, simpler queries.

## 2026-10-18 (owner requests: banners, sub-categories, dashboard, hashtags, reviews)
- Picture-only banners | Banner title, subtitle and button are all optional (Banner.titleEn nullable). Without text the hero shows no gradient or text, and the picture is named "Slide N of M" for screen readers | Owner request with a screenshot.
- Sub-categories, one level | Category.parentId; a sub-category's parent must be a main category, a main category with sub-categories cannot become one, a category is never its own parent (service checks; MySQL refuses a CHECK on a foreign-key column). Paintings can be in a main or a sub-category. Opening a main category in the shop (and the admin paintings filter) includes its sub-categories; home tiles and the footer list main categories with counts that include sub-categories; the Shop menu indents sub-categories; the breadcrumb shows Shop / main / sub. Switching a main category off switches its sub-categories off; deleting it is blocked while it has sub-categories | Owner chose one level.
- Dashboard sales report | The fixed 30-day chart is replaced by a report with filters in the address: period (today, 7 days, 30 days, this month, last month, this year, own dates) and category (sub-categories included). It shows sales, paid orders, paintings sold, the average order, a chart per day (up to 62 days) or per month, and sales per category, with a link to those orders. With a category it counts that category's paintings (before coupons and shipping) and leaves out custom-order payments, which have no category. Days are India days (`lib/report-range.ts`); the report is computed fresh, the cards above stay cached for 60 s | Owner chose date and category filters.
- Painting hashtags | Tag and PaintingTag tables (not a text column), so /shop?tag= and search use an index and a tag is shared by paintings. Up to 10 per painting, saved in the admin's order, lower case without "#", Hindi letters kept (`lib/tags.ts`). Shown on the painting page and searchable; not added to the page keywords | Owner chose "painting page" and "search".
- Painting reviews | Only a customer whose order with the painting is DELIVERED can review it (the order line is stored as proof), one review per customer and painting; writing again edits it. Every new or edited review is PENDING and shows nowhere until an admin approves it; Admin > Reviews has a badge and the owners get an email. The public sees "first name + last initial, city" from the order address, never the email. Approved reviews show on the painting page (average, list, JSON-LD aggregateRating) and in the home reviews section with the testimonials (3 newest reviews first). Photos go to their own signed Cloudinary folder `krishna-arts/reviews`; a removed or replaced review photo is not deleted from Cloudinary (the cleanup only touches the owners' media and avatars folders) | Owner chose "only buyers" and admin approval.
