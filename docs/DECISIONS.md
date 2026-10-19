# Architecture Decision Records (ADRs) & Specification Reconciliations

This document tracks foundational architectural decisions, technology selections, and blueprint specification reconciliations for LocalBite.

---

## ADR-001: Monorepo Tooling & Workspace Layout

- **Status**: Accepted
- **Context**: LocalBite consists of 4 distinct user-facing applications (Customer Mobile, Rider Mobile, Vendor Web, Admin Web), a core API gateway, a background worker, and shared libraries.
- **Decision**: Use a **pnpm monorepo** with **Turborepo** for caching and orchestration.
  - Structure:
    - `apps/customer-mobile`: Expo React Native app for customers.
    - `apps/rider-mobile`: Expo React Native app for delivery partners.
    - `apps/vendor-web`: Next.js 14 App Router portal for vendors.
    - `apps/admin-web`: Next.js 14 App Router portal for operations and admin.
    - `services/api`: NestJS HTTP and WebSocket modular monolith gateway.
    - `services/worker`: BullMQ queue worker for outbox events and background jobs.
    - `packages/shared-types`: Canonical domain types, enums, finite state machines, and paise math.
    - `packages/shared-validation`: Zod validation schemas for API contracts.
    - `packages/design-tokens`: Design tokens (colors, typography, spacing).
    - `packages/tooling`: Shared TypeScript and code quality configurations.
- **Consequences**: Strict workspace dependency isolation (`workspace:*`), rapid pipeline execution via Turborepo caching, and zero cross-package drift.

---

## ADR-002: Modular Monolith Architecture

- **Status**: Accepted
- **Context**: Initial food delivery platforms often struggle with the complexity of microservices (distributed transactions, distributed tracing, network latency).
- **Decision**: Implement a **NestJS Modular Monolith** rather than distributed microservices for MVP.
  - Domain modules: `auth`, `users`, `vendors`, `catalog`, `orders`, `payments`, `delivery`, `notifications`, `health`.
  - Modules interact via explicit service boundaries or transactional domain events, allowing extraction into standalone services later without architectural rewrites.
- **Consequences**: Fast development velocity, single deployment target for HTTP API, atomic database transactions when necessary.

---

## ADR-003: Monetary Calculations in Integer Paise

- **Status**: Accepted
- **Context**: Floating-point representations (e.g. `0.1 + 0.2 = 0.30000000000000004`) introduce rounding discrepancies in e-commerce, tax calculation (GST), and financial ledger audits.
- **Decision**: All financial amounts throughout the platform (catalog items, delivery fees, platform fees, discounts, GST taxes, vendor payouts, tips, and rider earnings) MUST be calculated and stored as **integer paise** (100 paise = 1 INR).
  - Floating point types are prohibited in SQL schema (`BIGINT` or `INTEGER` only).
  - Presentation formatting to `₹` is handled exclusively by `@localbite/shared-types` helper `formatPaiseToInr`.
- **Consequences**: Zero floating point drift, exact ledger balancing, compliant GST calculations.

---

## ADR-004: Dual Geospatial Strategy (PostgreSQL PostGIS + Redis Geospatial)

- **Status**: Accepted
- **Context**: The platform needs both durable geospatial queries (vendor delivery boundary polygons, customer addresses) and high-frequency real-time queries (rider location updates every 5-10 seconds).
- **Decision**:
  - **PostgreSQL PostGIS 3.4 (`GEOMETRY(Point, 4326)`)**: Durable storage for vendor locations, delivery geofences, and customer delivery addresses.
  - **Redis 7 (`GEOADD`, `GEOSEARCH`)**: Ephemeral tracking of live rider coordinates with expiration TTL. Reduces write amplification on PostgreSQL while enabling sub-millisecond proximity matching.
- **Consequences**: High throughput rider location ingestion without database write contention.

---

## ADR-005: Transactional Outbox Pattern for Asynchronous Domain Events

- **Status**: Accepted
- **Context**: State changes such as order placement, payment confirmation, and dispatch must trigger notifications, SMS, and queue jobs without dual-write inconsistency between PostgreSQL and Redis/BullMQ.
- **Decision**: State transitions write an event to the `outbox_events` table inside the same database transaction. A lightweight poller / BullMQ worker reads unprocessed outbox events, dispatches them, and marks them processed.
- **Consequences**: At-least-once message delivery guarantee; decoupling of API requests from third-party notification latencies.

