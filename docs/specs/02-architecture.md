# Architecture

- **Frontend:** React (Vite), React Router, Tailwind CSS, react-i18next, Axios.
- **Backend:** Node.js + Express REST API.
- **Database:** MySQL with Prisma (see DECISIONS.md).
- **Auth:** JWT in httpOnly cookie (see DECISIONS.md); bcrypt for passwords; roles: customer, admin.
- **Payments:** Razorpay. Server creates the order, client pays, server verifies signature and handles webhook. Order is confirmed only after verification.
- **Images:** Cloudinary (fallback: local `uploads/`).
- **Email:** Nodemailer (order confirmation, password reset).

## Folder structure
```
krishna-arts/
  client/    React app
  server/    Express API
  database/  schema.sql, seed.sql
  docs/      this folder
```

## Payment safety rules
- Webhook route needs the raw request body (mount before `express.json()`) to verify the signature.
- Webhook and client-verify may both fire: confirming an order must be idempotent (check payment_status first).
- Never trust the amount from the client; recompute total on the server from DB prices.
- Decrement stock only after verified payment.

## Key API groups
Auth, Paintings, Categories, Cart, Orders, Payments, Custom Requests, Contact, Admin (CRUD for everything), Settings.

## Environment variables
DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, CLOUDINARY_*, SMTP_*, CLIENT_URL.
