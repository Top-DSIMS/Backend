# TOP-DS-IMS monitoring guide

Logs from containers on the same Docker host are collected by **Promtail**, stored in **Loki**, and viewed in **Grafana**. Metrics go to **Prometheus**; alerts route through **Alertmanager** to **Telegram** (when configured).

## Checklist

| Application   | Container name | App label (`docker compose`) | Infra network |
| ------------- | -------------- | ---------------------------- | ------------- |
| TOP-DS-IMS API   | `TOP-DS-IMS-app` or `TOP-DS-IMS-api` | `app=top-ds-ims-backend`        | Yes           |

Add `labels: [app=top-ds-ims-backend]` on the API service (already set in [`docker/docker-compose.app.yml`](docker/docker-compose.app.yml) and [`docker/docker-compose.prod.yml`](docker/docker-compose.prod.yml)).

**Critical:** Promtail must run on the **same machine** as application containers (it reads `/var/lib/docker/containers`).

## Architecture

```text
App containers (Docker)
        │
        ▼
   Promtail (docker.sock + container logs)
        │
        ▼
      Loki ──────► Grafana (Explore / dashboards)
```

Prometheus scrapes exporters + monitoring components; Alertmanager sends Telegram notifications using secrets rendered at container start.

## Setup

1. Create networks (see [README.md](./README.md)).
2. Start core infra, then monitoring:

```bash
cd infrastructure
docker compose -f docker/docker-compose.infra.yml up -d
docker compose -f docker/docker-compose.monitoring.yml up -d
```

3. Start the app from repo root with the app-only compose files.

## LogQL examples

```logql
{app="TOP-DS-IMS-backend"}
```

```logql
{app="TOP-DS-IMS-backend"} |= "error"
```

## Uptime Kuma

1. Open `http://<host>:3001`, create admin user.
2. Add Telegram: Settings → Notifications (use `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` from `.env`).
3. Optional: seed monitors from the host (after login):

```bash
UPTIME_KUMA_PASSWORD=youradminpassword ./scripts/provision-uptime-kuma.sh
```

Or exec into the container and run `/scripts/provision-uptime-kuma.sh` with env vars set.

Internal monitors should use **Docker DNS names** on `top_ds_ims_infrastructure_network` (e.g. `TOP-DS-IMS_postgres_prod`, `grafana`, `prometheus`).

## Multi-host

If apps run on another server, run Promtail there too and point `clients.url` in `monitoring_config/promtail-config.yml` to your central Loki URL.

## Troubleshooting

| Issue              | What to check |
| ------------------ | ------------- |
| No logs in Grafana | Same host as Promtail; time range; `{container="TOP-DS-IMS-app"}`; Promtail logs |
| Grafana restarts   | `docker logs TOP-DS-IMS_grafana`; provisioning YAML; `GF_TELEGRAM_*` if using Telegram in UI |
| Alerts not firing  | Prometheus targets; Alertmanager `/api/v2/status`; Telegram token/chat ID |
