# Admin Panel (/admin)

Built in Phases 4 and 5, before the storefront, modelled on the Kratavo admin (`src/components/admin/*`, `src/app/admin/*`). Users: the owner, his brother and sister-in-law. They are not technical and will often use a phone.

## Access
- Role ADMIN only. `app/admin/layout.tsx` calls `requireAdminPage()`; every `/api/admin/*` handler uses `adminRoute()`.
- Admin sessions end 12 hours after login. `noindex` on all admin pages.
- Admins are not created by sign-up: the first comes from the seed, others are promoted in Customers.

## Layout (AdminShell)
- Top bar: menu button (mobile), "Krishna Arts admin", "Signed in as <name>", logout.
- Sidebar (desktop, collapsible to icons, choice remembered) / drawer (below 1024px):
  Dashboard, Orders, Custom requests, Paintings, Categories, Banners, Media, Testimonials, Reviews (badge: reviews waiting, 2026-10-18), Customers, Messages, Settings, View store.
- Sidebar shows counts as badges: orders to pack, new custom requests, unread messages.

## Shared components (copy from Kratavo, restyle with our tokens)
| Component | Use |
|---|---|
| PageHeader | title, short help line, primary action button |
| DataTable | columns, row link, empty state, loading skeleton; becomes stacked cards below 640px |
| usePagedList | cursor "Load more", refetch on filter change |
| Filters bar | search box (debounced), select filters, kept in the URL |
| ConfirmDialog | every delete, cancel, role change; says exactly what will happen |
| Toast | result of every save ("Painting saved") |
| ImageUploader | multiple images, signed Cloudinary upload, progress, drag to reorder, first = cover, alt text, remove; paste-URL fallback without keys |
| MoneyInput | rupees in, paise out; shows ₹ and Indian grouping |
| StatCard, SalesChart | dashboard |
| StatusBadge | one colour per status, same in lists and detail |
| ExportMenu | CSV / Excel / PDF of the current filtered list |
| SortableList | drag order for banners, categories, media, testimonials |
| SlugChangeWarning | warns that old links break when a published slug changes |

## Modules

### 1. Dashboard
Sales report (2026-10-18): filters for period (today, 7 days, 30 days, this month, last month, this year, own dates) and category (sub-categories included), kept in the address; sales, paid orders, paintings sold, average order, chart per day or month, sales per category, link to the orders.
- Cards: sales today, sales this month, sales all time (PAID orders not cancelled + paid custom-order payments), orders to pack (PLACED), custom requests waiting for a quote (REQUESTED) or waiting for work (ACCEPTED with advance paid), unread messages, paintings available / sold.
- Sales chart: daily sales for the last 30 days (IST days).
- Recent orders (10) and recent custom requests (5) with links.
- Warnings: "Placeholder settings still in use" (any `[OWNER]` setting empty), "Published paintings without an image", "Razorpay / Cloudinary / email not configured".
- Cached 60 s; numbers must match the Orders list for the same filter.

### 2. Orders
- List: order number, date, customer, total, payment status, order status, zone. Filters: status, payment status, zone, date range. Search: order number, customer name, email, phone. Export.
- Detail: items with image and snapshot, address (copy button), totals, payments (Razorpay ids with a link to the Razorpay dashboard), status timeline with who changed it, internal notes.
- Actions:
  - Move forward: PLACED -> PACKED -> SHIPPED -> DELIVERED (steps may be skipped, never backwards). SHIPPED needs courier name and tracking number. Each change emails the customer.
  - Cancel (only PLACED or PACKED, reason required): stock returned; if paid, shows "Refund in Razorpay, then click Mark refunded".
  - Mark refunded: payment -> REFUNDED, internal note.
  - Add internal note.
  - Invoice PDF, packing slip PDF, certificate PDF per item (after DELIVERED).
- PENDING (unpaid) orders are shown under a separate filter and cannot be moved; they auto-cancel after 30 min.

