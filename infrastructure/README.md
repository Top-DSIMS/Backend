# TOP-DS-IMS infrastructure

Core infrastructure for the TOP-DS-IMS backend: PostgreSQL, Redis, RabbitMQ, Elasticsearch, MinIO, monitoring (Prometheus, Grafana, Loki, Promtail, Alertmanager, Uptime Kuma), devtools, backups, and optional Nginx Proxy Manager.

## Quick start

### 1. Environment

```bash
cd infrastructure
cp .env.example .env
# Edit .env (DB_PASSWORD, TELEGRAM_*, etc.)
```

### 2. Docker networks

```bash
docker network create TOP-DS-IMS_network
docker network create top_ds_ims_infrastructure_network
```

### 3. Run stacks

**Local** (all ports on host; aliases match prod hostnames for monitoring):

```bash
docker compose -f docker/docker-compose.local.yml up -d
```

**Shared dev** (alternate host ports):

```bash
docker compose -f docker/docker-compose.dev.yml up -d
```

**Production core infra** (loopback-bound ports):

```bash
docker compose -f docker/docker-compose.infra.yml up -d
```

**Monitoring** (same host as app containers so Promtail can read Docker logs):

```bash
docker compose -f docker/docker-compose.monitoring.yml up -d
```

**Devtools** (pgAdmin, RedisInsight, Mailpit, Jaeger):

```bash
docker compose -f docker/docker-compose.devtools.yml up -d
```

**Backup** (scheduled `pg_dump` + Duplicati):

```bash
docker compose -f docker/docker-compose.backup.yml up -d
```

**Nginx Proxy Manager** (optional):

```bash
docker compose -f nginx_setup/docker-compose.npm.yml up -d
```

### 4. Run the NestJS app

From the **repository root** (after infra is up):

**Development** (expects `infrastructure/docker/docker-compose.dev.yml` Postgres `TOP-DS-IMS_postgres_dev`):

```bash
docker compose -f infrastructure/docker/docker-compose.app.yml up --build
```

**Production** (expects `infrastructure/docker/docker-compose.infra.yml` Postgres `TOP-DS-IMS_postgres_prod`):

```bash
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d
```

The app compose attaches to `top_ds_ims_infrastructure_network` and labels the API container `app=top-ds-ims-backend` for Loki/Promtail.

## Service URLs (defaults)

| Service           | URL                      | Port  |
| ----------------- | ------------------------ | ----- |
| Grafana           | http://localhost:3000    | 3000  |
| Uptime Kuma       | http://localhost:3001    | 3001  |
| pgAdmin           | http://localhost:5050    | 5050  |
| RabbitMQ UI       | http://localhost:15672   | 15672 |
| Elasticsearch     | http://localhost:9200    | 9200  |
| Prometheus        | http://localhost:9090    | 9090  |
| Mailpit           | http://localhost:8025    | 8025  |

## Prometheus metrics (optional)

The API does not expose `/metrics` by default. After you add `prom-client` (or similar) on port **9091**, uncomment the `TOP-DS-IMS_backend` job in [`monitoring_config/prometheus.yml`](monitoring_config/prometheus.yml) and expose that port from `TOP-DS-IMS-api`.

## Logs (Loki)

- **Promtail**: scrapes all Docker container logs on the host; use label `app=top-ds-ims-backend` (set on the app compose service).
- **Winston → Loki** (optional): in the app `.env`, set `LOKI_HOST=http://loki:3100` when the API container shares the Docker network with the monitoring stack (see [`src/logger/winston.config.ts`](../src/logger/winston.config.ts)).

## Related docs

- [MONITORING.md](./MONITORING.md)
- [SERVICES.md](./SERVICES.md)
- [VOLUME_MIGRATION.md](./VOLUME_MIGRATION.md)
- [SECURITY_GROUP_PORTS.md](./SECURITY_GROUP_PORTS.md)