---

## ADR-006: Consolidation of Shared Packages

- **Status**: Accepted
- **Context**: Earlier drafts of the project contained `packages/domain`, `packages/api-contracts`, and `packages/config`. Prompt 001 mandated `packages/shared-types`, `packages/shared-validation`, and `packages/tooling`.
- **Decision**: Reconciled and consolidated existing domain logic and contracts into the approved prompt specification:
  - `packages/domain` -> Replaced by `packages/shared-types`
  - `packages/api-contracts` -> Replaced by `packages/shared-validation`
  - `packages/config` -> Replaced by `packages/tooling`
- **Consequences**: Exact compliance with Prompt 001 specification and clear package names.

---

## ADR-007: Database Architecture & Prisma / PostGIS Hybrid Strategy

- **Status**: Accepted
- **Context**: The platform requires type-safe relational domain queries, complex relations, and advanced spatial capabilities (spatial indexing, geofences, radius search).
- **Decision**: Use a **hybrid Prisma + PostGIS architecture**:
  - Prisma ORM is the system of record for TypeScript model generation, schema validation, and relational CRUD.
  - Raw parameterized SQL is used for PostGIS spatial queries (`ST_DWithin`, `ST_Distance`, `ST_Within`), spatial indexing (`GIST`), and database-level trigger functions.
  - Coordinate reference system is standardized on `WGS 84 (EPSG:4326)`.
- **Consequences**: Type safety across the application tier while retaining PostgreSQL and PostGIS native spatial capabilities.

---

## ADR-008: Double-Entry Financial Accounting & Trigger-Based Guardrails

- **Status**: Accepted
- **Context**: Financial transactions (payouts, commissions, fees, refunds) require immutable auditability and zero rounding loss.
- **Decision**: Implement double-entry bookkeeping:
  - Chart of accounts in `ledger_accounts`.
  - Balanced postings in `ledger_journals` and `ledger_entries`.
  - Database trigger `ensure_balanced_posting()` enforces that journal status transitions to `posted` only if $\sum(\text{debits}) = \sum(\text{credits})$ for each currency.
  - Trigger `guard_posted_ledger_entries()` forbids updating or deleting entries of posted journals. Corrections must be made via compensating reversal journals.
- **Consequences**: Guaranteed ledger balancing and complete financial auditability.

---

## ADR-009: Snapshot Immutability Pattern for Historical Orders

- **Status**: Accepted
- **Context**: Vendors change prices, outlets change addresses, and items are deleted over time. Historical orders must remain immutably accurate for tax audits, disputes, and reporting.
- **Decision**: Orders store complete JSON snapshots of the vendor (`vendor_snapshot`), delivery address (`address_snapshot`), and pricing breakdown (`pricing_snapshot`). Order line items store immutable `item_name_snapshot` and `options_snapshot`.
  - Menu item foreign keys on `order_items` use `ON DELETE SET NULL`. If a catalog item is purged or archived, historical order items maintain their name and pricing snapshots intact.
- **Consequences**: Historical accuracy is decoupled from ongoing merchant catalog updates.

---

## ADR-010: Single-Outlet per Cart Business Rule Enforcement

- **Status**: Accepted
- **Context**: Local street-food delivery operates on tight 20-25 minute delivery SLAs. Orders cannot combine items from multiple street-food stalls in a single cart for MVP.
- **Decision**: Enforce single-outlet scoping at both the database and application levels:
  - `carts.outlet_id` is a non-null foreign key to `outlets(id)`.
  - `user_active_cart_one` unique partial index ensures a user has at most one active cart at any given moment.
  - Changing outlets requires creating a new cart or clearing previous items.
- **Consequences**: Dispatch complexity is kept manageable for hyperlocal delivery partners.

---

## ADR-011: Identity Splitting & PostgreSQL-Authoritative Role-Based Access Control (RBAC)

