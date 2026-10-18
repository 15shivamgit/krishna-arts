# Putting the site on a VPS

How to run the site on one Linux server: Option A of specs/11-deployment.md (Node 22, PM2, Nginx,
HTTPS, MySQL on the same machine, daily backups, cron). Until the owners buy a VPS the site runs
only on the developer's computer (DECISIONS.md 2026-10-18).

Steps 1-2 are done by the owner in the browser. Steps 3-9 run on the server (a developer, or
Claude with the server address and SSH key, can do them).

## 1. Buy the VPS and a domain
- VPS: Ubuntu **24.04**, at least **2 GB RAM**, in **India (Mumbai)**, e.g. Hostinger KVM 1,
  DigitalOcean or AWS Lightsail. Hostinger accepts UPI.
- When asked for SSH access, add an SSH key (or note the root password the provider gives).
- Domain (e.g. from Hostinger, GoDaddy or Namecheap). In its DNS settings add an **A record**:
  name `@`, value = the server's public IP (and the same for `www` if wanted). Until a domain is
  bought, a free https://www.duckdns.org name pointing to the IP also works.
- Note the server's **public IP**.

## 2. Check the provider's firewall
Some providers have a firewall in their panel as well (Lightsail "Networking", DigitalOcean
"Firewalls"). Allow TCP **22, 80 and 443** there. The server's own firewall is set up in step 4.

## 3. A normal user on the server (once)
Log in as root (`ssh root@PUBLIC_IP`) and create a user that the scripts run as:
```
adduser krishna
usermod -aG sudo krishna
rsync --archive --chown=krishna:krishna ~/.ssh /home/krishna   # same SSH key for the new user
```
From now on log in as `ssh krishna@PUBLIC_IP` (add `-i path/to/key` if the key is not the default).

## 4. Prepare the server (once)
From the project folder on the computer:
```
scp deploy/setup-server.sh krishna@PUBLIC_IP:
ssh krishna@PUBLIC_IP "bash setup-server.sh"
```
It installs everything, turns on the firewall and prints a **deploy key**. In GitHub: repository >
Settings > Deploy keys > Add deploy key, title `vps`, paste the key, leave "Allow write access"
off. Then on the server:
```
git clone git@github.com:15shivamgit/krishna-arts.git ~/krishna-arts
```

## 5. The .env file on the server
Copy the local `.env` up and change it there (`nano ~/krishna-arts/.env`):
```
scp .env krishna@PUBLIC_IP:krishna-arts/.env
```
| Variable | Value on the server |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | the line saved in `~/.krishna-arts-db` (`cat ~/.krishna-arts-db`) |
| `SHADOW_DATABASE_URL` | empty (only for development) |
| `NEXT_PUBLIC_SITE_URL`, `NEXTAUTH_URL` | `https://your-domain` |
| `TRUSTED_PROXY_HOPS` | `1` |
| `AUTH_SECRET` | a new value: `openssl rand -base64 32` |
| `EMAIL_PROVIDER`, `EMAIL_FROM` | required in production (resend or brevo) |
| `RAZORPAY_WEBHOOK_SECRET` | required when Razorpay keys are set |
| `SEED_ADMIN_PASSWORD` | a new strong password (12+ characters) |
Then `chmod 600 ~/krishna-arts/.env`.

## 6. The data
Either start fresh (step 7 creates the tables; then `cd ~/krishna-arts && npm run db:seed` adds
the admin and the settings), or copy the database from the computer:
```
mysqldump -u root -p --single-transaction --no-tablespaces krishna_arts > krishna_arts.sql   # on the computer
scp krishna_arts.sql krishna@PUBLIC_IP:
ssh krishna@PUBLIC_IP "sudo mysql krishna_arts < krishna_arts.sql && rm krishna_arts.sql"
```
Before launch the sample data must be gone (Phase 11 go-live checklist).

## 7. Start the site, HTTPS and scheduled jobs
```
bash ~/krishna-arts/deploy/deploy.sh
bash ~/krishna-arts/deploy/setup-https.sh your-domain your-email@example.com
bash ~/krishna-arts/deploy/install-cron.sh
pm2 startup   # prints one sudo command: copy and run it, so the site starts after a reboot
pm2 save
```
Open https://your-domain. Check: home, shop, a painting, login, Admin > Dashboard.

## 8. Every later update
After a change is merged into `main` on GitHub:
```
ssh krishna@PUBLIC_IP "bash ~/krishna-arts/deploy/deploy.sh"
```

## 9. Looking after the server
| Task | Command (on the server) |
|---|---|
| Site logs | `pm2 logs krishna-arts` |
| Restart the site | `pm2 restart krishna-arts` |
| Backups | `ls -lh ~/backups` (daily at 02:30, kept 14 days) |
| Job logs | `tail ~/logs/jobs.log ~/logs/backup.log` |
| Restore test | `sudo mysql -e "CREATE DATABASE krishna_arts_restore_test"`, then `gunzip -c ~/backups/<file> \| sudo mysql krishna_arts_restore_test`, check, `sudo mysql -e "DROP DATABASE krishna_arts_restore_test"` |
| Security updates | `sudo apt update && sudo apt upgrade -y` once a month |

Backups stay on the server for now; download one now and then
(`scp krishna@PUBLIC_IP:backups/<file> .`) until an off-server copy is set up.
