#!/usr/bin/env bash
# Installs the scheduled jobs from docs/specs/11-deployment.md in the user's crontab. Safe to run
# again: the Krishna Arts block is replaced, other cron lines are kept.
#   every 5 min  cancel unpaid orders older than 30 minutes
#   03:15 daily  delete old guest carts
#   02:30 daily  database backup
set -euo pipefail

APP_DIR=$(cd "$(dirname "$0")/.." && pwd)
LOG="$HOME/logs"
mkdir -p "$LOG"
PATH_LINE="PATH=/usr/local/bin:/usr/bin:/bin"

block=$(cat <<EOF
# >>> krishna-arts
*/5 * * * * cd $APP_DIR && npm run --silent job:cancel-unpaid >> $LOG/jobs.log 2>&1
15 3 * * * cd $APP_DIR && npm run --silent job:purge-carts >> $LOG/jobs.log 2>&1
30 2 * * * bash $APP_DIR/deploy/backup.sh >> $LOG/backup.log 2>&1
# <<< krishna-arts
EOF
)

current=$(crontab -l 2>/dev/null || true)
cleaned=$(printf '%s\n' "$current" | sed '/# >>> krishna-arts/,/# <<< krishna-arts/d' | grep -v "^$PATH_LINE$" || true)
printf '%s\n%s\n%s\n' "$PATH_LINE" "$cleaned" "$block" | sed '/^$/d' | crontab -
echo "Cron jobs installed:"
crontab -l
