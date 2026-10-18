# 02 — Technical Requirements Document (TRD) and System Architecture

**Baseline:** India-first hyperlocal food-delivery platform; Android-first production launch while maintaining iOS-ready code. Do not build microservices at launch.

## 1. Selected technology stack
| Layer | Decision | Rationale |
|---|---|---|
| Customer app | React Native + Expo, TypeScript | Shared Android/iOS code, fast iterations and native navigation |
| Rider app | React Native + Expo development builds, TypeScript | Location, maps, notifications and job workflow; test actual background-location permissions |
| Vendor portal | Next.js + TypeScript, Tailwind + accessible component primitives | Mobile/tablet-first PWA; no mandatory download for carts |
| Ops/admin | Next.js (separate routes/app) + TypeScript | Dispatch board, finance and moderation operations |
| API | NestJS, Node.js LTS, TypeScript | Modules, validation, guarded endpoints, WebSocket support |
| DB | PostgreSQL 16+ + PostGIS | Transactional orders, ledgers and spatial delivery lookup |
| Query access | Prisma for common records + SQL migrations/queries for PostGIS, locks and ledger | Type safety while preserving advanced relational semantics |
| Async jobs | Redis + BullMQ | Offer expirations, notifications, timeout jobs, reconciliation |
| Realtime | WebSocket gateway backed by Redis pub/sub; event sequence for reconciliation | Live orders and riders without client polling storms |
| Object storage | Private S3-compatible bucket + signed uploads | Menu photos, compliance docs, evidence attachments |
| Auth | Firebase Authentication (phone OTP for consumer/rider; roles owned by backend); MFA for ops | Validated identity with backend-controlled access decisions |
| Payments | Razorpay (subject to commercial approval), UPI/cards, provider webhooks, Route/split settlements only if enabled | Indian payments and marketplace tooling |
| Maps | Google Maps Platform or equivalent licensed provider with clear budget caps | Geocoding, ETA/routing and navigation deep links |
| Notifications | FCM + APNs; transactional SMS via India-DLT-compliant provider; optional WhatsApp via compliant BSP | Redundant operational messaging |
| Monitoring | Sentry + OpenTelemetry-compatible traces + metrics/logging | Investigate failures and latency |
| Infrastructure | India-region managed PostgreSQL, container backend, Redis, object storage and secrets; CDN for images | Data locality and staged scale; finalize provider/region after pricing, security and contract review |
| CI/CD | GitHub Actions + EAS Build/Submit + preview/staging production gates | Repeatable releases |

**Important:** Specific cloud vendor/region and OTP vendor commercial eligibility remain procurement choices, but the database, service boundaries, languages and interfaces above are fixed for v1. Avoid a Firebase Firestore-only backend: orders and settlement require strong relational transactional behavior.

## 2. Architecture: modular monolith + separate clients
```mermaid
flowchart TB
  C[Customer App] --> G[API Gateway / NestJS]
  V[Vendor Web PWA] --> G
  R[Rider App] --> G
  A[Admin Web] --> G
  G --> M[Modules: Auth / Catalog / Quote / Order / Dispatch / Finance]
  M --> P[(PostgreSQL + PostGIS)]
  M --> Q[(Redis & BullMQ)]
  M --> OS[(Private Object Storage)]
  M <--> PG[Payment Gateway + Signed Webhooks]
  M <--> MAP[Routing / Geocoding API]
  Q --> W[Background Workers]
  W --> N[Push / SMS Providers]
  M --> RT[WebSocket event stream]
  RT --> C
  RT --> V
  RT --> R
  RT --> A
```

**Core modules:** identity/RBAC; customer profiles and addresses; vendors/outlets and KYC; catalog/stock; discover/search; promotions; quote/cart; payments; orders; dispatch/rider; geo/ETA; notifications; support/refunds; financial ledger/payouts; analytics/events; audit/feature flags. Modules own services, tables and events, but deploy together initially.

## 3. Strict boundaries and transaction patterns
- Client-supplied totals, user IDs, commission, payout, roles and statuses are **not trusted**. Validate all on the server.
- `POST /checkout/quotes` computes a short-lived **signed/versioned quote** (5 minutes nominal), including delivery and tax components. Recompute before charging if basket/zone/menu/fees changed.
- `POST /payments/intents` uses a caller idempotency key scoped to authenticated user and cart fingerprint; reserve inventory/merchant capacity with expiration and a transaction.
- Only a **verified, signature-checked and idempotently ingested** provider event may finalize capture; API also polls gateway to recover missing webhooks.
- In the same DB transaction that marks a valid paid order, write an outbox event. Worker publishes to vendor/dispatch and retries independently.
- Never do external HTTP calls inside a DB lock/transaction. Use outbox, provider correlation IDs and retry-safe state transitions.
- Settlement uses **double-entry postings** for cash, merchant payable, rider payable, revenue, fees, tax liabilities, refunds and promotional liabilities. Transactions must balance and be immutable; adjustments are reversing entries.
- A confirmed order stores snapshots of vendor, items, modifiers, address, fee amounts, tax components, commission rules and price policy. Historic statements remain correct after menu edits.
- Location samples from rider are not authoritative for delivering, verifying pickup or changing financial state. Use valid authenticated transitions plus proof.

