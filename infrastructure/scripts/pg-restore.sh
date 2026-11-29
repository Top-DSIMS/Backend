#!/usr/bin/env bash
# Restore a PostgreSQL dump created by pg-backup.sh.
# Run this on the server (not inside a container) or exec into the postgres-backup container.
#
# Usage:
#   ./scripts/pg-restore.sh [dump-file.sql.gz]
#
# If no file is given, the most recent dump in /backups/postgres/ is used.
# Env vars: same as pg-backup.sh (POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER,
#           POSTGRES_PASSWORD, POSTGRES_DB) – or load from infrastructure .env.
#
# WARNING: This will DROP and recreate the target database. Take a fresh backup first.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

if [ -f "$REPO_ROOT/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$REPO_ROOT/.env"
  set +a
fi

POSTGRES_HOST="${POSTGRES_HOST:-syncpro_postgres_prod}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_DB="${POSTGRES_DB:-postgres}"
BACKUP_DIR="${BACKUP_DIR:-/backups/postgres}"

if [ -n "${1:-}" ]; then
  DUMP_FILE="$1"
else
  DUMP_FILE=$(ls -t "$BACKUP_DIR"/*.sql.gz 2>/dev/null | head -1)
  if [ -z "$DUMP_FILE" ]; then
    echo "Error: no dump files found in ${BACKUP_DIR}"
    exit 1
  fi
fi

if [ ! -f "$DUMP_FILE" ]; then
  echo "Error: dump file not found: ${DUMP_FILE}"
  exit 1
fi

echo "============================================================"
echo "  Restore target : ${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}"
echo "  Dump file      : ${DUMP_FILE} ($(du -sh "$DUMP_FILE" | cut -f1))"
echo "============================================================"
echo ""
read -r -p "This will DROP and recreate '${POSTGRES_DB}'. Continue? [y/N] " CONFIRM
if [[ "${CONFIRM:-n}" != "y" && "${CONFIRM:-n}" != "Y" ]]; then
  echo "Aborted."
  exit 0
fi

export PGPASSWORD="$POSTGRES_PASSWORD"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Dropping database '${POSTGRES_DB}'..."
psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d postgres \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='${POSTGRES_DB}' AND pid <> pg_backend_pid();" \
  -c "DROP DATABASE IF EXISTS \"${POSTGRES_DB}\";" \
  -c "CREATE DATABASE \"${POSTGRES_DB}\" OWNER \"${POSTGRES_USER}\";"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restoring from ${DUMP_FILE}..."
gunzip -c "$DUMP_FILE" | psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$POSTGRES_DB"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restore complete."
