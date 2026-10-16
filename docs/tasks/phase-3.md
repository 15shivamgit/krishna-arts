# Phase 3: Authentication

**Goal:** Register, login, password reset, roles and protected areas.

Read first: specs/01-requirements.md, specs/02-architecture.md (Access control, Security), specs/07-pages.md (Auth, Account), specs/13-kratavo-reuse.md

## Tasks
- [ ] NextAuth v4 credentials (copy Kratavo `auth.ts`, `auth-adapter.ts`, `auth-token.ts`, `session.ts`, `session-validity.ts`, `password.ts`; remove Google): JWT with id, role, passwordChangedAt; admin session 12 h
- [ ] `middleware.ts` + `route-access.ts`; `requireUser`, `requireAdmin`, `requireUserPage`, `requireAdminPage`; `admin-route.ts`
- [ ] Register, login, forgot password, reset password (API + pages, bilingual), hashed single-use reset tokens (30 min)
- [ ] Email module (console transport in dev) with welcome and reset templates
- [ ] Rate limits on login, register, forgot password; generic error messages
- [ ] Account shell (`/account`): profile edit, change password, addresses CRUD
- [ ] Empty admin layout with `requireAdminPage()` so `/admin` is protected from day one
- [ ] Tests: auth rules, token expiry and reuse, customer gets 403 on an admin route

## Done when
A customer can register, log in, reset the password and edit the profile; a customer cannot open `/admin`; seed admin can; owner has tested.