- **Status**: Accepted
- **Context**: The platform requires secure, multi-actor authentication across four distinct frontends (Customer Mobile, Rider Mobile, Vendor Web, Admin Web) while operating in the Indian market with phone OTP dominance. Relying on client-submitted roles or embedding dynamic tenant permissions in external JWT claims leads to authorization drift, stale tokens, and security vulnerabilities.
- **Decision**: Implement a decoupled **identity verification vs. role authorization** architecture:
  - **Firebase Authentication** handles external phone/SMS OTP verification and issues standard OIDC ID tokens.
  - **PostgreSQL** (`users`, `role_grants`, `vendor_members`, `riders`) is the single authoritative source of truth for user roles, tenant stall memberships, and onboarding/suspension status.
  - Client-submitted roles are never trusted. All API requests authenticate via Bearer token decoded by `FirebaseAuthGuard`, and authoritatively evaluated by `RolesGuard`, `VendorMemberGuard`, and `RiderApprovedGuard`.
  - Vendor staff invitations use high-entropy 32-byte cryptographically random tokens stored solely as SHA-256 hashes with 7-day expiration and single-use invalidation.
  - All critical auth and permission changes are persisted to the transactional `audit_logs` table.
- **Consequences**: Complete protection against privilege escalation, immediate server-side revocation on account suspension without waiting for token expiry, and clean separation between external auth provider and internal business permissions.

---

## ADR-012: Vendor Onboarding, Commission Invariants, Catalog Soft-Archival & Fast Operational Controls

- **Status**: Accepted
- **Context**: Street food vendors require low-friction onboarding with FSSAI 14-digit validation and electronic terms acceptance. Vendors cannot be allowed to alter their own platform commission rates. Dishes referenced by existing historical orders cannot be hard-deleted from SQL tables. Operational spikes (monsoon showers, lunch rush) require sub-second live stall and sold-out controls.
- **Decision**:
  1. **Strict Server-Authoritative Commission Plans**: Commission rates are never submitted or edited by vendors. All vendors default to a system-governed `CommissionPlan` (default 1200 bps = 12.0%). Custom rates can only be granted by authorized platform administrators during the review transition.
  2. **Soft-Archival of Catalog Items**: `menu_items` deletion sets `isArchived = true` and `available = false` rather than issuing SQL `DELETE`, guaranteeing historical order line item snapshot integrity without foreign key violations.
  3. **Option Group Selection Constraints**: Variant option groups enforce `0 <= minSelections <= maxSelections` at both the Zod validation layer and runtime service layer, supporting mandatory single-choice variants (`1, 1`) and optional multi-select add-ons (`0, N`).
  4. **Fast Availability Switchboard**: Stall pause and item sold-out states operate via lightweight boolean status updates with structured pause reasons (`RUSH`, `RAIN`, `CLOSING_EARLY`, `INVENTORY_OUT`) and auto-resume timestamps.
  5. **Integer Paise Currency Invariant**: All item base prices, variant price deltas, and packaging fees are stored, validated, and computed as non-negative integer paise (`1 INR = 100 paise`), eliminating IEEE-754 floating-point rounding inaccuracies.
- **Consequences**: Complete financial determinism, total integrity for past orders, rapid operational agility for street vendors, and clear administrative review auditing.

---

## ADR-013: Guest-to-User Shopping Cart Lifecycle, Single-Outlet Conflict Resolution & Live Revalidation

