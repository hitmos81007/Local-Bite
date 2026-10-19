# LocalBite 🍛🚀

> **India-first, production-oriented hyper-local food-delivery platform.**  
> Delivering authentic local street-food flavours with sub-25 minute dispatch, transparent fair pricing, and server-authoritative integer paise financial accounting.

---

## 1. Monorepo Architecture

LocalBite is structured as a high-performance **pnpm monorepo** managed with **Turborepo**:

```text
localbite-app/
├── apps/
│   ├── customer-mobile/       # Expo React Native customer ordering application
│   ├── rider-mobile/          # Expo React Native delivery partner dispatch application
│   ├── vendor-web/            # Next.js 14 vendor portal & kitchen order display
│   └── admin-web/             # Next.js 14 operations, dispatch & catalog console
├── services/
│   ├── api/                   # NestJS modular monolith HTTP / WebSocket gateway
│   └── worker/                # BullMQ queue worker for outbox events & background jobs
├── packages/
│   ├── shared-types/          # Canonical domain enums, interfaces, FSMs & paise math
│   ├── shared-validation/     # Zod runtime schemas for contracts & DTOs
│   ├── design-tokens/         # Shared color palettes, typography, and spacing tokens
│   └── tooling/               # Shared TypeScript and code quality configurations
├── infrastructure/
│   └── docker/                # PostgreSQL 16 (PostGIS) & Redis 7 container stacks
├── docs/
│   ├── BUILD_PROGRESS.md      # Live implementation & verification ledger
│   └── DECISIONS.md           # Architecture Decision Records (ADRs)
├── LocalFood_Delivery_Blueprint/  # Immutable source-of-truth product & tech specifications
└── AGENTS.md                  # Persistent AI agent rules & development standards
```

---

## 2. Engineering Baseline

- **Language**: TypeScript across all packages and services.
- **Backend**: NestJS Modular Monolith with PostgreSQL 16 + PostGIS 3.4 and Redis 7.
- **Web Applications**: Next.js 14 with App Router and server-side rendering.
- **Mobile Applications**: Expo SDK 52 with React Native 0.76.
- **Queues & Jobs**: BullMQ on Redis.
- **Financial Rule**: All currency amounts are strictly stored and computed as **integer paise** (100 paise = 1 INR).

---

## 3. Local Development Setup

### Prerequisites
- **Node.js**: `>= 20.0.0` (LTS recommended)
- **pnpm**: `10.15.1` (or `>= 9.0.0`)
- **Docker**: For PostgreSQL (PostGIS) and Redis services

### Installation

```bash
# 1. Install all monorepo dependencies
pnpm install

# 2. Copy the environment template
cp .env.example .env

# 3. Spin up local database and cache services
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

### Development Scripts

```bash
# Start all applications in watch mode
pnpm dev

# Type-check all packages and applications
pnpm typecheck

# Lint all packages and applications
pnpm lint

# Execute all unit tests
pnpm test

# Build all production bundles
pnpm build

# Check code formatting
pnpm format:check
```

---

## 4. Key Endpoints & Ports

| Service | Port | Description |
| :--- | :--- | :--- |
| `services/api` | `4000` | NestJS Gateway (Liveness: `/v1/health/live`, Readiness: `/v1/health/ready`, Version: `/v1/health/version`) |
| `apps/vendor-web` | `3000` | Vendor Kitchen Portal (Next.js 14 Standalone) |
| `apps/admin-web` | `3001` | Operations & Dispatch Console (Next.js 14 Standalone) |
| `apps/customer-mobile` | Expo | Customer Ordering App (Android & iOS) |
| `apps/rider-mobile` | Expo | Delivery Partner App (Android & iOS) |
| PostgreSQL | `5432` / `5433` (Staging) | PostGIS Spatial Database (`localbite_db`) |
| Redis | `6379` / `6380` (Staging) | Cache, Queues, Ephemeral Rider Coordinates |

---

## 5. Staging & Production Deployment

### Environment Configurations
- `.env.local.example`: Local development template
- `.env.test.example`: CI/test suite environment template
- `.env.staging.example`: Pre-production staging template (test adapters, live gates false)
- `.env.production.example`: Production deployment template (all live financial gates locked to false)

### Running Staging Smoke Tests
```bash
# Execute staging smoke test verifying integer currency invariants and live safety gates
pnpm run smoke-test
```

### Staging Orchestration (Docker Compose)
```bash
# Launch isolated staging environment (API, Worker, Vendor-Web, Admin-Web, DB, Redis)
docker compose -f infrastructure/docker/docker-compose.staging.yml up -d
```

---

## 6. Development Governance & Phase 11 Documentation

Before making changes or running AI workflows on this repository, please review:
- [AGENTS.md](file:///c:/Users/mohit/Downloads/localbite-app/AGENTS.md) — Persistent operational rules and constraints.
- [docs/FINAL_LAUNCH_READINESS_REPORT.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/FINAL_LAUNCH_READINESS_REPORT.md) — Phase 11 final launch assessment and 12-gate matrix.
- [docs/DEPLOYMENT_ARCHITECTURE.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/DEPLOYMENT_ARCHITECTURE.md) — Cloud topology, VPC, and private subnet architecture.
- [docs/CLOUD_INFRASTRUCTURE_SETUP.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/CLOUD_INFRASTRUCTURE_SETUP.md) — AWS Terraform setup and provisioning runbook.
- [docs/CI_CD_PIPELINE.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/CI_CD_PIPELINE.md) — GitHub Actions CI/CD workflows and release approval gates.
- [docs/MOBILE_RELEASE_GUIDE.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/MOBILE_RELEASE_GUIDE.md) — EAS Build profiles, native permissions, and app store compliance.
- [docs/PRODUCTION_SECURITY_CHECKLIST.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/PRODUCTION_SECURITY_CHECKLIST.md) — OWASP Top 10 API security compliance audit.
- [docs/BACKUP_DISASTER_RECOVERY.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/BACKUP_DISASTER_RECOVERY.md) — Automated PITR backups, RTO/RPO objectives, and restore runbooks.
- [docs/MONITORING_INCIDENT_RESPONSE.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/MONITORING_INCIDENT_RESPONSE.md) — Observability stack, P0–P3 alerts, and emergency circuit breakers.
- [docs/STAGING_TEST_REPORT.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/STAGING_TEST_REPORT.md) — Staging smoke tests and integration test outcomes.
- [docs/PILOT_LAUNCH_PLAN.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/PILOT_LAUNCH_PLAN.md) — 10–20 vendor pilot, single-stall orders, and unit economics validation.
- [docs/BUSINESS_LAUNCH_CHECKLIST.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/BUSINESS_LAUNCH_CHECKLIST.md) — Indian corporate, FSSAI, GST TCS, and DPDP compliance checklist.
- [docs/RELEASE_RUNBOOK.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/RELEASE_RUNBOOK.md) — Pre-flight checklist, migration runner, and rollback runbooks.
- [docs/DECISIONS.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/DECISIONS.md) — Architecture Decision Records (ADR-001 through ADR-019).
- [docs/BUILD_PROGRESS.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/BUILD_PROGRESS.md) — Complete phase-by-phase implementation ledger.

