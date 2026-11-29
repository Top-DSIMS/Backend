# Security Group / Firewall Port Reference

Use this when configuring AWS Security Group, UFW, or other firewalls.

---

## Recommended (Production)

**Best practice:** Expose only NPM + SSH. Proxy all UIs through Nginx Proxy Manager with SSL.

| Port    | Protocol | Service   | Source            | Notes                                     |
| ------- | -------- | --------- | ----------------- | ----------------------------------------- |
| **22**  | TCP      | SSH       | Your IP / bastion | Server access                             |
| **80**  | TCP      | HTTP      | 0.0.0.0/0         | Redirect to HTTPS or NPM                  |
| **443** | TCP      | HTTPS     | 0.0.0.0/0         | NPM – proxy to Grafana, Uptime Kuma, etc. |
| **81**  | TCP      | NPM Admin | Your IP only      | Nginx Proxy Manager UI                    |

Then configure NPM proxy hosts (e.g. `grafana.yourdomain.com` → `grafana:3000`).

---

## Full Port List (All Stacks)

Use only if you need **direct** access to each service (e.g. dev/staging). Restrict source IPs where possible.

### Core (infrastructure/docker/docker-compose.infra.yml)

| Port  | Service                | Risk   | Recommend                             |
| ----- | ---------------------- | ------ | ------------------------------------- |
| 5432  | PostgreSQL             | High   | Block from internet; VPN/bastion only |
| 6379  | Redis                  | High   | Block from internet                   |
| 5672  | RabbitMQ AMQP          | High   | Block from internet                   |
| 15672 | RabbitMQ Management UI | Medium | Block or Your IP only                 |
| 9200  | Elasticsearch          | Medium | Block or Your IP only                 |

### Nginx Proxy Manager

| Port | Service   | Risk   | Recommend               |
| ---- | --------- | ------ | ----------------------- |
| 80   | HTTP      | Low    | Allow (redirect to 443) |
| 443  | HTTPS     | Low    | Allow                   |
| 81   | NPM Admin | Medium | Your IP only            |

### Monitoring

| Port | Service                | Risk   | Recommend             |
| ---- | ---------------------- | ------ | --------------------- |
| 3000 | Grafana                | Medium | Proxy via NPM         |
| 3001 | Uptime Kuma            | Low    | Proxy via NPM         |
| 9090 | Prometheus             | Medium | Your IP only or proxy |
| 3100 | Loki                   | Low    | Internal / Your IP    |
| 8082 | cAdvisor               | Low    | Your IP only          |
| 9100 | Node Exporter          | Low    | Internal only         |
| 9121 | Redis Exporter         | Low    | Internal only         |
| 9187 | PostgreSQL Exporter    | Low    | Internal only         |
| 9114 | Elasticsearch Exporter | Low    | Internal only         |

### Dev Tools

| Port | Service        | Risk | Recommend                           |
| ---- | -------------- | ---- | ----------------------------------- |
| 5050 | pgAdmin        | High | Your IP only or block in prod       |
| 5540 | RedisInsight   | High | Your IP only or block in prod       |
| 8025 | Mailpit Web UI | Low  | Your IP only; dev only              |
| 1025 | Mailpit SMTP   | Low  | Internal only (apps send mail here) |

### Backup

| Port | Service   | Risk   | Recommend    |
| ---- | --------- | ------ | ------------ |
| 8200 | Duplicati | Medium | Your IP only |

---

## Quick Copy: AWS Security Group Inbound Rules

### Option A – Minimal (NPM + SSH)

| Type       | Port | Source    | Description |
| ---------- | ---- | --------- | ----------- |
| SSH        | 22   | My IP     | SSH         |
| HTTP       | 80   | 0.0.0.0/0 | HTTP        |
| HTTPS      | 443  | 0.0.0.0/0 | HTTPS       |
| Custom TCP | 81   | My IP     | NPM Admin   |

### Option B – Direct Access to UIs (dev/staging)

| Type       | Port  | Source    | Description  |
| ---------- | ----- | --------- | ------------ |
| SSH        | 22    | My IP     | SSH          |
| HTTP       | 80    | 0.0.0.0/0 | HTTP         |
| HTTPS      | 443   | 0.0.0.0/0 | HTTPS        |
| Custom TCP | 81    | My IP     | NPM Admin    |
| Custom TCP | 3000  | My IP     | Grafana      |
| Custom TCP | 3001  | My IP     | Uptime Kuma  |
| Custom TCP | 5050  | My IP     | pgAdmin      |
| Custom TCP | 5540  | My IP     | RedisInsight |
| Custom TCP | 8025  | My IP     | Mailpit      |
| Custom TCP | 8200  | My IP     | Duplicati    |
| Custom TCP | 9090  | My IP     | Prometheus   |
| Custom TCP | 15672 | My IP     | RabbitMQ UI  |

### Option C – All Exposed Ports (avoid in production)

| Port  | Service                |
| ----- | ---------------------- |
| 22    | SSH                    |
| 80    | HTTP                   |
| 443   | HTTPS                  |
| 81    | NPM Admin              |
| 1025  | Mailpit SMTP           |
| 3000  | Grafana                |
| 3001  | Uptime Kuma            |
| 3100  | Loki                   |
| 5050  | pgAdmin                |
| 5432  | PostgreSQL             |
| 5540  | RedisInsight           |
| 5672  | RabbitMQ AMQP          |
| 6379  | Redis                  |
| 8025  | Mailpit UI             |
| 8082  | cAdvisor               |
| 9114  | Elasticsearch Exporter |
| 9200  | Elasticsearch          |
| 8200  | Duplicati              |
| 9090  | Prometheus             |
| 9100  | Node Exporter          |
| 9121  | Redis Exporter         |
| 9187  | PostgreSQL Exporter    |
| 15672 | RabbitMQ Management    |

---

## UFW Example (Ubuntu)

```bash
# Defaults
sudo ufw default deny incoming
sudo ufw default allow outgoing

# SSH
sudo ufw allow 22/tcp

# NPM
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow from YOUR_IP to any port 81

# Optional: direct UI access (restrict YOUR_IP)
sudo ufw allow from YOUR_IP to any port 3000   # Grafana
sudo ufw allow from YOUR_IP to any port 3001   # Uptime Kuma
sudo ufw allow from YOUR_IP to any port 5050   # pgAdmin
sudo ufw allow from YOUR_IP to any port 8200   # Duplicati

sudo ufw enable
sudo ufw status verbose
```

---

## Summary

- **Production:** Open **22, 80, 443, 81** (and limit 81 to your IP). Use NPM to proxy Grafana, Uptime Kuma, etc.
- **Dev/staging:** Add 3000, 3001, 5050, 5540, 8025, 8200, 9090, 15672 as needed, all restricted to your IP.
- **Never expose** 5432, 6379, 5672, 9200 to the internet; use VPN, bastion, or private network only.