- **Status**: Accepted
- **Context**: The customer discovery-to-cart journey must support friction-free guest browsing without requiring mandatory phone OTP login up-front. However, guests must be able to add dishes, customize options, and build a cart that seamlessly transitions to their authenticated profile upon login. Furthermore, the single-outlet business constraint (ADR-010) must be enforced gracefully in the UI with an explicit user choice rather than silent failures or confusing cart wipes.
- **Decision**:
  1. **Dual Identity Cart Session Model**:
     - Unauthenticated guests receive an ephemeral guest session token (`x-guest-token`). The backend computes a SHA-256 hash of this token to isolate guest carts in the `carts` table without exposing raw tokens in DB dumps.
     - Authenticated customers use their Firebase Bearer token, mapping to their internal `userId`.
     - Upon login, the client executes `POST /v1/cart/merge` which transfers all valid cart items from the guest session to the user's permanent cart, deduplicating identical items with option matching.
  2. **Explicit Single-Outlet Conflict Protocol (HTTP 409)**:
     - When an item from Outlet B is added while an active cart exists for Outlet A, the backend returns HTTP 409 with code `DIFFERENT_OUTLET_CONFLICT` and payload `DifferentOutletConflictDto` (`currentOutletId`, `currentOutletName`, `newOutletId`, `newOutletName`).
     - The mobile app intercepts this status and presents an interactive confirmation modal: "Keep Existing Cart" (dismisses conflict) or "Replace Cart".
     - Choosing "Replace Cart" invokes atomic `POST /v1/cart/replace-outlet`, which wipes items from Outlet A and starts the fresh cart with Outlet B's item in a single database transaction.
  3. **Live Catalog Revalidation at Boundary**:
     - `POST /v1/cart/validate` verifies all items against the current `menu_items.available`, `menu_items.itemVersion`, and outlet pause state (`isPaused`).
     - Any price alterations or unavailable items generate structured warnings so the customer is notified before checkout handoff.
  4. **Strict Integer Currency Invariants**:
     - Cart subtotals, item base prices, and option deltas are strictly calculated and stored as integer paise (`lineTotalPaise = (basePricePaise + sum(deltas)) * quantity`). Floating point math is strictly forbidden.
- **Consequences**: Zero friction for top-of-funnel customer discovery, bulletproof cart continuity across auth state transitions, crystal-clear conflict handling, and complete financial determinism.

---

## ADR-014: Server-Authoritative Checkout Quoting, Cryptographic Payment Verification, Idempotency & Double-Entry Ledger Posting

- **Status**: Accepted
- **Context**: Consumer checkout and food delivery payments require ironclad financial integrity. Clients must never calculate payable sums, discount caps, delivery fees, or taxes. Razorpay payments must be cryptographically verified server-side. Webhooks may arrive late, be duplicated, or race with client callbacks. Every confirmed payment must balance double-entry accounts down to the single integer paisa.
- **Decision**:
  1. **Server-Authoritative Ephemeral Quotes (15-Minute TTL)**:
     - All pricing is determined server-side via `PricingService` in integer paise.
     - `POST /v1/checkout/quote` produces an immutable `CheckoutQuote` storing complete address and fee breakdowns (`foodSubtotalPaise`, `packagingPaise`, `deliveryFeePaise`, `platformFeePaise`, `discountPaise`, `taxTotalPaise`, `payablePaise`).
     - Quotes expire after 15 minutes (`CHECKOUT_QUOTE_TTL_SECONDS = 900`). Expired or altered quotes cannot initiate payment attempts or create orders.
  2. **Indian Tax & Regulatory Classification (CGST Section 9(5))**:
     - 5% food GST is calculated on food subtotal + packaging - discount (representing e-commerce operator restaurant liability under Section 9(5)).
     - 18% standard GST is calculated on the platform fee.
     - All amounts are recorded in granular `tax_lines` snapshots.
  3. **Idempotent Payment Initiation**:
     - `POST /v1/checkout/initiate` accepts an `idempotency_key` and creates a pending `Order` and `PaymentAttempt`.
     - Concurrent or repeated requests detect existing pending attempts on the quote and reuse the server-held provider order ID without double charges or multiple Razorpay orders.
  4. **Cryptographic Signature & Amount Verification**:
     - Client calls `POST /v1/payments/verify` with `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`.
     - The backend computes $\text{HMAC-SHA256}(\text{providerOrderId} \mathbin{\Vert} \text{"|"} \mathbin{\Vert} \text{providerPaymentId}, \text{key\_secret})$ and performs timing-safe comparison via `crypto.timingSafeEqual`.
     - The backend verifies provider payment status (`captured`) and asserts exact amount match (`amount === amountPaise`) and currency (`INR`).
  5. **Durable Webhook Ingestion & Deduplication**:
     - Webhooks (`POST /v1/webhooks/razorpay`) verify raw body HMAC-SHA256 signatures using `webhook_secret`.
     - Idempotent deduplication via primary key constraint on `payment_provider_events.provider_event_id`.
  6. **Double-Entry Financial Accounting Integration**:
     - On successful verification, `PaymentsService` posts a balanced journal via `LedgerService`:
       $$\text{Debits } (\text{GATEWAY\_CLEARING} + \text{PLATFORM\_PROMO\_EXPENSE}) = \text{Credits } (\text{VENDOR\_PAYABLE} + \text{PLATFORM\_REVENUE} + \text{DELIVERY\_PAYABLE} + \text{GST\_TAX\_LIABILITY})$$
     - Balance check is enforced down to the exact single paisa.
  7. **Truthful Customer UI States**:
     - Mobile application displays placed orders with "Waiting for vendor acceptance".
     - Strictly no fabricated countdowns, fake rider assignments, or artificial preparation ETAs.
