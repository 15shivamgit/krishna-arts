# Pages (what each page shows)

Rule: any customer should be able to buy within a few clicks. Large painting images lead every page. No pop-ups on mobile.
Patterns taken from reference sites are explained in 10-reference-sites.md.

## Header and footer (every page)
- Announcement bar (owner request 2026-10-18, layout idea from memeraki.com): one line above the header from Settings > Brand, optional link; hidden while empty. Not sticky.
- Header from 1024 px, two rows: (1) logo and name, a wide search box with suggestions in the middle, EN / हिं toggle, theme toggle, wishlist heart with count, account button (profile photo, or the first letter and first name when signed in), cart icon with count; (2) a maroon menu row: "Shop" menu (themes = categories that have paintings, price ranges Under ₹10,000 / ₹10,000–₹25,000 / ₹25,000–₹1,00,000 / Above ₹1,00,000, "All paintings", "Get one made for you"), then Custom Order, About, Blog, Contact. The Shop menu opens on hover with a mouse and on click / Enter; Escape closes it.
- Below 1024 px: menu button (drawer with the links, My account, themes and price ranges as chips), logo, search icon (opens a full-width bar below), heart, cart; the account button shows from 640 px.
- Footer (layout from Kratavo, maroon band): brand and short line; Quick links (menu pages, Track order, My account); Shop (first 5 categories, "View all paintings"); Help & policies (FAQ and the four policies); "Join our community" (email sign-up, stored for the owners) with round social icons (Instagram, Facebook, YouTube, X, Pinterest, LinkedIn, Threads when set, plus WhatsApp); a contact row (email, phone, address or city, hours) and the legal details (grievance officer, GSTIN) only when filled in Settings > Legal; bottom bar with copyright, "Secure payments by Razorpay" and the tagline.
- Floating WhatsApp button, bottom right, on every page except checkout.

