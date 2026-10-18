#!/usr/bin/env bash
# Release steps from docs/specs/11-deployment.md: pull, install, migrate, build, (re)start.
# Run on the server from anywhere: bash ~/krishna-arts/deploy/deploy.sh [branch]
# The site keeps running the old build until the new one is ready.
set -euo pipefail

BRANCH=${1:-main}
APP_DIR=$(cd "$(dirname "$0")/.." && pwd)
cd "$APP_DIR"

if [ ! -f .env ]; then
  echo "No .env in $APP_DIR. Create it first (docs/guides/05-oracle-cloud.md, step 7)." >&2
  exit 1
fi

echo "==> Code: $BRANCH"
git fetch --prune origin
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"
git log -1 --format='    %h %s'

echo "==> Packages"
npm ci --no-audit --no-fund

echo "==> Database migrations (only new ones are applied; data is kept)"
npm run db:deploy

echo "==> Build"
npm run build

echo "==> Start or reload"
if pm2 describe krishna-arts >/dev/null 2>&1; then
  pm2 reload ecosystem.config.cjs --update-env
else
  pm2 start ecosystem.config.cjs
fi
pm2 save >/dev/null

sleep 3
code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/api/health || true)
echo "==> Health check: HTTP $code"
[ "$code" = "200" ] || { echo "The app did not answer; see: pm2 logs krishna-arts" >&2; exit 1; }
