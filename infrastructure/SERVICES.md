# Infrastructure Services Guide

Complete guide to all services in the TOP-DS-IMS infrastructure.

---

## Table of Contents

1. [Core Infrastructure](#core-infrastructure)
2. [Monitoring Stack](#monitoring-stack)
3. [Development Tools](#development-tools)
4. [Backup Solution](#backup-solution)
5. [Quick Start](#quick-start)
6. [Service URLs](#service-urls)

---

## Core Infrastructure

### PostgreSQL

**Purpose**: Primary relational database  
**Image**: `postgres:16`  
**Ports**: 5432 (local/prod), 55432 (dev)  
**Volume**: `TOP-DS-IMS_postgres_data_*`

**Environment Variables**:

- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`

### Redis

**Purpose**: Caching and session storage  
**Image**: `redis:7-alpine`  
**Ports**: 6379 (local/prod), 16379 (dev)  
**Volume**: `TOP-DS-IMS_redis_data_*`

### RabbitMQ

**Purpose**: Message queue for async processing  
**Image**: `rabbitmq:3.13-management-alpine`  
**Ports**:

- AMQP: 5672 (local/prod), 15673 (dev)
- Management UI: 15672 (local/prod), 25672 (dev)  
  **Volume**: `TOP-DS-IMS_rabbitmq_data_*`

**Environment Variables**:

- `RABBITMQ_USER`
- `RABBITMQ_PASS`

**Management UI**: `http://localhost:15672`

### Elasticsearch

**Purpose**: Robust search engine  
**Image**: `docker.elastic.co/elasticsearch/elasticsearch:8.13.4`  
**Ports**: 9200 (local/prod), 9201 (dev)  
**Volume**: `TOP-DS-IMS_elasticsearch_data_*`

**Environment Variables**:

- `ELASTIC_PASSWORD`

### MinIO

**Purpose**: S3-compatible object storage  
**Image**: `quay.io/minio/minio:latest`  
**Ports**:

- API: 9000 (local), 19000 (dev)
- Console: 9001 (local), 19001 (dev)  
  **Volume**: `TOP-DS-IMS_minio_data_*`

**Environment Variables**:

- `MINIO_ROOT_USER`
- `MINIO_ROOT_PASSWORD`

**Console UI**: `http://localhost:9001` or `http://localhost:19001` (dev)

### Nginx Proxy Manager

**Purpose**: Reverse proxy and SSL certificate management  
**Image**: `jc21/nginx-proxy-manager:latest`  
**Ports**: 80, 443, 81 (admin)  
**Volume**: `npm_data`, `npm_letsencrypt`

**Admin UI**: `http://localhost:81`  
**Default Login**: `admin@example.com` / `changeme`

---

## Monitoring Stack

### Uptime Kuma

**Purpose**: Uptime monitoring and status pages  
**Image**: `louislam/uptime-kuma:1`  
**Port**: 3001  
**Volume**: `uptime_kuma_data`

**Web UI**: `http://localhost:3001`

**Features**:

- Monitor HTTP(S), TCP, Ping, DNS
- Push notifications (Telegram, Slack, Email, etc.)
- Status pages
- Multi-language support

### Prometheus

**Purpose**: Metrics collection and storage  
**Image**: `prom/prometheus:latest`  
**Port**: 9090  
**Volume**: `prometheus_data`  
**Config**: `monitoring_config/prometheus.yml`

**Web UI**: `http://localhost:9090`

**Monitored Services**:

- Node Exporter (system metrics)
- cAdvisor (container metrics)
- Redis Exporter
- PostgreSQL Exporter
- RabbitMQ
- Elasticsearch

### Grafana

**Purpose**: Metrics visualization and dashboards  
**Image**: `grafana/grafana:latest`  
**Port**: 3000  
**Volume**: `grafana_data`

**Environment Variables**:

- `GRAFANA_ADMIN_USER`
- `GRAFANA_ADMIN_PASSWORD`

**Web UI**: `http://localhost:3000`

**Pre-configured Data Sources**:

- Prometheus (default)
- Loki (logs)
- Redis

**Recommended Dashboards** (import from Grafana.com):

- Node Exporter Full (ID: 1860)
- Docker and System Monitoring (ID: 893)
- PostgreSQL Database (ID: 9628)
- Redis Dashboard (ID: 11835)
- RabbitMQ Overview (ID: 10991)

### Loki

**Purpose**: Log aggregation  
**Image**: `grafana/loki:latest`  
**Port**: 3100  
**Volume**: `loki_data`  
**Config**: `monitoring_config/loki-config.yml`

**Retention**: 31 days

### Promtail

**Purpose**: Log shipper for Loki  
**Image**: `grafana/promtail:latest`  
**Config**: `monitoring_config/promtail-config.yml`

Ships logs from:

- Docker containers
- System logs

### Node Exporter

**Purpose**: System-level metrics (CPU, RAM, disk, network)  
**Image**: `prom/node-exporter:latest`  
**Port**: 9100

### cAdvisor

**Purpose**: Container metrics  
**Image**: `gcr.io/cadvisor/cadvisor:latest`  
**Port**: 8080

**Web UI**: `http://localhost:8080`

### Redis Exporter

**Purpose**: Redis metrics for Prometheus  
**Image**: `oliver006/redis_exporter:latest`  
**Port**: 9121

### PostgreSQL Exporter

**Purpose**: PostgreSQL metrics for Prometheus  
**Image**: `prometheuscommunity/postgres-exporter:latest`  
**Port**: 9187

### Elasticsearch Exporter

**Purpose**: Elasticsearch metrics for Prometheus  
**Image**: `prometheuscommunity/elasticsearch-exporter:latest`  
**Port**: 9114

---

## Development Tools

### Mailpit

**Purpose**: Email testing - catches all outgoing emails  
**Image**: `axllent/mailpit:latest`  
**Ports**:

- Web UI: 8025
- SMTP: 1025  
  **Volume**: `mailpit_data`

**Web UI**: `http://localhost:8025`

**SMTP Configuration** (in your app):

```
Host: localhost (or mailpit)
Port: 1025
No authentication required
```

**Features**:

- View all sent emails
- HTML/Plain text preview
- Search emails
- REST API access
- No emails actually sent

### pgAdmin

**Purpose**: PostgreSQL database management GUI  
**Image**: `dpage/pgadmin4:latest`  
**Port**: 5050  
**Volume**: `pgadmin_data`

**Environment Variables**:

- `PGADMIN_EMAIL`
- `PGADMIN_PASSWORD`

**Web UI**: `http://localhost:5050`

**Connect to PostgreSQL**:

1. Add New Server
2. Name: `TOP-DS-IMS Production`
3. Host: `TOP-DS-IMS_postgres_prod`
4. Port: `5432`
5. Username/Password: From your `.env`

### RedisInsight

**Purpose**: Redis GUI and CLI  
**Image**: `redis/redisinsight:latest`  
**Port**: 5540  
**Volume**: `redisinsight_data`

**Web UI**: `http://localhost:5540`

**Connect to Redis**:

1. Add Database
2. Host: `TOP-DS-IMS_redis_prod`
3. Port: `6379`
4. Name: `TOP-DS-IMS Production`

**Features**:

- Key browser
- CLI access
- Profiler
- Memory analysis
- Pub/Sub monitoring

---

## Backup Solution

### Duplicati

**Purpose**: Automated backup of Docker volumes  
**Image**: `lscr.io/linuxserver/duplicati:latest`  
**Port**: 8200  
**Volumes**:

- Config: `duplicati_config`
- Backups: `duplicati_backups`
- Source mounts: All production volumes (read-only)

**Environment Variables**:

- `TZ` - Timezone for backup schedules

**Web UI**: `http://localhost:8200`

**Backed Up Volumes**:

- PostgreSQL data
- Redis data
- RabbitMQ data
- Elasticsearch data
- Uptime Kuma data
- Grafana data
- Prometheus data
- Loki data

**Backup Destinations Supported**:

- Local folders
- S3 / MinIO
- Google Drive
- Dropbox
- OneDrive
- FTP/SFTP
- And many more

**Recommended Setup**:

1. Create backup job for `/source/postgres_data`
2. Schedule: Daily at 2 AM
3. Retention: Keep 30 daily, 12 weekly, 12 monthly
4. Encryption: AES-256 with strong passphrase
5. Destination: S3/MinIO or external storage

---

## Quick Start

### 1. Setup Environment

```bash
# Copy example env file
cp .env.example .env

# Edit with your values
nano .env
```

### 2. Create Network

```bash
docker network create top_ds_ims_infrastructure_network
docker network create TOP-DS-IMS_network  # for prod/local
```

### 3. Start Core Infrastructure

**Production:**

```bash
docker compose -f docker/docker-compose.infra.yml up -d
```

**Local:**

```bash
docker compose -f docker/docker-compose.local.yml up -d
```

**Development:**

```bash
docker compose -f docker/docker-compose.dev.yml up -d
```

### 4. Start Monitoring Stack

```bash
docker compose -f docker/docker-compose.monitoring.yml up -d
```

### 5. Start Development Tools

```bash
docker compose -f docker/docker-compose.devtools.yml up -d
```

### 6. Start Backup Solution

```bash
docker compose -f docker/docker-compose.backup.yml up -d
```

### 7. Start Nginx Proxy Manager

```bash
docker compose -f nginx_setup/docker-compose.npm.yml up -d
```

### 8. Start Everything at Once

```bash
# Production with monitoring
docker compose \
  -f docker/docker-compose.infra.yml \
  -f docker/docker-compose.monitoring.yml \
  -f docker/docker-compose.devtools.yml \
  -f docker/docker-compose.backup.yml \
  up -d
```

### 9. Stop Everything

```bash
docker compose \
  -f docker/docker-compose.infra.yml \
  -f docker/docker-compose.monitoring.yml \
  -f docker/docker-compose.devtools.yml \
  -f docker/docker-compose.backup.yml \
  down
```

---

## Service URLs

### Production/Local

| Service             | URL                    | Credentials                  |
| ------------------- | ---------------------- | ---------------------------- |
| **Core Services**   |
| RabbitMQ Management | http://localhost:15672 | From `.env`                  |
| MinIO Console       | http://localhost:9001  | From `.env`                  |
| Nginx Proxy Manager | http://localhost:81    | admin@example.com / changeme |
| **Monitoring**      |
| Uptime Kuma         | http://localhost:3001  | Create on first visit        |
| Grafana             | http://localhost:3000  | From `.env`                  |
| Prometheus          | http://localhost:9090  | No auth                      |
| cAdvisor            | http://localhost:8080  | No auth                      |
| **Dev Tools**       |
| Mailpit             | http://localhost:8025  | No auth                      |
| pgAdmin             | http://localhost:5050  | From `.env`                  |
| RedisInsight        | http://localhost:5540  | No auth                      |
| **Backup**          |
| Duplicati           | http://localhost:8200  | Set on first visit           |

### Development Environment

| Service             | URL                    |
| ------------------- | ---------------------- |
| PostgreSQL          | localhost:55432        |
| Redis               | localhost:16379        |
| RabbitMQ AMQP       | localhost:15673        |
| RabbitMQ Management | http://localhost:25672 |
| MinIO API           | localhost:19000        |
| MinIO Console       | http://localhost:19001 |
| Elasticsearch       | localhost:9201         |

---

## Maintenance

### View Logs

```bash
# All services
docker compose -f docker/docker-compose.infra.yml logs -f

# Specific service
docker compose -f docker/docker-compose.infra.yml logs -f TOP-DS-IMS_postgres_prod

# Monitoring stack
docker compose -f docker/docker-compose.monitoring.yml logs -f grafana
```

### Restart Service

```bash
docker compose -f docker/docker-compose.infra.yml restart TOP-DS-IMS_postgres_prod
```

### Update Images

```bash
# Pull latest images
docker compose -f docker/docker-compose.infra.yml pull

# Recreate containers with new images
docker compose -f docker/docker-compose.infra.yml up -d
```

### Backup Before Updates

Always backup volumes before major updates:

```bash
docker run --rm \
  -v TOP-DS-IMS_postgres_data_prod:/source:ro \
  -v $(pwd)/backups:/backup \
  alpine tar czf /backup/postgres-$(date +%Y%m%d).tar.gz -C /source .
```

### Check Resource Usage

```bash
# Container stats
docker stats

# Disk usage
docker system df

# Volume sizes
docker system df -v
```

---

## Troubleshooting

### Service Won't Start

```bash
# Check logs
docker logs <container_name>

# Check health
docker inspect <container_name> | grep -A 10 Health
```

### Network Issues

```bash
# Verify network exists
docker network ls | grep TOP-DS-IMS

# Recreate network
docker network rm top_ds_ims_infrastructure_network
docker network create top_ds_ims_infrastructure_network
```

### Volume Issues

```bash
# List volumes
docker volume ls

# Inspect volume
docker volume inspect <volume_name>

# Check volume contents
docker run --rm -v <volume_name>:/data alpine ls -la /data
```

### Reset Service

```bash
# Stop and remove container + volume
docker compose -f docker/docker-compose.infra.yml down -v TOP-DS-IMS_postgres_prod

# Restart fresh
docker compose -f docker/docker-compose.infra.yml up -d TOP-DS-IMS_postgres_prod
```

---

## Security Best Practices

1. **Change Default Passwords**: Update all passwords in `.env`
2. **Use Strong Passwords**: Minimum 16 characters, mixed case, numbers, symbols
3. **Restrict Network Access**: Use firewall rules for production
4. **Enable SSL**: Use Nginx Proxy Manager for SSL certificates
5. **Regular Updates**: Keep images updated with `docker compose pull`
6. **Monitor Logs**: Check Loki/Grafana for suspicious activity
7. **Backup Regularly**: Schedule automated backups with Duplicati
8. **Limit Exposed Ports**: Only expose what's necessary in production

---

## Performance Tuning

### PostgreSQL

- Increase `shared_buffers` for more RAM
- Tune `work_mem` for complex queries
- Enable connection pooling (PgBouncer)

### Redis

- Set `maxmemory` policy
- Use Redis persistence (RDB/AOF) appropriately
- Monitor memory usage in RedisInsight

### RabbitMQ

- Adjust queue TTL
- Monitor queue depth
- Use lazy queues for large backlogs

### Prometheus

- Adjust retention period if disk space is limited
- Reduce scrape intervals for less critical metrics

---

## Support

For issues and questions:

- Check service logs first
- Review this documentation
- Check service-specific documentation
- Use Grafana dashboards to identify issues

---

## Related Documentation

- [Volume Migration Guide](./VOLUME_MIGRATION.md)
- [PostgreSQL Setup Guide](./README.md)
- [Main README](./README.md)
