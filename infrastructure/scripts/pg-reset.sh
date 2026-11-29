#!/usr/bin/env bash
# Reset the PostgreSQL database to a clean state (empty tables, schema intact).
#
# Usage:
#   ./scripts/pg-reset.sh [--no-backup] [--yes]
#
#   --no-backup   Skip the safety backup
#   --yes         Skip the confirmation prompt (for CI/automation)
#
# Env vars loaded from infrastructure/.env:
#   DB_NAME, DB_USER, DB_PASSWORD
#   DB_HOST (default: syncpro_postgres_prod)
#   DB_PORT (default: 5432)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

if [ -f "$REPO_ROOT/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$REPO_ROOT/.env"
  set +a
fi

POSTGRES_HOST="${DB_HOST:-syncpro_postgres_prod}"
POSTGRES_PORT="${DB_PORT:-5432}"
POSTGRES_USER="${DB_USER:?DB_USER must be set in .env}"
POSTGRES_PASSWORD="${DB_PASSWORD:?DB_PASSWORD must be set in .env}"
POSTGRES_DB="${DB_NAME:?DB_NAME must be set in .env}"
BACKEND_CONTAINER="${BACKEND_CONTAINER:-syncpro-api}"

SKIP_BACKUP=false
SKIP_CONFIRM=false
for arg in "$@"; do
  case "$arg" in
    --no-backup) SKIP_BACKUP=true ;;
    --yes)       SKIP_CONFIRM=true ;;
  esac
done

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              DATABASE RESET WARNING                          ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  Target  : ${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}"
echo "║  Action  : DROP database → CREATE empty → migrate schema"
echo "║  Result  : All data will be permanently deleted"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

if [ "$SKIP_CONFIRM" = false ]; then
  read -r -p "Type the database name to confirm reset [${POSTGRES_DB}]: " CONFIRM_NAME
  if [ "$CONFIRM_NAME" != "$POSTGRES_DB" ]; then
    echo "Aborted: name did not match."
    exit 0
  fi
fi

export PGPASSWORD="$POSTGRES_PASSWORD"

if [ "$SKIP_BACKUP" = false ]; then
  TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
  BACKUP_FILE="/backups/postgres/${POSTGRES_DB}_pre_reset_${TIMESTAMP}.sql.gz"

  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Taking safety backup → ${BACKUP_FILE} (inside postgres-backup container)"
  docker exec \
    -e PGPASSWORD="$POSTGRES_PASSWORD" \
    syncpro_postgres_backup \
    sh -c "pg_dump -h ${POSTGRES_HOST} -p ${POSTGRES_PORT} -U ${POSTGRES_USER} -d ${POSTGRES_DB} --no-password --format=plain | gzip > ${BACKUP_FILE}"
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Safety backup complete."
  echo ""
fi

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Stopping backend container (${BACKEND_CONTAINER})..."
docker stop "$BACKEND_CONTAINER" 2>/dev/null && echo "  Stopped." || echo "  Not running, continuing."

PG_EXEC="docker exec -e PGPASSWORD=${POSTGRES_PASSWORD} syncpro_postgres_backup \
  psql -h ${POSTGRES_HOST} -p ${POSTGRES_PORT} -U ${POSTGRES_USER} -d postgres --quiet"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Terminating active connections to '${POSTGRES_DB}'..."
$PG_EXEC -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='${POSTGRES_DB}' AND pid <> pg_backend_pid();"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Dropping database '${POSTGRES_DB}'..."
$PG_EXEC -c "DROP DATABASE IF EXISTS \"${POSTGRES_DB}\";"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Creating fresh database '${POSTGRES_DB}'..."
$PG_EXEC -c "CREATE DATABASE \"${POSTGRES_DB}\" OWNER \"${POSTGRES_USER}\";"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Database recreated."

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Starting backend container (${BACKEND_CONTAINER})..."
docker start "$BACKEND_CONTAINER"

echo ""
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Reset complete."
echo "  Watch progress: docker logs -f ${BACKEND_CONTAINER}"
echo ""
