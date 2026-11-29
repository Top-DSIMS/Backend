#!/usr/bin/env bash
# Provision Uptime Kuma monitors + Telegram notification via its REST API.
# Run AFTER Uptime Kuma is up and the admin account has been created.
#
# Usage:
#   UPTIME_KUMA_URL=http://localhost:3001 \
#   UPTIME_KUMA_USERNAME=admin \
#   UPTIME_KUMA_PASSWORD=yourpassword \
#   TELEGRAM_BOT_TOKEN=<token> \
#   TELEGRAM_CHAT_ID=<chat_id> \
#   ./scripts/provision-uptime-kuma.sh
#
# Idempotent: skips monitors and notification channels that already exist.

set -euo pipefail

KUMA_URL="${UPTIME_KUMA_URL:-http://localhost:3001}"
KUMA_USER="${UPTIME_KUMA_USERNAME:-admin}"
KUMA_PASS="${UPTIME_KUMA_PASSWORD:?UPTIME_KUMA_PASSWORD is required}"
TELEGRAM_BOT_TOKEN="${TELEGRAM_BOT_TOKEN:-}"
TELEGRAM_CHAT_ID="${TELEGRAM_CHAT_ID:-}"

log() { echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] $*"; }

login() {
  local response
  response=$(curl -sf -X POST "${KUMA_URL}/api/login" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"${KUMA_USER}\",\"password\":\"${KUMA_PASS}\"}" 2>&1) || {
    log "ERROR: Could not reach Uptime Kuma at ${KUMA_URL}. Is it running?"
    exit 1
  }
  TOKEN=$(echo "$response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
  if [ -z "$TOKEN" ]; then
    log "ERROR: Login failed. Check UPTIME_KUMA_USERNAME / UPTIME_KUMA_PASSWORD."
    exit 1
  fi
  log "Logged in successfully."
}

add_telegram_notification() {
  if [ -z "$TELEGRAM_BOT_TOKEN" ] || [ -z "$TELEGRAM_CHAT_ID" ]; then
    log "  SKIP Telegram notification: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not set."
    return
  fi

  local existing_notifs
  existing_notifs=$(curl -sf "${KUMA_URL}/api/notification" \
    -H "Authorization: Bearer ${TOKEN}" 2>/dev/null || echo "")

  if echo "$existing_notifs" | grep -q '"Telegram"'; then
    log "  SKIP (exists): Telegram notification channel"
    NOTIFICATION_ID=$(echo "$existing_notifs" \
      | grep -o '"id":[0-9]*,"name":"Telegram"' | grep -o '"id":[0-9]*' | cut -d: -f2 | head -1)
    return
  fi

  local body
  body=$(printf '{
    "name": "Telegram",
    "type": "telegram",
    "isDefault": true,
    "applyExisting": true,
    "telegramBotToken": "%s",
    "telegramChatID": "%s"
  }' "$TELEGRAM_BOT_TOKEN" "$TELEGRAM_CHAT_ID")

  local result
  result=$(curl -sf -X POST "${KUMA_URL}/api/notification" \
    -H "Authorization: Bearer ${TOKEN}" \
    -H "Content-Type: application/json" \
    -d "$body" 2>&1) || true

  if echo "$result" | grep -q '"id"'; then
    NOTIFICATION_ID=$(echo "$result" | grep -o '"id":[0-9]*' | cut -d: -f2 | head -1)
    log "  ADDED Telegram notification channel (id: ${NOTIFICATION_ID})"
  else
    log "  WARN: Could not add Telegram notification: ${result}"
    NOTIFICATION_ID=""
  fi
}

existing_names() {
  curl -sf "${KUMA_URL}/api/monitors" \
    -H "Authorization: Bearer ${TOKEN}" \
    | grep -o '"name":"[^"]*"' | cut -d'"' -f4
}

add_monitor() {
  local name="$1"
  local type="$2"
  local url_or_host="$3"
  local port="${4:-}"
  local interval="${5:-60}"

  if echo "$EXISTING" | grep -qxF "$name"; then
    log "  SKIP (exists): ${name}"
    return
  fi

  local notif_list="[]"
  if [ -n "${NOTIFICATION_ID:-}" ]; then
    notif_list="[${NOTIFICATION_ID}]"
  fi

  local body
  if [ "$type" = "tcp" ]; then
    body=$(printf '{"type":"tcp","name":"%s","hostname":"%s","port":%s,"interval":%s,"retryInterval":60,"maxretries":3,"active":true,"notificationIDList":%s}' \
      "$name" "$url_or_host" "$port" "$interval" "$notif_list")
  elif [ "$type" = "ping" ]; then
    body=$(printf '{"type":"ping","name":"%s","hostname":"%s","interval":%s,"retryInterval":60,"maxretries":3,"active":true,"notificationIDList":%s}' \
      "$name" "$url_or_host" "$interval" "$notif_list")
  else
    body=$(printf '{"type":"http","name":"%s","url":"%s","interval":%s,"retryInterval":60,"maxretries":3,"active":true,"notificationIDList":%s}' \
      "$name" "$url_or_host" "$interval" "$notif_list")
  fi

  local result
  result=$(curl -sf -X POST "${KUMA_URL}/api/monitors" \
    -H "Authorization: Bearer ${TOKEN}" \
    -H "Content-Type: application/json" \
    -d "$body" 2>&1) || true

  if echo "$result" | grep -q '"id"'; then
    log "  ADDED: ${name}"
  else
    log "  WARN: Could not add ${name}: ${result}"
  fi
}

log "Connecting to Uptime Kuma at ${KUMA_URL}..."
login

NOTIFICATION_ID=""
log "Provisioning Telegram notification channel..."
add_telegram_notification

EXISTING=$(existing_names)
log "Provisioning monitors..."

# SyncPro backend API (container name from infrastructure/docker/docker-compose.prod.yml)
add_monitor "Backend API"              http  "http://syncpro-api:4000/api/v1/health"

# Core infrastructure (Docker DNS on syncpro_infrastructure_network)
add_monitor "PostgreSQL"               tcp   "syncpro_postgres_prod"      5432
add_monitor "Redis"                    tcp   "syncpro_redis_prod"           6379
add_monitor "RabbitMQ (AMQP)"          tcp   "syncpro_rabbitmq_prod"        5672
add_monitor "RabbitMQ Management UI"   http  "http://syncpro_rabbitmq_prod:15672"
add_monitor "Elasticsearch"            http  "http://syncpro_elasticsearch_prod:9200/_cluster/health"

# Monitoring stack (Compose service names on the same network)
add_monitor "Grafana"                  http  "http://grafana:3000"
add_monitor "Prometheus"               http  "http://prometheus:9090/-/healthy"
add_monitor "Loki"                     http  "http://loki:3100/ready"
add_monitor "Alertmanager"             http  "http://alertmanager:9093/-/healthy"
add_monitor "Uptime Kuma (self)"       http  "http://localhost:3001"

add_monitor "Node Exporter"            http  "http://node_exporter:9100/metrics"
add_monitor "Redis Exporter"           http  "http://redis_exporter:9121/metrics"
add_monitor "Postgres Exporter"        http  "http://postgres_exporter:9187/metrics"
add_monitor "Elasticsearch Exporter"   http  "http://elasticsearch_exporter:9114/metrics"

add_monitor "Duplicati"                http  "http://duplicati:8200"

log "Done. All monitors provisioned."
