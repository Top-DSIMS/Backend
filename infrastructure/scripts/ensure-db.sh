#!/usr/bin/env bash
# Ensure Postgres and the backend database exist.
# Run from infrastructure/ directory. Requires .env with DB_NAME, DB_USER, DB_PASSWORD.
#
# Usage:
#   ./scripts/ensure-db.sh
#
# Postgres creates the database and user on first start from POSTGRES_DB/POSTGRES_USER/POSTGRES_PASSWORD.
# The backend must use the same DB_NAME, DB_USER, DB_PASSWORD and
# DB_HOST=syncpro_postgres_prod when connecting.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

if [ ! -f .env ]; then
  echo "Error: .env not found. Copy .env.example and set DB_NAME, DB_USER, DB_PASSWORD."
  exit 1
fi

# Load .env — use set -a so every assignment is exported automatically.
set -a
# shellcheck disable=SC1091
source .env
set +a

if [ -z "$DB_NAME" ] || [ -z "$DB_USER" ] || [ -z "$DB_PASSWORD" ]; then
  echo "Error: .env must define DB_NAME, DB_USER, DB_PASSWORD."
  exit 1
fi

echo "Ensuring network and Postgres (database: $DB_NAME, user: $DB_USER)..."

docker network inspect syncpro_network >/dev/null 2>&1 || docker network create syncpro_network
docker network inspect syncpro_infrastructure_network >/dev/null 2>&1 || docker network create syncpro_infrastructure_network

docker compose -f docker/docker-compose.infra.yml up -d syncpro_postgres_prod

echo "Waiting for Postgres to be ready..."
until docker exec syncpro_postgres_prod pg_isready -U "$DB_USER" -d "$DB_NAME" 2>/dev/null; do
  sleep 2
done

echo "Postgres is ready. Backend can connect with:"
echo "  DB_HOST=syncpro_postgres_prod"
echo "  DB_PORT=5432"
echo "  DB_NAME=$DB_NAME"
echo "  DB_USER=$DB_USER"
echo "  DB_PASSWORD=***"