## 4. Order, payment and dispatch states
**Order:** `PENDING_PAYMENT -> PLACED -> ACCEPTED -> PREPARING -> READY_FOR_PICKUP -> PICKED_UP -> EN_ROUTE -> DELIVERED`. Valid exception transitions: `CANCELLED`, `DELIVERY_FAILED` from eligible non-terminal states, each with actor/reason. Avoid `REFUNDED` as an order state; refund has its own lifecycle.

**Payment:** `CREATED -> PROCESSING -> AUTHORIZED/CAPTURED` or `FAILED/EXPIRED`; `PARTIALLY_REFUNDED/REFUNDED` reflect aggregate refunds; preserve individual payment/refund records. Capture semantics follow the actual provider configuration.

**Rider task:** `SEARCHING -> OFFERED -> ACCEPTED -> ARRIVED_PICKUP -> PICKED_UP -> ARRIVED_DROPOFF -> COMPLETED` with `OFFER_EXPIRED`, `CANCELLED`, `REASSIGNED` and no-show exception records.

**Critical race handling:** A vendor acceptance and customer cancellation arriving together must go through versioned compare-and-set server rules; a rider cannot mark pickup before vendor ready; duplicate `capture` webhook must be no-op after first processed event; driver reassignment must release prior assignment and preserve audit logs.

## 5. Service-level objectives and constraints
| Property | Starting goal | Verification |
|---|---|---|
| API responsiveness | p95 < 400 ms for simple internal endpoints (excluding third-party calls) | Load test at representative concurrent traffic |
| Checkout recovery | 100% paid-uncertain records automatically reconciled or put in alert queue | Failure injection |
| Client crashes | >=99.5% crash-free sessions during pilot | Sentry or equivalent |
| Uptime | >=99.5% monthly pilot backend availability, with incident process | Synthetic checks + alerting |
| Realtime | Vendor new paid order visible/alerted within ~5s under healthy network | WebSocket and push tests |
| Security | No cross-role/cross-vendor data access | Automated adversarial integration tests |
| Data retention | Policy-based retention, encrypted PII, restricted rider live coordinates | Review against DPDP obligations |

**Security:** TLS, secure token storage, Firebase Admin verification, RBAC + tenant ownership checks, deny-by-default policies, secret manager, rate limits/OTP abuse defenses, audit logging, least privilege, presigned uploads, malware/file checks, encryption at rest, separate prod/stage, admin MFA and restricted access, no raw card credentials, API abuse monitoring, automated backups + restore drills. Define data deletion/retention per legal and legitimate operational constraints; never promise unconditional erasure of records required by law.

## 6. Mobile-specific details
Customer and rider apps need explicit handling for offline, poor network, location permission denied and battery restrictions. Rider **background location** should start only during active delivery where legally justified and permissioned; stop immediately afterward; apply update throttling and retention bounds. Push is best-effort and cannot be the only reliable order signal—vendor PWA has periodic fallback refresh and escalation calls/SMS for timeouts. Test Google Play/App Store background location and disclosure rules before release.

## 7. Repo layout
```text
apps/
  customer-mobile/       # Expo / React Native
  rider-mobile/          # Expo / React Native
  vendor-web/            # Next.js mobile-first portal
  admin-web/             # Next.js operations
  api/                   # NestJS monolith modules
  worker/                # BullMQ consumer processes
packages/
  api-contracts/         # OpenAPI generated types and zod schemas
  design-tokens/         # shared colors, typography, spacings
  domain/                # enums, events, policies (no infra deps)
  config/                # eslint, tsconfig, tooling
infrastructure/
  docker/ terraform/ ci/
database/
  migrations/ seed/ sql/
docs/
  product/ architecture/ runbooks/ decisions/
```

## 8. Required environment variable names (values in secret store)
`DATABASE_URL`, `DATABASE_READONLY_URL`, `REDIS_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `PAYMENT_KEY_ID`, `PAYMENT_KEY_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `MAPS_SERVER_KEY`, `MAPS_MOBILE_KEY`, `SMS_PROVIDER_KEY`, `FCM_SERVICE_CREDENTIALS`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `SENTRY_DSN`, `PUBLIC_API_BASE_URL`, `WEB_ORIGIN_ALLOWLIST`, `OTP_RATE_LIMIT`, `NODE_ENV`, `APP_REGION`, `FEATURE_COD_ENABLED`, `FEATURE_AUTO_DISPATCH_ENABLED`.

No secrets in code, mobile bundles, CI logs or docs. App-visible map keys must be platform-restricted; server-only keys never ship in clients.

## 9. External API and webhook contract baseline
All mutating endpoints have auth, idempotency where appropriate, validation and OpenAPI response schemas. Version endpoints under `/v1`. Pagination is cursor-based, errors use stable `code`, `message`, `request_id`, `retryable` fields, and timestamps are UTC ISO 8601 (display in local time). Webhooks verify signatures against **raw payload** and provider event IDs before any mutation. Retries are exponential with jitter; dead-letter queue and operator replay are mandatory.

## 10. Disaster recovery and deployment
Database snapshots and point-in-time recovery as provider permits; daily reconciliation export; restoration rehearsal before launch; staging seeded with synthetic data; canary deployments and rollback runbooks; one-click feature flags to disable coupons, payment methods, new orders or auto-dispatch independently. Limit blast radius with caps on vendor concurrency and rider assignments. Baseline RPO <24h and RTO <4h as pilot targets; improve before multi-city expansion.
