#!/usr/bin/env bash
# Daily database backup (cron, see deploy/install-cron.sh): one compressed dump per day in
# ~/backups, kept 14 days (docs/specs/11-deployment.md). Restore test:
#   gunzip -c ~/backups/krishna_arts-YYYY-MM-DD.sql.gz | sudo mysql krishna_arts_restore_test
set -euo pipefail

DB=krishna_arts
DIR="$HOME/backups"
KEEP_DAYS=14

mkdir -p "$DIR"
chmod 700 "$DIR"
file="$DIR/${DB}-$(date +%F).sql.gz"
# --single-transaction: a consistent copy without locking the shop.
sudo mysqldump --single-transaction --routines --no-tablespaces "$DB" | gzip > "$file.tmp"
mv "$file.tmp" "$file"
find "$DIR" -name "${DB}-*.sql.gz" -mtime +"$KEEP_DAYS" -delete
echo "[backup] $(date '+%F %T') $(du -h "$file" | cut -f1) $file"
