# Pages (what each page shows)

Rule: any customer should be able to buy within a few clicks. Large painting images lead every page. No pop-ups on mobile.
Patterns taken from reference sites are explained in 10-reference-sites.md.

## Header and footer (every page)
- Header: logo, Home, Shop, Custom Order, About, Blog (can be hidden in Settings > Blog), Contact, cart icon (with count), login/account icon, EN / हिं toggle.
- On mobile (< 768px): logo, cart icon, menu button. The menu opens a drawer with the other links.
- Footer: short brand line with round social icons under it (Instagram, Facebook, YouTube, X, Pinterest, LinkedIn, Threads when their links are set in Settings, plus WhatsApp), quick links, policy links, contact (phone, email, city), "Secure payments by Razorpay".
- Floating WhatsApp button, bottom right, on every page except checkout.

## Home
At most 8 sections, in this order:
1. Hero banner: one large featured painting, short line, "Shop now" and "Order a custom painting" buttons. Image and text come from settings.
2. Trust row: 4 icons (Handmade original, Certificate of authenticity, Safe packaging, Secure online payment).
3. Featured paintings: up to 8 with `isFeatured`.
4. Categories: tiles with one image each.
5. Meet the artists: photo of the couple, 3–4 lines of their story, link to About.
6. As seen in: news channel logos/photos, mela and CM visit photos (from MediaItem), link to About.
7. Custom order banner: "Want a painting made for you?" with a button.
8. Testimonials: 3–6 admin-entered quotes (name, city, optional photo). Hidden if there are none.

## Shop
- Grid: 2 columns on mobile, 3–4 on desktop. Card: image, title, price, "Sold" badge if sold.
- Search box (title and description, EN and HI).
- Filters: category, price range, size (Small / Medium / Large, from `widthCm` × `heightCm`, ranges defined in 09-design.md), availability (show sold paintings: yes/no, default no).
- Sort: newest (default), price low to high, price high to low.
- Filters and sort live in the URL query so a link can be shared.
- Pagination: "Load more" button, 12 per page.

## Painting detail
- Image gallery with tap-to-zoom. Owners should upload a close-up of the foil and a photo on a wall.
- Title, price, availability (Available / Sold).
- Facts list: size in cm and inches, material (e.g. gold foil on canvas), framed or unframed, weight, artists, dispatch time ("Ships in N days").
- Description (EN or HI by language).
- Buttons: Add to cart, Buy now (adds to cart and opens checkout), Ask on WhatsApp (prefilled with the painting name and link).
- Share button (WhatsApp, copy link).
- Short notes: "Comes with a certificate of authenticity", returns summary with link to the returns policy.
- Sold paintings stay visible with a "Sold" badge and a "Order a similar custom painting" button instead of Add to cart.
- Below: "More from this category" (4 paintings).

## Cart
Items with image, title, price; remove button. Quantity is capped by stock (usually 1, so no quantity picker when stock is 1). Shipping estimate ("from ₹X, final charge at checkout"), subtotal. Items that sold out since being added are flagged and cannot go to checkout.

## Checkout
Login required (guest cart merges at login). Steps on one page: address (pick saved or add new) -> order summary with shipping charge for the zone -> Pay with Razorpay. After payment: confirmation page with order number, and an email.

## Custom order
Short explainer (how it works in 4 steps, typical time, advance payment) then the form from 01-requirements.md. Login required to submit; the form can be filled first and kept while logging in.

## About
Story of the artists, journey, photos, news coverage, mela photos, notable visitors (CM of Bihar). Media items grouped by type, newest first. Videos are links (YouTube) shown as embedded players.

## Blog (/blog, /blog/[slug])
Owner request (2026-10-17). Stories, photo galleries (melas, exhibitions, visits), YouTube videos and newspaper / TV features, managed in Admin > Blog.
- List: band with heading and intro (Settings > Blog), filter chips (All, Stories, Photos, Videos, In the news; with counts, empty types hidden), the newest featured post as a large card, then a grid of cards (picture with type badge, play icon or photo count, date and source, title, two lines, "Read more"). 12 per page with Newer / Older links (`?type=photos&page=2`).
- Post: back link, type badge, title, summary, date, source, share; the video (click to play) or the first photo; the text (drop cap in English); the other photos as a gallery with a lightbox (previous / next, arrow keys); "Read the original" box for a source link; three more posts; a band linking to the shop and custom orders.
- Hindi text falls back to English with a short note. Posts are static pages refreshed by the `blog` tags on every admin save.

## Contact
Form (name, email, phone, message), WhatsApp button, phone, email, social links, city/state (no full address unless owners want it).

## Account (customer dashboard, /account)
My Orders (status timeline, courier and tracking number, certificate download after delivery), My Custom Requests (status, quote, admin message, accept/decline, pay), Saved Addresses, Profile (name, phone, change password).

## Auth
Login, Register, Forgot password, Reset password. Simple forms, show/hide password, clear error messages.

## Policy pages
Shipping, Returns and refunds, Privacy, Terms. Text is editable by admin (stored in settings). These pages, plus Contact and About, must be live before applying for Razorpay live keys.

## 404
Friendly message with links to Home and Shop.
