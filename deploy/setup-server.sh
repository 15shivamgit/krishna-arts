#!/usr/bin/env bash
# One-time setup of an Ubuntu 24.04 server for Krishna Arts (docs/guides/05-oracle-cloud.md,
# docs/specs/11-deployment.md). Safe to run again: every step checks what is already there.
#
# Usage, as the default "ubuntu" user (not root):
#   bash setup-server.sh
#
# Installs Node 22, PM2, Nginx, Certbot and MySQL; opens ports 80/443 in the server firewall;
# creates the database and its own user; creates a read-only GitHub deploy key.
set -euo pipefail

APP_DB=krishna_arts
APP_DB_USER=krishna_arts
SECRETS_FILE="$HOME/.krishna-arts-db"
DEPLOY_KEY="$HOME/.ssh/krishna_arts_deploy"

step() { printf '\n==> %s\n' "$1"; }

if [ "$(id -u)" -eq 0 ]; then
  echo "Run this as the normal user (ubuntu), not as root. It uses sudo where needed." >&2
  exit 1
fi

step "Time zone: Asia/Kolkata (cron times and logs in Indian time)"
sudo timedatectl set-timezone Asia/Kolkata

step "Swap file (only on small machines, so the build does not run out of memory)"
total_mb=$(free -m | awk '/^Mem:/ {print $2}')
if [ "$total_mb" -lt 6000 ] && ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 4G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
else
  echo "RAM ${total_mb} MB; no swap needed (or already present)."
fi

step "System packages"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl git nginx mysql-server certbot python3-certbot-nginx \
  iptables-persistent netfilter-persistent

step "Node.js 22 and PM2"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
node -v
command -v pm2 >/dev/null || sudo npm install -g pm2
pm2 -v

step "Firewall: allow web traffic (Oracle's Ubuntu image blocks everything except SSH)"
for port in 80 443; do
  if ! sudo iptables -C INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null; then
    # Insert before Oracle's final REJECT rule.
    sudo iptables -I INPUT 5 -p tcp --dport "$port" -m state --state NEW -j ACCEPT
  fi
done
sudo netfilter-persistent save

step "MySQL: database ${APP_DB} and user ${APP_DB_USER} (rights on this database only)"
sudo mysql -e "CREATE DATABASE IF NOT EXISTS ${APP_DB} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
if [ -f "$SECRETS_FILE" ]; then
  echo "User already set up earlier; its connection line is in $SECRETS_FILE"
else
  db_password=$(openssl rand -hex 24)
  sudo mysql -e "CREATE USER IF NOT EXISTS '${APP_DB_USER}'@'localhost' IDENTIFIED BY '${db_password}';"
  # Enough to run the app and apply migrations; no rights on other databases or on users.
  sudo mysql -e "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES, CREATE TEMPORARY TABLES, LOCK TABLES ON ${APP_DB}.* TO '${APP_DB_USER}'@'localhost'; FLUSH PRIVILEGES;"
  umask 077
  echo "DATABASE_URL=\"mysql://${APP_DB_USER}:${db_password}@localhost:3306/${APP_DB}\"" > "$SECRETS_FILE"
  echo "Saved the database connection line in $SECRETS_FILE (only you can read it)."
fi

step "GitHub deploy key (read-only access to the private repository)"
if [ ! -f "$DEPLOY_KEY" ]; then
  mkdir -p "$HOME/.ssh" && chmod 700 "$HOME/.ssh"
  ssh-keygen -t ed25519 -N "" -C "krishna-arts-server" -f "$DEPLOY_KEY" >/dev/null
fi
if ! grep -q "krishna_arts_deploy" "$HOME/.ssh/config" 2>/dev/null; then
  printf 'Host github.com\n  IdentityFile %s\n  IdentitiesOnly yes\n' "$DEPLOY_KEY" >> "$HOME/.ssh/config"
  chmod 600 "$HOME/.ssh/config"
fi
ssh-keyscan -t ed25519 github.com >> "$HOME/.ssh/known_hosts" 2>/dev/null
sort -u -o "$HOME/.ssh/known_hosts" "$HOME/.ssh/known_hosts"

step "Done"
cat <<EOF

Next steps (docs/guides/05-oracle-cloud.md):
1. Add this key in GitHub: repository > Settings > Deploy keys > Add deploy key
   (title "oracle-server", leave "Allow write access" OFF):

$(cat "${DEPLOY_KEY}.pub")

2. Then: git clone git@github.com:15shivamgit/krishna-arts.git ~/krishna-arts
EOF
