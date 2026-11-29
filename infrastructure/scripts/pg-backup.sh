#!/usr/bin/env bash
# Scheduled PostgreSQL dump – runs inside the postgres-backup sidecar.
# Dumps are written to /backups/postgres/ (mapped to the postgres_dump volume).
# Duplicati then picks up that volume as /source/postgres_dump.
#
# Env vars (set in infrastructure/docker/docker-compose.backup.yml):
#   POSTGRES_HOST      – hostname of the Postgres container (default: syncpro_postgres_prod)
#   POSTGRES_PORT      – port (default: 5432)
#   POSTGRES_USER      – superuser / backup user
#   POSTGRES_PASSWORD  – password
#   POSTGRES_DB        – database name to dump
#   BACKUP_SCHEDULE    – cron expression (default: "0 2 * * *" = 02:00 UTC daily)
#   BACKUP_RETAIN_DAYS – how many days of dumps to keep (default: 14)

set -euo pipefail

POSTGRES_HOST="${POSTGRES_HOST:-syncpro_postgres_prod}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_DB="${POSTGRES_DB:-postgres}"
BACKUP_DIR="/backups/postgres"
BACKUP_RETAIN_DAYS="${BACKUP_RETAIN_DAYS:-14}"

mkdir -p "$BACKUP_DIR"

do_backup() {
  TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
  FILENAME="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.sql.gz"

  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Starting pg_dump → ${FILENAME}"

  PGPASSWORD="$POSTGRES_PASSWORD" pg_dump \
    -h "$POSTGRES_HOST" \
    -p "$POSTGRES_PORT" \
    -U "$POSTGRES_USER" \
    -d "$POSTGRES_DB" \
    --no-password \
    --format=plain \
    --verbose \
    | gzip > "$FILENAME"

  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Dump complete: ${FILENAME} ($(du -sh "$FILENAME" | cut -f1))"

  find "$BACKUP_DIR" -name "*.sql.gz" -mtime +"$BACKUP_RETAIN_DAYS" -delete
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Pruned dumps older than ${BACKUP_RETAIN_DAYS} days"
}

if [ "${1:-}" = "now" ]; then
  do_backup
  exit 0
fi

BACKUP_SCHEDULE="${BACKUP_SCHEDULE:-0 2 * * *}"
CRON_FILE="/tmp/pg-backup.cron"
echo "${BACKUP_SCHEDULE} /usr/local/bin/pg-backup.sh now" > "$CRON_FILE"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] PostgreSQL backup scheduler started"
echo "  Host:     ${POSTGRES_HOST}:${POSTGRES_PORT}"
echo "  Database: ${POSTGRES_DB}"
echo "  Schedule: ${BACKUP_SCHEDULE}"
echo "  Retain:   ${BACKUP_RETAIN_DAYS} days"

exec supercronic "$CRON_FILE"