### 3. Custom requests
- List: request number, date, customer, budget, needed-by, status. Filters: status. Search: number, customer. Export.
- Detail: description, size, colours, budget, needed-by, reference images (click to enlarge, download), customer contact with WhatsApp link, payments, timeline.
- Actions by status:
  - REQUESTED: Send quote (price, estimated days, advance % default from settings, message) -> QUOTED, email to customer. Or Cancel with reason.
  - QUOTED: edit quote (re-sends email), or wait for the customer.
  - ACCEPTED (advance paid) -> IN_PROGRESS -> READY (customer is asked to pay the balance if any) -> SHIPPED (courier + tracking; allowed only when fully paid) -> DELIVERED.
  - Cancel any time before SHIPPED (reason; refund note if money was paid).
- Optional: "Create painting from this request" is in PARKING-LOT, not v1.

### 4. Paintings
- List: cover image, title, category, price, size, stock (Available / Sold), published, featured, updated. Filters: category, available/sold, published/hidden, featured. Search: title (EN/HI), slug. Quick toggles: published, featured. Export.
- Form (one page, sections):
  1. Basic: title EN, title HI, slug (auto from English title, editable, unique), category, published, featured.
  2. Price and stock: price (₹), stock (default 1), "Mark sold" button (sold offline, writes StockMovement SOLD_OFFLINE with a note). Offer (optional, 2026-10-18): offer price below the price, start and end (India time, both optional), live preview "shows ₹X instead of ₹Y (N% off)". The list shows a running offer next to the struck price.
  3. Details: width cm, height cm (inches shown live), size note, material (suggestions: "Gold foil on canvas", "Gold foil on board"), framed yes/no, weight (g), dispatch days.
  4. Description EN, description HI (plain text). Hashtags (2026-10-18): up to 10, typed as "#diwali #gift #pooja room", shown as chips while typing; saved lower case without "#".
  5. Images: ImageUploader, up to 10. Help text: "Add a close-up of the foil and a photo on a wall."
  6. SEO (collapsed): meta title (70 chars), meta description (160 chars), preview.
- Rules: soft delete with confirm; a painting in any order can only be hidden or soft-deleted. Saving revalidates `paintings`, `painting:{slug}`, home. Stock edits always write a StockMovement. Images removed on save are deleted from Cloudinary if nothing else uses them.

### 4a. Coupons (owner request 2026-10-18)
List: code, status (working, starts later, ended, all used, off), discount, minimum, first order only, uses so far / limit, dates, note; on/off switch. Form: code (upper case, 3-30 letters, numbers, dashes), percent (1-90, optional maximum ₹) or rupees off, minimum order (on paintings not on offer), works from / until, total uses, uses per customer (default 1), first order only, a private note. A coupon used in any order cannot be deleted, only switched off. Never applies to paintings on offer.

### 5. Categories
Name EN, name HI, slug, cover image, active, drag order, and (2026-10-18) "Inside a main category" for a sub-category, one level only. The list shows each sub-category indented under its main category with "Inside X". Delete blocked while non-deleted paintings or sub-categories use it (message says how many). Switching a main category off switches its sub-categories off too. The painting form and the paintings filter show sub-categories with a dash; filtering by a main category includes its sub-categories.

### 6. Banners (home hero)
Image (desktop), mobile image, title / subtitle EN + HI, button label EN + HI, link, active, start/end date, drag order. Max 3 active (validation message). Title, subtitle and button are optional (2026-10-18): a banner can be just a picture.

### 7. Media (About page and "As seen in")
Type (News / Mela / Visit), title EN + HI, link (news article or YouTube), image, date, published, order. YouTube links show a preview.

### 7b. Blog (owner request, 2026-10-17)
List: cover, title, type, date; filters type and published; quick switches Published and Featured. Form (one page): type (Story / Photo gallery / Video / Newspaper-TV), title EN + HI, slug, date, published, featured; summary and full text EN + HI (plain text, blank line = new paragraph); photos (up to 20, first is the cover); YouTube link (required for Video); newspaper or channel name and link; Google search fields. Publishing needs a photo or a YouTube link. Deleting is permanent (posts are not linked to orders) and removes unused photos from Cloudinary. Settings > Blog: show Blog in the menu (yes/no) and the intro text.

### 7c. Subscribers (owner request, 2026-10-17)
Emails from the footer sign-up: list with search, language and date; export CSV / Excel / PDF; remove an address (e.g. on request). The site sends no newsletters itself.

