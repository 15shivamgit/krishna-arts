# Requirements

Source: `docs/Krishna Arts - Website Requirements Document.pdf`. This file is the short version; page-by-page detail is in 07-pages.md.

## Public pages
Home, Shop (search, filters, sort), Painting Detail, Cart, Checkout, Custom Order, About (media + visitors), Contact, Login/Register/Forgot password, Policy pages (shipping, returns, privacy, terms), 404.

## Customer features
- Register/login required to order (name, email, phone, password). Forgot password by email. Browsing and the cart work without login (guest cart kept in the database by a signed cookie, merged at login).
- Dashboard: My Orders (with status), My Custom Requests (status, quote, admin message), Saved Addresses, Profile.
- Search and browse paintings; filter by category, price, size, availability; sort by newest or price.
- Painting detail: Add to cart, Buy now, Ask on WhatsApp, share.
- Cart, checkout, Razorpay payment (UPI, cards, net banking, international cards). Online payment only, no COD.
- Order status: Placed -> Packed -> Shipped (courier + tracking no.) -> Delivered. Admin may also mark Cancelled (with refund handled manually in Razorpay in v1).
- Certificate of authenticity: a PDF per painting, downloadable from My Orders once the order is Delivered.
- Floating WhatsApp button on all pages (prefilled with painting name on detail page).
- Contact form, phone, email, social links.

## Paintings
- Each painting is sold as it is (framed or unframed is a fact on the page, not a choice).
- Mostly one-of-a-kind (stock 1). Sold paintings stay visible with a "Sold" badge.
- Sizes are stored in cm and shown in cm and inches.

## Custom order
Form: idea description, size, colors/theme, up to 3 reference images, budget, needed-by date. Contact details come from the account.
Statuses: Requested -> Quoted -> Accepted or Declined -> In Progress -> Ready -> Shipped -> Delivered. Admin can mark Cancelled at any point before Shipped.
Flow: Customer submits -> Admin sends quote, time estimate, advance % and a message -> Customer accepts or declines -> Pays advance (or full if advance is 100%) -> status becomes Accepted when the advance is paid -> work starts (In Progress) -> when Ready, customer pays the balance -> Shipped (only when fully paid) -> Delivered.
Replies to the customer use the admin message field; longer conversations happen on WhatsApp.

## Policies (default, owners have none yet; editable on policy pages)
- Returns: no returns on custom paintings. Ready-made paintings can be returned within 7 days if unused and in original packaging; buyer pays return shipping.
- Damage in transit: report within 48 hours with unboxing photos or video; we replace or refund in full.
- Cancellation: free before the order is Packed; after that, not possible.
- Refunds: to the original payment method within 7 working days, processed manually in v1.
- Packaging: every painting is packed protectively; insurance is optional and not in v1.
- No GST is charged or shown on invoices.
Owners should review this text before launch.

## Shipping
Courier delivery, charge added at checkout. Admin-configurable flat rate per zone. Zone comes from the delivery address:
- country is India and state is Bihar -> Bihar
- country is India, any other state -> Rest of India
- any other country -> International
Shipping charge is per order, not per painting.

## Admins
More than one admin (owner, brother, sister-in-law). First admin comes from the seed; an admin can make another registered user an admin. Nobody can remove their own admin role, and the last admin cannot be removed. Full admin spec: 06-admin-module.md.

## Non-functional
Mobile-first, fast image loading (lazy load, compressed), basic SEO and Open Graph tags (links look good on WhatsApp), sitemap, secure auth, input validation, rate limiting on login/forgot password/contact.
