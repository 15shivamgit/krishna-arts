# Requirements

## Public pages
Home, Shop (filters + sort), Painting Detail, Cart, Checkout, Custom Order, About (media + visitors), Contact, Login/Register, Policy pages (shipping, returns, privacy, terms).

## Customer features
- Register/login required to order (name, email, phone, password). Forgot password by email.
- Dashboard: My Orders (with status), My Custom Requests, Saved Addresses, Profile.
- Cart, checkout, Razorpay payment (UPI, cards, net banking, international cards).
- Order status: Placed -> Packed -> Shipped (courier + tracking no.) -> Delivered. Admin may also mark Cancelled (with refund handled manually in Razorpay in v1).
- Floating WhatsApp button on all pages (prefilled with painting name on detail page).
- Contact form, phone, email, social links.

## Custom order
Form: idea description, size, colors/theme, up to 3 reference images, budget, needed-by date.
Flow: Customer submits -> Admin sends quote + time -> Customer accepts -> Pays (full or advance) -> Status: Quoted, Accepted, In Progress, Ready, Shipped, Delivered.

## Policies (default, owners have none yet; editable on policy pages)
- Returns: no returns on custom paintings. Ready-made paintings can be returned within 7 days if unused and in original packaging; buyer pays return shipping.
- Damage in transit: report within 48 hours with unboxing photos; we replace or refund in full.
- Cancellation: free before the order is Packed; after that, not possible.
- Refunds: to the original payment method within 7 working days, processed manually in v1.
- Packaging: every painting is packed protectively; insurance is optional and not in v1.
- No GST is charged or shown on invoices.
Owners should review this text before launch.

## Shipping
Courier delivery, charge added at checkout. Zone is picked from the delivery address (Bihar / rest of India / international). Admin-configurable flat rate per zone (Bihar, rest of India, international).

## Non-functional
Mobile-first, fast image loading (lazy load, compressed), basic SEO and Open Graph tags, secure auth, input validation, rate limiting on login/contact.