### 8. Testimonials
Name, city, quote EN + HI, photo (optional), photo of the painting in their home (optional), stars 1-5 (optional), published, order. Home shows the section only when at least one is published; with at least one home photo it is called "In our buyers' homes".

### 8a. Reviews (owner request 2026-10-18)
Buyer reviews of delivered paintings in three tabs: To approve, On the website, Hidden. Each shows the stars, words, photo, painting (opens the shop page), customer name, email and order number, and the public name ("Asha D., Patna"). Approve shows it on the painting page and the home reviews section; Hide / Don't show takes it off; Delete (confirm) removes it and lets the buyer write a new one. The owners get an email for every new or changed review.

### 9. Customers
- List: name, email, phone, orders count, total spent, joined, role, active. Search, filter by role. Export.
- Detail: profile, addresses, orders, custom requests.
- Actions: deactivate / reactivate (cannot log in, data kept), make admin / remove admin (confirm; you cannot remove your own role; the last admin cannot be removed).

### 10. Messages
Inbox of contact form messages: unread first, mark read/unread, reply by email or WhatsApp links, delete (confirm).

### 11. Settings (tabs; each tab saves on its own)
Owners set every business value here themselves; nothing needs a developer.
| Tab | Keys |
|---|---|
| Brand | site.name, site.tagline EN/HI, site.logoUrl (header), site.logoFooterUrl, site.faviconUrl; defaults are the chosen logo files |
| Contact | site.whatsappNumber, site.phone, site.email, site.city, site.supportHours, social.instagram, social.facebook, social.youtube |
| Shipping | shipping.bihar, shipping.restOfIndia, shipping.international (₹), shipping.internationalEnabled, shipping.countries (list, empty = all), shipping.customsNote EN/HI (e.g. "Customs duty, if any, is paid by the buyer"), shipping.deliveryText EN/HI, painting.defaultDispatchDays (prefills new paintings) |
| Custom orders | custom.defaultAdvancePercent, custom.typicalDays, custom.intro EN/HI |
| Home and About | home.trustChips (max 4, EN/HI), home.artistsImageUrl, home.artistsStory EN/HI, about.story EN/HI, about.photos (up to 8 images) |
| Certificate | certificate.artistNames, certificate.signatureUrl, certificate.footerText; "Download sample certificate" button |
| Policies | policy.shipping, policy.returns, policy.privacy, policy.terms (EN, optional HI) |
| Notifications | notify.adminEmails (list; new orders, custom requests, messages) |
| SEO | seo.defaultTitle, seo.defaultDescription, seo.ogImageUrl, analytics.gaId |
Razorpay, Cloudinary and email keys are never stored in settings; the tab shows only "configured / not configured".

**Live update rule:** saving a setting (or any painting, category, banner, media item or testimonial) calls `revalidateTag` for the tags it touches, so the storefront shows the change on the next page load, without a redeploy. After save the toast says "Saved. Live on the website now." with a "View" link. A test asserts each admin mutation revalidates its tags.

**Sample content:** the seed fills story, artist story, testimonials and media with text starting `[Sample]`. The dashboard lists every setting or item that is still sample or empty, with a link to fix it.

## UX rules
- Big buttons (min 44px), plain words ("Mark as shipped", not "Update status"), help text under hard fields.
- Confirm before delete, cancel and role changes; toast after every save; unsaved-changes warning on forms.
- Every list has loading, empty ("No paintings yet. Add your first painting") and error states.
- Works at 360px: tables become cards, forms are one column, sticky Save button at the bottom.
- Light and dark mode, same toggle as the store (Kratavo admin has it too).
- Gold page progress bar on every navigation; skeletons while lists load (14-performance-and-motion.md).

## Acceptance criteria
- A customer or anonymous user gets 403/401 on every `/api/admin` route (automated test) and is redirected away from `/admin`.
- An owner can, on a phone: add a painting with 3 images, publish it, mark it sold, send a custom-order quote, ship an order with tracking, and change the WhatsApp number, without help.
- Duplicate slug and a missing image on publish show clear messages. Big phone photos are shrunk to 2400 px before upload; a file that is not an image, over 25 MB, or still over 5 MB after shrinking shows a clear message.
- Two admins changing the same order: the second gets "Someone else changed this order, reload".
- Exports match the filtered list.
