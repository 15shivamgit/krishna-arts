# Hosting on Oracle Cloud (Always Free)

The current home of the site until the shop earns enough for a paid VPS (DECISIONS.md 2026-10-18).
It is the same setup as Option A in specs/11-deployment.md (Node 22, PM2, Nginx, HTTPS, MySQL on
the same machine, daily backups, cron), only on a free Oracle machine, so moving to a VPS later
repeats these steps on the new server.

What it costs: nothing, as long as only "Always Free" resources are used. Oracle asks for a card
to verify you; it is not charged unless you upgrade the account yourself.

Steps 1-4 are done by the owner in the browser. Steps 5-10 run on the server (a developer, or
Claude with the server address and key, can do them).

## 1. Create the Oracle Cloud account
1. Go to https://www.oracle.com/cloud/free/ and click "Start for free".
2. Home region: choose **India West (Mumbai)** or **India South (Hyderabad)**. It cannot be changed
   later, and the free machine can only be created in the home region.
3. Finish the card verification. Keep the account on the free tier (do not click "Upgrade").

## 2. Create the machine (VM)
Menu > Compute > Instances > Create instance.
- Name: `krishna-arts`
- Image: **Canonical Ubuntu 24.04** (Change image > Ubuntu).
- Shape: Change shape > Ampere > **VM.Standard.A1.Flex**, **2 OCPU and 4 GB memory** (free up to
  2 OCPU / 12 GB in total). 4 GB on purpose: the site and MySQL then use more than 20% of the
  memory, so Oracle never sees the machine as idle (see "Known limits" below); the build uses the
  swap file that `setup-server.sh` adds. If Oracle says "Out of capacity", try again later, try
  another availability domain, or pick 1 OCPU / 4 GB.
- Networking: keep "Create new virtual cloud network" and "Assign a public IPv4 address".
- SSH keys: **Generate a key pair for me** and click **Save private key**. Keep this file safe;
  it is the only way into the server.
- Boot volume: default (up to 200 GB is free in total).
Click Create and wait until the state is "Running". Note the **Public IP address**.

## 3. Open the web ports in Oracle's network
Instance page > Primary VNIC > Subnet > Default Security List > Add Ingress Rules:
- Source CIDR `0.0.0.0/0`, IP protocol TCP, destination port **80**
- the same again for port **443**
(The server's own firewall is opened by `setup-server.sh`; both are needed.)

## 4. A free web address (until a real domain is bought)
1. Go to https://www.duckdns.org and sign in (e.g. with Google).
2. Add a subdomain, for example `krishnaarts` -> `krishnaarts.duckdns.org`.
3. Put the server's public IP in "current ip" and click "update ip".
When a real domain is bought later, point it to the same IP and repeat step 9 with that name.

## 5. Connect to the server
From the project folder on Windows (Git Bash or PowerShell), with the key from step 2:
```
ssh -i path/to/ssh-key.key ubuntu@PUBLIC_IP
```
(If Windows complains that the key is "too open", right-click the key > Properties > Security
and leave only your own user.)

## 6. Prepare the server (once)
Copy the setup script to the server and run it:
```
scp -i path/to/ssh-key.key deploy/setup-server.sh ubuntu@PUBLIC_IP:
ssh -i path/to/ssh-key.key ubuntu@PUBLIC_IP "bash setup-server.sh"
```
It prints a **deploy key**. In GitHub: repository > Settings > Deploy keys > Add deploy key,
title `oracle-server`, paste the key, leave "Allow write access" off. Then on the server:
```
git clone git@github.com:15shivamgit/krishna-arts.git ~/krishna-arts
```

## 7. The .env file on the server
Copy the local `.env` up and change it there (`nano ~/krishna-arts/.env`):
```
scp -i path/to/ssh-key.key .env ubuntu@PUBLIC_IP:krishna-arts/.env
```
Change these lines:
| Variable | Value on the server |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | the line saved in `~/.krishna-arts-db` (`cat ~/.krishna-arts-db`) |
| `SHADOW_DATABASE_URL` | empty (only for development) |
| `NEXT_PUBLIC_SITE_URL`, `NEXTAUTH_URL` | `https://krishnaarts.duckdns.org` (your address from step 4) |
| `TRUSTED_PROXY_HOPS` | `1` |
| `AUTH_SECRET` | a new value: `openssl rand -base64 32` |
| `EMAIL_PROVIDER`, `EMAIL_FROM` | required in production (resend or brevo) |
| `RAZORPAY_WEBHOOK_SECRET` | required when Razorpay keys are set |
Then `chmod 600 ~/krishna-arts/.env`.

## 8. Move the data from Aiven (once)
This copies the current database (settings, paintings, customers) into the server's MySQL. Get the
Aiven host, port and password from the Aiven console (Connection information).
```
mysqldump -h AIVEN_HOST -P AIVEN_PORT -u avnadmin -p --ssl-mode=REQUIRED \
  --single-transaction --set-gtid-purged=OFF --no-tablespaces defaultdb > ~/aiven.sql
sudo mysql krishna_arts < ~/aiven.sql
rm ~/aiven.sql
```
Starting fresh instead (no Aiven data): skip this; step 9 creates the tables and
`npm run db:seed` adds the admin and settings.

## 9. Start the site, HTTPS and scheduled jobs
```
bash ~/krishna-arts/deploy/deploy.sh
bash ~/krishna-arts/deploy/setup-https.sh krishnaarts.duckdns.org your-email@example.com
bash ~/krishna-arts/deploy/install-cron.sh
pm2 startup   # prints one sudo command: copy and run it, so the site starts after a reboot
pm2 save
```
Open https://krishnaarts.duckdns.org. Check: home, shop, a painting, login, Admin > Dashboard.

## 10. Every later update
After a change is merged into `main` on GitHub:
```
ssh -i path/to/ssh-key.key ubuntu@PUBLIC_IP "bash ~/krishna-arts/deploy/deploy.sh"
```

## Looking after the server
| Task | Command (on the server) |
|---|---|
| Site logs | `pm2 logs krishna-arts` |
| Restart the site | `pm2 restart krishna-arts` |
| Backups | `ls -lh ~/backups` (daily at 02:30, kept 14 days) |
| Job logs | `tail ~/logs/jobs.log ~/logs/backup.log` |
| Restore test | `sudo mysql -e "CREATE DATABASE krishna_arts_restore_test"`, then `gunzip -c ~/backups/<file> \| sudo mysql krishna_arts_restore_test`, check, `sudo mysql -e "DROP DATABASE krishna_arts_restore_test"` |
| Security updates | `sudo apt update && sudo apt upgrade -y` once a month |

Known limits of the free machine:
- Oracle may reclaim an Always Free machine it sees as idle: over 7 days, CPU (95th percentile),
  network and memory (A1 shapes) all below 20%. A small shop stays below 20% CPU and network, so
  the memory is what keeps it "busy": keep the machine at 4 GB, do not enlarge it to 12 GB.
  Check now and then in the Oracle console (Instance > Metrics > Memory utilization above 20%).
- Backups stay on the same machine for now; download one now and then
  (`scp -i key ubuntu@PUBLIC_IP:backups/<file> .`) until an off-server copy is set up.
