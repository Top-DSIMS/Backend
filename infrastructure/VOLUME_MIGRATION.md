# Docker Volume Migration Guide

This guide explains how to migrate data from one Docker volume to another. This is particularly useful when changing volume names in your `infrastructure/docker/docker-compose*.yml` files or consolidating volumes.

---

## Prerequisites

- Docker and Docker Compose installed
- Access to both the source and destination volumes
- The service using the volume must be stopped before migration

---

## General Migration Process

### Step 1: Stop All Containers

Stop all containers that use the volume you want to migrate:

```bash
docker compose -f docker/docker-compose.local.yml down
```

Replace `docker/docker-compose.local.yml` with the appropriate compose file for your environment (paths are relative to `infrastructure/`).

### Step 2: Remove the Destination Volume (if exists and initialized)

If the destination volume already exists and has been initialized, remove it to start fresh:

```bash
docker volume rm <destination_volume_name>
```

**⚠️ Warning:** Only do this if you're sure the destination volume doesn't contain important data or if you've backed it up.

### Step 3: Create the Destination Volume

Create the new empty volume:

```bash
docker volume create <destination_volume_name>
```

### Step 4: Copy Data from Source to Destination

Use a temporary Docker container to copy all data from the source volume to the destination:

```bash
docker run --rm \
  -v <source_volume_name>:/source:ro \
  -v <destination_volume_name>:/destination \
  -u root \
  alpine sh -c "cp -a /source/. /destination/ && chown -R 999:999 /destination"
```

**Notes:**

