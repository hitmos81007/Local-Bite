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
| `services/api` | `4000` | NestJS Gateway (Health check: `http://localhost:4000/v1/health`) |
| `apps/vendor-web` | `3000` | Vendor Kitchen Portal |
| `apps/admin-web` | `3001` | Operations & Dispatch Console |
| `apps/customer-mobile` | Expo | Customer Ordering App |
| `apps/rider-mobile` | Expo | Delivery Partner App |
| PostgreSQL | `5432` | PostGIS Spatial Database (`localbite_db`) |
| Redis | `6379` | Cache, Queues, Ephemeral Rider Coordinates |

---

## 5. Development Governance

Before making changes or running AI workflows on this repository, please review:
- [AGENTS.md](file:///c:/Users/mohit/Downloads/localbite-app/AGENTS.md) — Persistent operational rules and constraints.
- [docs/DECISIONS.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/DECISIONS.md) — Architecture Decision Records.
- [docs/BUILD_PROGRESS.md](file:///c:/Users/mohit/Downloads/localbite-app/docs/BUILD_PROGRESS.md) — Current progress status and next tickets.
- [LocalFood_Delivery_Blueprint/](file:///c:/Users/mohit/Downloads/localbite-app/LocalFood_Delivery_Blueprint/) — Product Requirement Document (PRD), Technical Architecture (TRD), and API contracts.
