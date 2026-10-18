# Phase 11: Testing, Security and Launch

**Goal:** Safe, tested site live on the internet.

Read first: specs/02-architecture.md (Security), specs/11-deployment.md, specs/OPEN-QUESTIONS.md

## Tasks
- [ ] Playwright smoke tests: browse, register, buy, custom order, admin manage
- [ ] Security review: headers, rate limits, admin route test, secrets, `npm audit`
- [ ] Production server: Node 22, PM2, Nginx, HTTPS, MySQL with least-privilege user, daily backups (one restore tested), cron jobs (scripts and VPS guide ready, see Checked; waiting for the owners to buy a VPS)
- [ ] Domain and email sending domain (SPF, DKIM, DMARC)
- [ ] Real paintings, media and policy text loaded; dev seed data absent; admin password rotated
- [ ] Razorpay live keys (site review), international payments, webhook URL and secret
- [ ] Go-live checklist in 11-deployment.md

## Done when
Site is live on the domain, a real ₹1 test order is paid and refunded, owner has signed off.

## Checked (2026-10-18, hosting, started early at the owner's request)
- Slate (the owner's first deploy) stopped serving on 2026-10-18 ("free tier allowance exhausted"). Oracle Cloud Always Free was tried next, but the card was declined, so the site stays local until the owners buy a VPS (DECISIONS.md 2026-10-18).
- Added `deploy/` scripts for any Ubuntu 24.04 VPS, `ecosystem.config.cjs`, `.gitattributes` (LF for scripts) and `docs/guides/05-vps-setup.md`. Checked here: shell syntax of every script, the cron installer run twice against a stand-in crontab (one Krishna Arts block, other lines kept), the PM2 config lints. Not yet run on a real server.
- Open: owners buy a VPS and domain (guide steps 1-2); then steps 3-9 on the server, a restore test, and an off-server copy of the backups.