- The `-v ...:ro` flag mounts the source volume as **read-only** to prevent accidental modifications
- `cp -a` preserves permissions, ownership, timestamps, and recursive structure
- `chown -R 999:999` sets ownership to UID 999 (PostgreSQL's default user). Adjust this for other services:
  - **PostgreSQL**: `999:999` (postgres user)
  - **Redis**: `999:999` (redis user in alpine)
  - **RabbitMQ**: May vary depending on image
  - **MinIO**: `0:0` (root user)

### Step 5: Update infrastructure/docker/docker-compose.infra.yml

Update your `infrastructure/docker/docker-compose.infra.yml` (or the stack you use) to use the new volume name:

**Before:**

```yaml
volumes:
  - old_volume_name:/var/lib/postgresql/data/
```

**After:**

```yaml
volumes:
  - new_volume_name:/var/lib/postgresql/data/
```

And update the volumes section at the bottom:

**Before:**

```yaml
volumes:
  old_volume_name:
    name: old_volume_name
```

**After:**

```yaml
volumes:
  new_volume_name:
    name: new_volume_name
```

### Step 6: Start the Containers

Start the services with the new volume:

```bash
docker compose -f docker/docker-compose.local.yml up -d
```

### Step 7: Verify the Migration

Verify that your data has been migrated successfully:

```bash
# For PostgreSQL
docker exec -it <container_name> psql -U <username> -d postgres -c "\l"

# For Redis
docker exec -it <container_name> redis-cli ping

# For MinIO - check through the web console or API
```

---

## Example: Migrating PostgreSQL Volume

Here's a complete example of migrating a PostgreSQL volume:

### Scenario

- **Source volume**: `TOP-DS-IMS-infrastructure_TOP-DS-IMS_postgres_data`
- **Destination volume**: `TOP-DS-IMS_postgres_data`
- **Compose file**: `infrastructure/docker/docker-compose.local.yml`

### Step-by-Step Commands

```bash
# Step 1: Stop containers
docker compose -f docker/docker-compose.local.yml down

# Step 2: Remove destination volume if it exists
docker volume rm TOP-DS-IMS_postgres_data

# Step 3: Create new empty volume
docker volume create TOP-DS-IMS_postgres_data

# Step 4: Copy all data
docker run --rm \
  -v TOP-DS-IMS-infrastructure_TOP-DS-IMS_postgres_data:/source:ro \
  -v TOP-DS-IMS_postgres_data:/destination \
  -u root \
  alpine sh -c "cp -a /source/. /destination/ && chown -R 999:999 /destination"

# Step 5: Update infrastructure/docker/docker-compose.local.yml
# (Change volume name in the file manually)

# Step 6: Start containers
docker compose -f docker/docker-compose.local.yml up -d

# Step 7: Verify databases
docker exec -it TOP-DS-IMS_postgres psql -U TOP-DS-IMS_admin -d postgres -c "\l"
```

---

## Service-Specific Notes

### PostgreSQL

- **User/Group**: `999:999` (postgres user)
- **Data directory**: `/var/lib/postgresql/data/`
- **Verification**: List databases with `\l` in `psql`

### Redis

- **User/Group**: `999:999` (redis user in alpine images)
- **Data directory**: `/data`
- **Verification**: Use `redis-cli ping` or check keys

### RabbitMQ

- **User/Group**: Varies by image (check with `id rabbitmq` inside container)
- **Data directory**: `/var/lib/rabbitmq`
- **Verification**: Access management UI or use `rabbitmqctl`

### MinIO

- **User/Group**: `0:0` (root) or check image documentation
- **Data directory**: `/data`
- **Verification**: Access web console or use MinIO client

### Elasticsearch

- **User/Group**: `1000:0` (elasticsearch user in official image)
- **Data directory**: `/usr/share/elasticsearch/data`
- **Verification**: Use `curl http://localhost:9200/_cluster/health`

---

## Troubleshooting

### Permission Issues

If you encounter permission errors after migration:

```bash
# Check current ownership
docker run --rm -v <volume_name>:/data alpine ls -la /data

# Fix ownership (adjust UID:GID as needed)
docker run --rm \
  -v <volume_name>:/data \
  -u root \
  alpine sh -c "chown -R 999:999 /data"
```

### Empty Destination After Migration

If the destination volume appears empty:

1. Verify the source volume actually contains data
2. Check that the copy command completed without errors
3. Ensure the volume was created before copying
4. Verify the volume names are correct

### PostgreSQL Won't Start

If PostgreSQL fails to start after migration:

1. Check container logs: `docker logs <container_name>`
2. Verify file ownership: `ls -la` inside the data directory
3. Ensure PostgreSQL version matches (data from v15 may not work in v16)
4. Check for corrupted WAL files

---

## Best Practices

1. **Always backup before migration**: Consider backing up your source volume before migration

   ```bash
   docker run --rm \
     -v <source_volume>:/source:ro \
     -v $(pwd):/backup \
     alpine tar czf /backup/volume-backup.tar.gz -C /source .
   ```

2. **Verify source volume first**: Check what's in the source volume before migrating

   ```bash
   docker run --rm -v <source_volume>:/data alpine ls -la /data
   ```

3. **Test in development first**: Always test the migration process on a development environment first

4. **Keep source volume temporarily**: Don't delete the source volume immediately - keep it for a while to ensure everything works

5. **Document volume names**: Keep track of which volumes contain which data

---

## Alternative: Using PostgreSQL Dump (For Database Volumes)

For PostgreSQL specifically, you can also use `pg_dump` and `pg_restore` instead of copying the volume directly:

```bash
# Dump from old volume
docker run --rm \
  -v old_volume:/var/lib/postgresql/data \
  postgres:16 \
  pg_dumpall -U <username> > backup.sql

# Restore to new volume (after starting new container)
docker exec -i <container_name> psql -U <username> < backup.sql
```

This method is safer for database migrations but slower for large datasets.

---

## Quick Reference

```bash
# List all volumes
docker volume ls

# Inspect a volume
docker volume inspect <volume_name>

# Remove a volume (⚠️ deletes all data)
docker volume rm <volume_name>

# Copy between volumes (generic)
docker run --rm \
  -v <source>:/source:ro \
  -v <destination>:/dest \
  -u root \
  alpine sh -c "cp -a /source/. /dest/ && chown -R <uid>:<gid> /dest"
```

---

## Related Documentation

- [Docker Volume Documentation](https://docs.docker.com/storage/volumes/)
- [Docker Compose Volumes](https://docs.docker.com/compose/compose-file/compose-file-v3/#volumes)
- Project README: [README.md](./README.md)
