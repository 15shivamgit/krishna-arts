# Phase 11: Testing, Security and Launch

**Goal:** Safe, tested site live on the internet.

Read first: specs/02-architecture.md (Security), specs/11-deployment.md, specs/OPEN-QUESTIONS.md

## Tasks
- [ ] Playwright smoke tests: browse, register, buy, custom order, admin manage
- [ ] Security review: headers, rate limits, admin route test, secrets, `npm audit`
- [ ] Production server: Node 22, PM2, Nginx, HTTPS, MySQL with least-privilege user, daily backups (one restore tested), cron jobs
- [ ] Domain and email sending domain (SPF, DKIM, DMARC)
- [ ] Real paintings, media and policy text loaded; dev seed data absent; admin password rotated
- [ ] Razorpay live keys (site review), international payments, webhook URL and secret
- [ ] Go-live checklist in 11-deployment.md

## Done when
Site is live on the domain, a real ₹1 test order is paid and refunded, owner has signed off.