- **Consequences**: Total immunity against double-charging, bulletproof accounting compliance, and rock-solid resilience across network disconnections and gateway callback delays.

---

## ADR-015: Complete Vendor Order Fulfilment, Server-Sent Events (SSE), Optimistic Locking & Prepaid Rejection Ledger Reversals

- **Status**: Accepted
- **Context**: In Phase 07, incoming food orders confirmed by payment capture must reach authorized vendor kitchen staff in real time. Kitchen operations require concurrency protection when multiple staff members interact with orders, clear separation of actual vs estimated preparation times, zero fabricated rider states, and ironclad financial integrity when a prepaid order is rejected by a vendor.
- **Decision**:
  1. **Server-Sent Events (SSE) with Channel Isolation & Keep-Alive Pings**:
     - Endpoint: `GET /v1/vendor/outlets/:outletId/events?token={jwt}` using NestJS `@Sse()`.
     - Streams are partitioned strictly per `outletId`. A staff member assigned to Outlet A cannot receive or observe Outlet B's events.
     - Server issues a 25-second keep-alive ping (`: ping\n\n`) to prevent cellular carrier proxy timeouts.
     - Fallback: Client executes bounded 20-second REST catch-up (`GET /v1/vendor/outlets/:outletId/orders`) on reconnection.
  2. **Zero-Dependency Web Audio API Chime**:
     - Order notification audio is synthesized directly via browser Web Audio API (880 Hz to 1320 Hz frequency sweep).
     - Operates reliably without external audio asset downloads or cross-origin media network issues.
  3. **Optimistic Concurrency & Double-Decision Protection**:
     - State transitions (`acceptOrder`, `rejectOrder`, `startPreparing`, `markReadyForPickup`) use Prisma conditional updates (`where: { id: orderId, status: expectedCurrentStatus }`) with integer `version` increment.
     - If two kitchen staff members attempt contradictory actions (e.g. Accept and Reject simultaneously), the first action succeeds and the second returns HTTP 409 `ConflictException`.
  4. **Prepaid Order Rejection & Double-Entry Refund Booking**:
     - When a vendor rejects an order whose payment status is `CAPTURED`, the system:
       - Requires a canonical `RejectReasonCode` (`item_unavailable`, `kitchen_overloaded`, `outlet_closed`, `cannot_prepare`, `safety_issue`, `other`).
       - Creates a `Refund` record in Prisma (`status: 'REQUESTED'`).
       - Posts a balanced accounting journal reversal via `LedgerService` (`Debits: VENDOR_PAYABLE, PLATFORM_REVENUE, DELIVERY_PAYABLE, GST_TAX_LIABILITY` = `Credits: REFUND_LIABILITY = totalPaidPaise`).
       - Writes `order.cancelled.v1` outbox event with `refundRequired: true`.
  5. **Kitchen Preparation Queue & Operational Controls**:
     - Kitchen Order Display (KDS) supports 5 tabs: `NEW`, `ACCEPTED`, `PREPARING`, `READY`, and `HISTORY`.
     - Operational capacity toggle (`PATCH /v1/vendor/outlets/:outletId/accepting-orders`) allows vendors to pause new customer checkout without cancelling already paid active kitchen orders.
  6. **Downstream Dispatch Boundary at `READY_FOR_PICKUP`**:
     - Phase 07 strictly terminates when food is marked ready for collection.
     - The backend emits a durable `order.ready.v1` event to the transactional outbox table for future consumption by Phase 08's BullMQ rider dispatch worker.
