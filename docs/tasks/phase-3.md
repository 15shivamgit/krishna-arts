# Phase 3: Authentication

**Goal:** Register, login, password reset, roles and protected areas.

Read first: specs/01-requirements.md, specs/02-architecture.md (Access control, Security), specs/07-pages.md (Auth, Account), specs/13-kratavo-reuse.md

## Tasks
- [x] NextAuth v4 credentials (from Kratavo `auth.ts`, `auth-token.ts`, `session.ts`, `session-validity.ts`, `password.ts`; no Google, no adapter): JWT with id, role, passwordChangedAt; admin session 12 h; lastLoginAt recorded
- [x] `middleware.ts` = access rules (`route-access.ts`, aware of the `/hi` prefix) + next-intl; `requireUser`, `requireAdmin`, `requireUserPage(locale)`, `requireAdminPage`; `admin-route.ts`, `api-route.ts`
- [x] Register, login, forgot password, reset password: API + pages in English and Hindi; hashed single-use reset tokens (30 min); reset link opens in the language it was requested from
- [x] Email module (Resend / Brevo / console in dev) with welcome, password reset and password changed templates in brand colours
- [x] Rate limits on login (per IP and per email), register, forgot password, change password; one generic login error; same answer for known and unknown emails
- [x] Account area (`/account`): profile (name, phone), change password (other devices signed out), addresses (add, edit, delete with confirmation, default; India state list + pincode, any country abroad), orders and custom requests placeholders
- [x] Admin root layout with `requireAdminPage()` so `/admin` is protected from day one (full shell in Phase 4)
- [x] Validation messages are translation keys, so every form error shows in English or Hindi
- [x] Tests: access rules incl. `/hi`, token expiry and reuse, register/login/reset/change-password, rate limit, address ownership and default, phone and address validation, translations complete

## Checked
- 86 tests pass; lint, typecheck, build pass.
- Browser (Edge, 390 px): anonymous `/account/addresses` -> login with callback; register -> `/account`; add address; customer `/admin` -> `/account?denied=admin`, `/api/admin/*` -> 403; Hindi account page and logout; Hindi wrong-password message; admin login -> `/admin`.
- Production build: each customer sees only their own profile and addresses.
- Fixed on the way: account menu widened the page on phones; address form failed when "Area, landmark" was empty.

## Done when
A customer can register, log in, reset the password and edit the profile; a customer cannot open `/admin`; seed admin can; owner has tested.
