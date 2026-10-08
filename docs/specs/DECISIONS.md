# Decisions Log

Format: date | decision | reason

- Stack | React + Node.js + MySQL | Chosen by owner.
- Login required to order | Owner requirement; also needed for dashboard and custom orders.
- Docs in English | AI tools work best with English instructions.
- Shipping | Flat rate per zone | Simple for owners to manage.
- Courier tracking | Manual entry in v1 | Keeps scope small.
- ORM | Prisma | Replaces the "Prisma or Sequelize" open choice in architecture; typed, simple migrations.
- Auth token | JWT in httpOnly, Secure, SameSite cookie | Safer than localStorage against XSS. CORS must allow credentials from CLIENT_URL only.
- Guest cart | Confirmed by owner. Cart lives in browser localStorage; merged into the DB cart at login | Visitors can browse and add before being forced to register.
- Stock | Paintings are mostly one-of-a-kind. Stock is decremented only after payment is verified; a painting that sold out while in a cart is flagged at checkout | Prevents selling the same painting twice.
- Currency | INR only in v1, international cards supported via Razorpay | Avoids multi-currency complexity.
- i18n | react-i18next is set up in Phase 1, not Phase 8 | Coding standard forbids hardcoded strings, so retrofitting later would mean rewriting every page.
- Tax | Owners are not GST-registered; prices are final, invoice shows no GST | Revisit if turnover requires registration.
- Payments table | Separate `payments` table for orders and custom requests | Advance + balance payments do not fit in one column on orders.
- Folder name | Repo folder is `Tenjor`; `krishna-arts/` in architecture is the logical name only | Avoids confusion for AI tools.