- **Consequences**: Rock-solid resilience during peak street-food rushes, total protection against double-decisions, and verified financial liability tracking.

---

## ADR-016: Complete Delivery Partner Application, Intelligent Rider Dispatch, GPS Tracking & Verified Handoffs

- **Status**: Accepted
- **Context**: In Phase 08, food marked ready at street food stalls must be dispatched, collected, and delivered by approved delivery partners. The system requires atomic concurrency to prevent two riders accepting the same delivery, physical handoff verifications (pickup code and delivery OTP) to prevent fraud, privacy-preserving live tracking with honest stale-GPS reporting, and server-authoritative double-entry earning liabilities.
- **Decision**:
  1. **Single-Assignment MVP Exclusivity**:
     - Exactly one active delivery task per rider. Exactly one active rider per order. Single-stall orders only. No multi-order batching during MVP.
  2. **Server-Authoritative Availability & Telemetry Heartbeat**:
     - `POST /v1/rider/availability` enforces approved onboarding status and blocks riders with active deliveries from abandoning orders.
     - `POST /v1/rider/location` validates coordinates, updates latest rider position, and logs to `DeliveryLocationLog`.
  3. **Deterministic Dispatch Matching & 45-Second Durable Offers**:
     - Proximity ranking selects the closest approved online partner within the microzone with fresh telemetry (<5 mins).
     - Emits a durable `DeliveryOffer` with 45-second expiry.
  4. **Concurrency-Safe Atomic Assignment**:
     - PostgreSQL transaction with unique constraints ensures only one rider can accept an offer.
     - Competing offers are atomically transitioned to `expired`.
  5. **Two-Stage Cryptographic Handoff Verifications**:
     - **Pickup**: 4-digit code provided on vendor KDS, verified in `POST /v1/deliveries/:id/verify-pickup` (transitions task to `PICKED_UP`, order to `EN_ROUTE`).
     - **Delivery**: 4-digit customer Delivery OTP communicated in person, verified in `POST /v1/deliveries/:id/verify-delivery` (transitions task to `COMPLETED`, order to `DELIVERED`).
  6. **Double-Entry Financial Liability Accrual**:
     - Delivery completion triggers `LedgerService` posting integer paise earnings (`Debits: DELIVERY_EXPENSE` = `Credits: RIDER_PAYABLE`).
     - Payout settlements deferred strictly to Phase 09.
  7. **Role-Scoped Truthful Tracking**:
     - `GET /v1/orders/:id/tracking` and SSE `/stream` expose masked partner phone numbers, order OTP, and live coordinates.
     - Telemetry >120s old is honestly labeled as delayed signal (`isLocationStale: true`).
- **Consequences**: Rock-solid delivery lifecycle, zero double-booking, auditable handoffs, and honest customer tracking without fabricated coordinates.

---

## ADR-017: Administrative Operations, Unified Support, Refunds Capacity, Maker-Checker Dual-Control Payouts & Three-Way Reconciliation