## Home
9 sections, in this order (layout ideas from memeraki.com, owner request 2026-10-18; DECISIONS.md):
1. Hero banner (Admin > Banners, up to 3): from 1024 px the current banner is centred with rounded corners and the neighbours peek in; full width on phones.
2. Shop by theme: picture tiles (4:3) for themes that have paintings, name and count on a maroon band (picture from Admin > Categories, else the theme's best painting), a last "Made for you" tile to Custom order; under them "Shop by price" chips (the four price ranges).
3. Featured paintings: up to 8 with `isFeatured`.
4. Artist's pick: one painting large with its first paragraph, "Buy for ₹…" and "Ask on WhatsApp" (Settings > Home and About; Automatic = first available featured). Hidden when there is none.
5. Awards and recognition (Settings, up to 6) with the four promises (Handmade original, Certificate of authenticity, Safe packaging, Secure online payment) under them.
6. Meet the artists: photo of the couple, 3–4 lines of their story, link to About.
7. Reviews (Admin > Testimonials plus approved buyer reviews, up to 6: the 3 newest buyer reviews first, then testimonials, then more buyer reviews; 2026-10-18): stars when given; buyer reviews say "Verified buyer · <painting>" with a link; with a photo of the painting in a buyer's home the cards lead with it and the section is "In our buyers' homes", else "What our buyers say". Swipe row on phones. Hidden if there are none.
8. As seen in: news channel logos/photos, mela and CM visit photos (from MediaItem), link to About.
9. FAQ (owner request 2026-10-17), just above the footer: the first 6 questions from Settings > FAQ in two accordion columns, "All questions" link to /faq. Hidden if there are none.

## Shop
- Grid: 2 columns on mobile, 3–4 on desktop. Card: image, title, price, "Sold" badge if sold.
- Search box (title and description, EN and HI).
- Filters: category, price range, size (Small / Medium / Large, from `widthCm` × `heightCm`, ranges defined in 09-design.md), availability (show sold paintings: yes/no, default no).
- Sort: newest (default), price low to high, price high to low.
- Filters and sort live in the URL query so a link can be shared.
- Pagination: "Load more" button, 12 per page.

## Painting detail
- Image gallery with tap-to-zoom. Owners should upload a close-up of the foil and a photo on a wall.
- Hashtags (2026-10-18) under the description as chips; each opens /shop?tag=<tag>, where the shop shows "#tag" with "Show all paintings". Searching a hashtag ("diwali" or "#diwali") also finds its paintings.
- Title, price, availability (Available / Sold). While an offer runs: the offer price, the regular price struck through, a gold "N% off" badge and "Offer ends <date>" when it has an end (cards show the badge and struck price too).
- Facts list: size in cm and inches, material (e.g. gold foil on canvas), framed or unframed, weight, artists, dispatch time ("Ships in N days").
- Description (EN or HI by language).
- Buttons: Add to cart, Buy now (adds to cart and opens checkout), Ask on WhatsApp (prefilled with the painting name and link).
- Share button (WhatsApp, copy link).
- Short notes: "Comes with a certificate of authenticity", returns summary with link to the returns policy.
- Buyer reviews (2026-10-18): under the title "★ 4.8 out of 5 · 5 reviews" links to a "Buyer reviews" section below the details: the average, then up to 20 approved reviews (stars, words, the buyer's photo, "Asha D., Patna", "Verified buyer", month). Hidden when there are none. Product JSON-LD gets aggregateRating and up to 5 reviews.
- Sold paintings stay visible with a "Sold" badge and a "Order a similar custom painting" button instead of Add to cart.
- Below: "You may also like" (up to 8): available paintings from the same category, then other categories at a similar price (half to double, closest first), then any other available painting, and last sold ones from the same category; a swipeable row on phones, a 4-column grid from 1024 px; link "More from <category>".

## Cart
Items with image, title, price; remove button. Quantity is capped by stock (usually 1, so no quantity picker when stock is 1). Shipping estimate ("from ₹X, final charge at checkout"), subtotal. Items that sold out since being added are flagged and cannot go to checkout.

## Checkout
Login required (guest cart merges at login). Steps on one page: address (pick saved or add new) -> order summary with shipping charge for the zone and a "Have a coupon?" box (applied code with Remove, the discount line, or the reason it cannot be used) -> Pay with Razorpay. After payment: confirmation page with order number, and an email.

## Custom order
Short explainer (how it works in 4 steps, typical time, advance payment) then the form from 01-requirements.md. Login required to submit; the form can be filled first and kept while logging in.

## About
Story of the artists, journey, photos, news coverage, mela photos, notable visitors (CM of Bihar). Media items grouped by type, newest first. Videos are links (YouTube) shown as embedded players.

## Blog (/blog, /blog/[slug])
Owner request (2026-10-17). Stories, photo galleries (melas, exhibitions, visits), YouTube videos and newspaper / TV features, managed in Admin > Blog.
- List: band with heading and intro (Settings > Blog), filter chips (All, Stories, Photos, Videos, In the news; with counts, empty types hidden), the newest featured post as a large card, then a grid of cards (picture with type badge, play icon or photo count, date and source, title, two lines, "Read more"). 12 per page with Newer / Older links (`?type=photos&page=2`).
- Post: back link, type badge, title, summary, date, source, share; the video (click to play) or the first photo; the text (drop cap in English); the other photos as a gallery with a lightbox (previous / next, arrow keys); "Read the original" box for a source link; three more posts; a band linking to the shop and custom orders.
- Hindi text falls back to English with a short note. Posts are static pages refreshed by the `blog` tags on every admin save.

## FAQ (/faq)
All questions from Settings > FAQ as one accordion (native details/summary, no JavaScript), FAQPage structured data, then "Still have a question?" with WhatsApp and Contact.

## Contact
Form (name, email, phone, message), WhatsApp button, phone, email, social links, city/state (no full address unless owners want it).

## Account (customer dashboard, /account)
Wishlist (saved paintings as shop cards; the heart removes one), profile photo on the Profile page, My Orders (status timeline, courier and tracking number, certificate download after delivery; after delivery each painting has "Write a review": 1-5 stars, at least 10 characters, an optional photo; it then shows "Waiting for approval" / "Shown on the website" / "Not shown" and "Edit review", and an edit waits for approval again), My Custom Requests (status, quote, admin message, accept/decline, pay), Saved Addresses, Profile (name, phone, change password).

## Auth
Login, Register, Forgot password, Reset password. Simple forms, show/hide password, clear error messages.

## Policy pages
Shipping, Returns and refunds, Privacy, Terms. Text is editable by admin (stored in settings). These pages, plus Contact and About, must be live before applying for Razorpay live keys.

## 404
Friendly message with links to Home and Shop.
