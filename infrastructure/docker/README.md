# LocalBite Local Infrastructure

This directory contains container configurations for running the LocalBite persistent data tier locally.

## Services

1. **PostgreSQL 16 + PostGIS 3.4 (`localbite-postgres`)**:
   - Image: `postgis/postgis:16-3.4-alpine`
   - Port: `5432`
   - Database: `localbite_db`
   - User: `localbite`
   - Password: `localbite_secret`
   - PostGIS extension enabled for geospatial vendor discovery and polygon delivery zones.

2. **Redis 7 (`localbite-redis`)**:
   - Image: `redis:7-alpine`
   - Port: `6379`
   - Used for BullMQ queues (delayed order timeouts, outbox dispatch), session caching, rate limiting, and ephemeral driver location tracking.

## Usage

### Start services
```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

### Check service health
```bash
docker compose -f infrastructure/docker/docker-compose.yml ps
```

### View logs
```bash
docker compose -f infrastructure/docker/docker-compose.yml logs -f
```

### Stop services
```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

### Reset data volumes
```bash
docker compose -f infrastructure/docker/docker-compose.yml down -v
```
