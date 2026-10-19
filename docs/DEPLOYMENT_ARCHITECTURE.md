# LocalBite — Deployment Architecture & Infrastructure Topology

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Classification**: Engineering & Operations Reference  
**Last Updated**: October 2026  

---

## 1. System Overview

LocalBite is a hyper-local street-food delivery platform engineered for India's high-density urban street-food clusters. The runtime platform comprises two mobile client applications (Customer & Rider), two operational web dashboards (Vendor & Admin), a high-concurrency NestJS modular monolith API gateway, and dedicated BullMQ background worker processes.

The architectural posture follows a **Managed Container Monolith** pattern in AWS (`ap-south-1`, Mumbai region) to guarantee operational simplicity, low latency across Indian telecommunications carriers, and cost efficiency during the controlled MVP pilot.

```
                                      [ Internet Clients ]
                                                │
                          ┌─────────────────────┴─────────────────────┐
                          │                                           │
                [ Mobile Apps ]                               [ Next.js Web Apps ]
             Customer & Rider Mobile                      Vendor & Admin Dashboards
             (Expo / React Native)                          (Next.js 14 Standalone)
                          │                                           │
                          ▼                                           ▼
             [ AWS CloudFront CDN / Route 53 ]             [ AWS CloudFront / Vercel ]
                          │
                          ▼
            [ Application Load Balancer (ALB) ]
                 HTTPS (Port 443) / WSS (WebSocket)
                 TLS 1.3 Termination (AWS ACM)
                          │
         ┌────────────────┴────────────────┐
         ▼                                 ▼
   [ Private App Subnet 1 ]        [ Private App Subnet 2 ]
   ECS Fargate Task: API           ECS Fargate Task: API
   (NestJS Modular Monolith)       (NestJS Modular Monolith)
         │                                 │
         ├─────────────────────────────────┤
         ▼                                 ▼
   ECS Fargate: Worker             ECS Fargate: Worker
   (BullMQ Background Jobs)        (BullMQ Background Jobs)
         │                                 │
         └────────────────┬────────────────┘
                          │
         ┌────────────────┴────────────────┐
         ▼                                 ▼
 [ AWS RDS PostgreSQL 16 ]       [ AWS ElastiCache Redis 7 ]
   PostGIS Spatial Extension       Queue Engine & Pub/Sub
   Multi-AZ (ap-south-1a/b)        In-Transit & At-Rest Encryption
```

---

## 2. Environment Segmentation Strategy

LocalBite enforces strict isolation across four distinct tiers. Data, secrets, databases, payment gateways, and authentication tenants are strictly decoupled:

| Environment | Purpose | Database | Payment Mode | Live Financial Gates | Hosting Target |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **LOCAL** | Developer workstations & local unit tests | Local Docker Postgres/PostGIS | Razorpay Test Mode / Mock | `false` | Localhost (`4000`, `3000`, `3001`) |
| **TEST / CI** | GitHub Actions automated test suites | Ephemeral Docker containers | Complete Mock Adapter | `false` | GitHub Actions Runners |
| **STAGING** | Pre-production validation & smoke tests | AWS RDS Single-AZ (`db.t4g.micro`) | Razorpay Test Mode (Sandbox) | `false` (LOCKED) | AWS ECS Fargate Staging Cluster |
| **PRODUCTION** | Real-world customer & vendor operations | AWS RDS Multi-AZ (`db.r6g.large`) | Razorpay Live (Post-KYC) | `false` by default (2-person signoff) | AWS ECS Fargate Production Cluster |

### Safety Invariants
1. **Zero Secret Leakage**: Staging applications are physically incapable of connecting to the production database or live Razorpay merchant credentials.
2. **Financial Live-Safety Gate Enforcement**: `PAYMENTS_LIVE_ENABLED`, `REFUNDS_LIVE_ENABLED`, `PAYOUTS_LIVE_ENABLED`, and `MARKETPLACE_TRANSFERS_ENABLED` are runtime boolean variables evaluated by `FinancialSafetyService`. All default to `false`. Activating any flag requires independent verification and audit trail logging.
3. **No Synthetic Production Data**: Test data and dummy phone numbers are strictly prohibited from touching the production database.

---

## 3. Network Architecture & Security Boundaries

1. **Virtual Private Cloud (VPC)**:
   - Dedicated CIDR: `10.0.0.0/16` (Production), `10.10.0.0/16` (Staging).
   - Deployed across Availability Zones `ap-south-1a` and `ap-south-1b`.
2. **Subnet Segmentation**:
   - **Public Subnets**: Ingress ALBs and NAT Gateways.
   - **Application Subnets (Private)**: ECS Fargate containers (API and Worker). No public IP addresses.
   - **Data Subnets (Private & Isolated)**: RDS PostgreSQL and ElastiCache Redis. Zero direct internet access or NAT routing. Accessible only via Security Group rules from the application subnet.
3. **Security Groups**:
   - `alb-sg`: Allows inbound `80` (redirected to `443`) and `443` from `0.0.0.0/0`.
   - `api-sg`: Allows inbound traffic on port `4000` solely from `alb-sg`.
   - `db-sg`: Allows inbound PostgreSQL port `5432` solely from `api-sg` and `worker-sg`.
   - `redis-sg`: Allows inbound Redis port `6379` solely from `api-sg` and `worker-sg`.

---

## 4. Service Boundaries & Runtime Roles

### 4.1 NestJS API Gateway (`services/api`)
- **Port**: `4000`
- **Runtime**: Node.js 20 Alpine container (`dumb-init`, non-root user `localbite:1001`).
- **Responsibilities**: REST endpoints, WebSocket Gateway (`Socket.io` with Redis Adapter), request validation (`Zod`), auth verification (Firebase Admin SDK), database persistence (`Prisma Client`).
- **Health Probes**:
  - Liveness: `GET /v1/health/live` (Process running).
  - Readiness: `GET /v1/health/ready` (Verifies DB connection, returns HTTP 503 if disconnected).
  - Status & Gates: `GET /v1/health/version` (Uptime and status of all 4 financial safety gates).

### 4.2 Background Worker Process (`services/worker`)
- **Runtime**: Independent Node.js 20 Alpine container process running BullMQ consumers.
- **Responsibilities**:
  - Transactional outbox event processor.
  - Dispatch matchmaking & delivery offer timeout scheduler.
  - Payment reconciliation & webhook verification workers.
  - Daily vendor settlement & rider payout calculation jobs.
- **Scaling**: Scaled independently from the API based on queue depth metrics (`BullMQ` active/waiting jobs).

### 4.3 Web Dashboards (`apps/vendor-web` & `apps/admin-web`)
- **Runtime**: Next.js 14 Standalone Node.js server (`server.js`) on ports `3000` and `3001`.
- **Security**: Strict CORS headers, HttpOnly cookies, Content Security Policy (CSP), role-based guards rejecting unauthorized claims.

---

## 5. Storage & Static Asset Delivery

- **AWS S3 Media Bucket**: Private bucket with Block Public Access enabled and SSE-S3 AES-256 encryption.
- **Upload Flow**: Presigned S3 URLs issued by the API (`POST /v1/media/presign-upload`) after authenticating vendor/rider identity and MIME type restrictions (JPEG, PNG, WebP).
- **CDN**: CloudFront distribution serving vendor stall banners and menu item photography with aggressive edge caching.
