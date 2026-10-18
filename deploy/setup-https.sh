#!/usr/bin/env bash
# Puts Nginx in front of the app for DOMAIN and gets a free Let's Encrypt certificate (renewed
# automatically by Certbot). The domain must already point to this server's public IP.
#
# Usage: bash deploy/setup-https.sh krishnaarts.duckdns.org you@example.com
set -euo pipefail

DOMAIN=${1:?"Usage: bash deploy/setup-https.sh <domain> <email for certificate notices>"}
EMAIL=${2:?"Usage: bash deploy/setup-https.sh <domain> <email for certificate notices>"}
HERE=$(cd "$(dirname "$0")" && pwd)
SITE=/etc/nginx/sites-available/krishna-arts

sed "s/DOMAIN/${DOMAIN}/g" "$HERE/nginx.conf.template" | sudo tee "$SITE" >/dev/null
sudo ln -sf "$SITE" /etc/nginx/sites-enabled/krishna-arts
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

# --redirect sends http:// visitors to https://.
sudo certbot --nginx -d "$DOMAIN" -m "$EMAIL" --agree-tos --no-eff-email --redirect --non-interactive
echo "HTTPS ready: https://${DOMAIN}"