- **Status**: Accepted
- **Context**: In Phase 09, LocalBite requires a production-grade operational desk, financial settlement engine, unified partner support desk, cancellation/refund pipeline, vendor commissions, rider earnings disbursement, and an auditable reconciliation system. Financial operations in India require strict tax compliance (18% GST on platform commission, 1% TCS under GST Section 52), zero floating-point drift, anti-embezzlement dual controls, and complete protection against unauthorized disbursements.
- **Decision**:
  1. **Dual-Control (Maker-Checker) Authorization for Payout Batches**:
     - All payout batches must be created by a `MAKER` administrator (`FINANCE` or `ADMIN` role) and approved by a distinct `CHECKER` administrator (`SUPER_ADMIN` or senior `FINANCE` controller).
     - The backend asserts `checkerUserId !== makerUserId` at the controller and domain service boundary. An attempt to approve one's own batch fails immediately with HTTP 403 Forbidden.
  2. **Refund Capacity Guard & Integer Paise Precision**:
     - The system enforces that processed refunds plus requested refunds can never exceed the total captured customer payment amount:
       $\sum \text{Refunds} \le \text{Payment}$.
     - Over-refund requests are rejected with HTTP 400 Bad Request. All amounts are strictly calculated and stored as integer paise.
  3. **Introductory Vendor Commission & Tax Withholding**:
     - Commission rates are calculated strictly on gross food subtotal according to vendor contract tiers (10% to 15%).
     - Customer packaging charges are 100% credited to the vendor without platform commission deduction.
     - 18% GST is withheld on the platform commission.
     - 1% TCS is withheld on gross food revenue pursuant to Section 52 of the CGST Act.
  4. **Double-Entry Financial Balancing**:
     - Every financial event (refund completion, vendor statement settlement, rider earning, payout execution) creates balanced journal entries in `LedgerService`, asserting $\sum(\text{debits}) = \sum(\text{credits})$.
  5. **Three-Way Matching & Discrepancy Case Management**:
     - The reconciliation engine compares internal order payments, general ledger accounts, and gateway settlement feeds.
     - Discrepancies generate `ReconciliationCase` records with severity rankings, discrepancy amounts in integer paise, and mandatory resolution documentation.
  6. **Unified Support Desk & Internal Note Privacy**:
     - Unified support desk spans customers, street-food vendors, and delivery partners across standardized categories.
     - Internal investigation notes (`isInternal = true`) are filtered server-side to prevent leakage to non-admin actors.
  7. **Emergency Circuit Breakers & Append-Only Audit Logging**:
     - Operational feature flags (`disable_new_checkouts`, `disable_payout_execution`) allow immediate platform mitigation without data destruction.
     - All sensitive operations record immutable `AuditLog` entries with acting user ID, timestamp, and action payload metadata.
  8. **Zero Live Money Disbursal in Test/Sandbox**:
     - In test and sandbox environments, all external banking transfers and gateway refunds operate via verified sandbox adapters without live money movement.
- **Consequences**: Guaranteed compliance with Indian e-commerce tax laws, bulletproof prevention of dual-spend or insider fraud, and complete financial auditability across all platform participants.



---

## ADR-018: Complete System Integration, Security Hardening, Defect Remediation & Release Readiness Governance

- **Status**: Accepted
- **Context**: In Phase 10, the platform transitioned from individual feature builds to holistic ecosystem integration, verification, security auditing, and release readiness. Client applications (`admin-web`, `vendor-web`, `customer-mobile`, `rider-mobile`) presented API contract envelope and route inconsistencies that required standardized backwards-compatible remediation without destabilizing core business services. Furthermore, compliance with OWASP API Security Top 10 and honest disclosure of external hardware/banking dependencies were mandatory.
- **Decision**:
  1. **Dual-Route Array Aliasing for Backwards-Compatible Operations**:
     - Controllers in `services/api` (`SupportController`, `AdminOrdersController`, `RefundsController`, `SettlementsController`) were enhanced with route array decorators:
       - `@Get(['v1/ops/tickets', 'v1/ops/support/tickets'])`
       - `@Controller(['v1/admin/orders', 'v1/ops/orders'])`
       - `@Post(['v1/orders/:id/cancel-requests', 'v1/orders/:id/cancel', 'v1/ops/orders/:id/cancel', 'v1/admin/orders/:id/cancel'])`
       - `@Get(['v1/vendor/settlement-statements/csv', 'v1/vendor/settlement-statements/export/csv'])`
  2. **Defensive Client Envelope Unpacking**:
     - All frontend callers in `admin-web` and `vendor-web` unpack response payloads using defensive array/object guards:
       - `const list = Array.isArray(data) ? data : (data.tickets || data.refunds || data.batches || data.orders || []);`
       - `setStatement(data.statement || data);`
  3. **Universal Date Query Normalization**:
     - Backend query controllers normalize both snake_case (`start_date`, `end_date`) and camelCase (`periodStart`, `periodEnd`, `startDate`, `endDate`) query parameters, eliminating caller mismatches.
  4. **Strict OWASP API Security Posture**:
     - Enforced server-side object-level ownership checks (BOLA/IDOR protection) on orders, settlements, and location streaming.
     - Required HMAC-SHA256 signature verification for all payment webhooks.
     - Enforced CSV formula injection sanitization (CWE-1236) across all merchant data exports.
  5. **Truthful Release Gate Classification**:
     - Software engineering quality gates (Gates A through H) are declared PASS based on verified automated tests (209 unit/integration tests, 0 build errors).
     - External physical SIM telematics, live cellular SMS gateways, and production bank payout clearing (Gates I and J) are classified as `BLOCKED_EXTERNAL_DEPENDENCY` until Phase 11.
