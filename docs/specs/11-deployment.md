# Deployment (proposal, owners to confirm budget)

One Next.js app (store + admin + API), so client and API are always on the same origin.

## Now: local only, then Option A (owner, 2026-10-18)
No hosting for now: the site runs on the developer's computer until the owners buy a VPS
(DECISIONS.md 2026-10-18). Then Option A below, step by step in `docs/guides/05-vps-setup.md`.
Scripts in `deploy/` (any Ubuntu 24.04 server): `setup-server.sh` (packages, firewall, database
and user, deploy key), `setup-https.sh` (Nginx + Let's Encrypt), `deploy.sh` (release steps
below), `install-cron.sh` and `backup.sh`; PM2 reads `ecosystem.config.cjs`. Backups stay on the
server until an off-server copy is set up.

## Option A (recommended): one small VPS
- VPS with 2 GB RAM in Mumbai (Hostinger / DigitalOcean / Lightsail).
- Node 22, `npm run build`, run `next start` with PM2; Nginx in front (HTTPS with Let's Encrypt, gzip, `client_max_body_size` small since uploads go straight to Cloudinary).
- MySQL 8 on the same server with a least-privilege user; daily `mysqldump` copied off the server, kept 14 days.
- System cron: `npm run job:cancel-unpaid` every 5 min (cancels unpaid orders after 30 min), `npm run job:purge-carts` daily.
- `TRUSTED_PROXY_HOPS=1` so rate limits see the real client IP.

## Option B: Vercel + managed MySQL
Simpler deploys, but MySQL must be hosted elsewhere (Railway, Aiven), cron moves to Vercel Cron, and costs rise with traffic. Use only if the owners do not want to manage a server.

## Environments
- local: developer machine, console emails, Razorpay test keys
- staging: same setup as production with test keys; from Phase 5 (owners enter real data) and Phase 7 (payments on a phone)
- production: live keys

## Release steps
1. `git pull`, `npm ci`
2. `npm run db:deploy`
3. `npm run build`, `pm2 reload krishna-arts`
4. Smoke test: home, shop, login, admin dashboard, a test payment on staging
5. `BASE_URL=<site> npm run check:pages` (accessibility, phone width, both languages) and PageSpeed Insights mobile on Home, Shop, a painting and About

## Go-live checklist
- [ ] Policy pages, Contact and About live (Razorpay checks the site)
- [ ] PageSpeed Insights mobile >= 90 on Home, Shop, a painting and About; sitemap submitted in Google Search Console
- [ ] Razorpay live keys + webhook URL (`/api/webhooks/razorpay`) and secret set
- [ ] International payments enabled in Razorpay (needs approval)
- [ ] Admin password rotated; dev seed data absent
- [ ] Email domain verified (SPF/DKIM/DMARC) so mails don't go to spam
- [ ] Backups running and one restore tested
- [ ] Error logging on (PM2 logs at least)
- [ ] Google Search Console: sitemap submitted