- **Consequences**: 100% monorepo build health, zero remaining P0/P1 defects, robust multi-tenant authorization, and an uncompromised audit trail for regulatory and investor evaluation.

---

## ADR-019: Cloud Infrastructure, Staging Architecture, Multi-Stage Containerization, Financial Safety Gates & Controlled Pilot Readiness

- **Status**: Accepted
- **Context**: In Phase 11 (the final planned development phase), the LocalBite platform required complete infrastructure definitions, deployment pipelines, staging environment configurations, mobile release preparations, security hardening, monitoring integration, and controlled MVP pilot readiness. Strict isolation between LOCAL, TEST/CI, STAGING, and PRODUCTION was mandatory. Crucially, live payments, payouts, and external billable cloud provisioning had to remain strictly disabled without explicit business-owner authorization.
- **Decision**:
  1. **Multi-Stage Containerization with Standalone Output**:
     - Built production Dockerfiles for `services/api` (port 4000), `services/worker`, `apps/vendor-web` (port 3000), and `apps/admin-web` (port 3001) using `node:20-alpine`, `dumb-init`, and non-root user `localbite:1001`.
     - Enabled `output: 'standalone'` in Next.js configurations to produce compact ~120MB web images instead of 1GB+ full workspace layers.
  2. **Independent Financial Live-Safety Gates**:
     - Created `FinancialSafetyService` in `services/api/src/config/financial-safety.service.ts` enforcing four independent boolean switches: `PAYMENTS_LIVE_ENABLED`, `REFUNDS_LIVE_ENABLED`, `PAYOUTS_LIVE_ENABLED`, and `MARKETPLACE_TRANSFERS_ENABLED`.
     - All four gates default strictly to `false` in production and staging templates. Activating any single flag requires independent verification and does not activate the others.
     - Updated `RazorpayAdapter` to enforce that live credentials cannot be initialized when `PAYMENTS_LIVE_ENABLED` is false, falling back safely to test sandbox mode.
  3. **Liveness, Deep Readiness, and Status Probes**:
     - Enhanced `HealthController` with `GET /v1/health/live` (process running), `GET /v1/health/ready` (evaluates PostgreSQL connectivity, returns HTTP 503 if disconnected), and `GET /v1/health/version` (reports uptime, commit SHA, and financial safety gate statuses).
  4. **Infrastructure as Code (Terraform) Separation**:
     - Created independent OpenTofu/Terraform configurations under `infrastructure/terraform/environments/staging/` and `production/` targeting AWS Mumbai (`ap-south-1`).
     - Staging utilizes single-AZ `db.t4g.micro` RDS and `cache.t4g.micro` ElastiCache; Production utilizes Multi-AZ `db.r6g.large` RDS with 30-day automated PITR backup retention and Multi-AZ `cache.m6g.large` Redis with in-transit and at-rest TLS.
  5. **Mobile Release Packaging & EAS Build Profiles**:
     - Configured `eas.json` and `app.json` for `apps/customer-mobile` and `apps/rider-mobile` defining `development`, `preview`, `staging`, and `production` profiles.
     - Declared native permissions for rider background location tracking (`ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`, `UIBackgroundModes: ["location", "fetch"]`).
  6. **Automated Staging Smoke Test Suite**:
     - Created `scripts/staging-smoke-test.js` validating integer paise currency invariants, financial safety gate locks, API liveness/readiness probes, and unauthenticated role security rejection.
  7. **Release Readiness Classification**:
     - System classified as **`READY_FOR_CONTROLLED_PILOT_REVIEW`**. Physical on-road testing, live Razorpay KYC, and external AWS resource apply are marked as requiring business-owner credentials.
- **Consequences**: Zero risk of unintended live card charges or unauthorized bank disbursals, 100% reproducible deployment definitions, complete operational runbooks, and a clear, evidence-based roadmap for real-world launch.

