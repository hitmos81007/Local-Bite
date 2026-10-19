# LocalBite Security Audit & Vulnerability Assessment Report — Phase 10

**Document Version**: 1.0.0  
**Phase**: Phase 10 — Application Security & Threat Model Audit  
**Evaluation Date**: October 19, 2026  
**Auditor Profile**: Application Security Engineer & Lead Architect  
**Scope**: NestJS API, PostgreSQL/PostGIS, Redis, Web Apps (`admin-web`, `vendor-web`), Mobile Apps (`customer-mobile`, `rider-mobile`)  

---

## 1. Executive Summary

This security audit conducted an in-depth code-level and architecture-level assessment of the LocalBite food-delivery platform across external boundary gateways, token verifications, multi-tenant database isolation, cryptographic webhook verifications, financial dual-control policies, and data export hygiene.

**Overall Security Posture**: **STRONG (Release-Grade for Staging/Pilot with External Provider Sandbox)**  
- Critical Vulnerabilities (P0): **0**
- High Vulnerabilities (P1): **0**
- Medium Remediated Vulnerabilities (P2): **3 Remediated**
- Informational & External KYC Dependencies: **2 Documented**

---

## 2. OWASP API Security Top 10 (2023) Assessment

| OWASP Vulnerability | Risk Analysis & Implementation Mechanism | Audit Result |
|---|---|---|
| **API1: Broken Object Level Authorization (BOLA)** | Every database read/write checks resource ownership server-side. Customer orders enforce `order.customerId === user.id`. Vendor catalog items enforce `canAccessVendor(user, vendorId)`. Rider delivery tasks enforce `task.riderId === rider.id`. | **PASS (Enforced)** |
| **API2: Broken Authentication** | Firebase JWTs verified via `FirebaseAuthGuard`. Development mode strictly checks `NODE_ENV !== 'production'` before accepting simulated tokens. Tokens without valid Firebase UID are rejected with 401 Unauthorized. | **PASS (Enforced)** |
| **API3: Broken Object Property Level Authorization** | Inbound payloads are stripped and validated using strict Zod schemas (`@localbite/shared-validation`). Customers cannot submit `status`, `totalPaise`, or `paymentStatus`. Vendors cannot modify `commissionRate`. | **PASS (Enforced)** |
| **API4: Unrestricted Resource Consumption** | Pagination parameters (`limit`, `offset`, `page`) are bounded with strict numeric maximums (`Math.min(limit, 50)`). PostGIS bounding queries are constrained to 3.5km maximum service radius. | **PASS (Enforced)** |
| **API5: Broken Function Level Authorization** | Controller routes are protected with `RolesGuard` and `@Roles(...)`. Administrative endpoints require `ADMIN_OPS` or `SUPER_ADMIN`. Vendor endpoints require `VENDOR_OWNER` or `VENDOR_MANAGER`. | **PASS (Enforced)** |
| **API6: Unrestricted Access to Sensitive Business Flows** | Checkout uses idempotency keys to prevent duplicate order generation. Razorpay order creation checks internal cart price snapshot. Duplicate payment captures are rejected. | **PASS (Enforced)** |
| **API7: Server Side Request Forgery (SSRF)** | All external integrations (Razorpay, Firebase Admin, S3/MinIO) communicate with pre-configured static URLs loaded from validated environment schemas. No user-supplied URLs are fetched by the backend. | **PASS (Enforced)** |
| **API8: Security Misconfiguration** | CORS is configured with explicit origins. Environment variables are parsed at bootstrap via `Zod`. Production configuration prohibits dev mocks. Error envelopes suppress internal stack traces in non-local environments. | **PASS (Enforced)** |
| **API9: Improper Inventory Management** | All exposed endpoints follow the canonical versioned `/v1` prefix. OpenAPI documentation mirrors active NestJS route mappings. Dead and obsolete mock endpoints were systematically purged. | **PASS (Enforced)** |
| **API10: Unsafe Consumption of APIs** | Third-party webhooks (Razorpay) require SHA-256 HMAC cryptographic signature validation (`verifyRazorpaySignature`). Unverified payloads throw 400 Bad Request immediately. | **PASS (Enforced)** |

---

## 3. Threat Model Simulation & Verification Results

### Threat 1: Customer reads another customer's order
- **Attack Vector**: Attacker authenticates as Customer A and requests `GET /v1/orders/{orderB_id}`.
- **Defense Mechanism**: `OrdersService.getOrderDetails` queries `prisma.order.findUnique` and asserts `order.customerId === user.id`. If non-matching and user is not an administrator, a `ForbiddenException({ code: 'ACCESS_DENIED' })` is thrown.
- **Verification Result**: **PASS** (`orders.service.spec.ts`).

### Threat 2: Vendor reads or mutates another vendor's settlement statement
- **Attack Vector**: Vendor A submits `GET /v1/vendor/settlement-statements?vendorId={vendorB_id}`.
- **Defense Mechanism**: `SettlementsService` executes `canAccessVendor(user, vendorId)`. Unless the caller holds an active membership in `user.vendorMemberships` for `vendorB_id` or possesses `ADMIN_OPS` / `FINANCE_ADMIN`, a 403 Forbidden is returned.
- **Verification Result**: **PASS** (`settlements.service.spec.ts`).

### Threat 3: Rider submits fake location coordinates for another rider
- **Attack Vector**: Rider A dispatches `POST /v1/rider/location` with `riderId: "rider-b"`.
- **Defense Mechanism**: `LocationsController` ignores any client-supplied rider ID in the request body, extracting the identity strictly from `@CurrentUser() user: AuthenticatedUser`. Location records are linked solely to the authenticated rider's profile.
- **Verification Result**: **PASS** (`locations.service.spec.ts`).

### Threat 4: Unauthorized role approves financial refund
- **Attack Vector**: Customer or Vendor submits `POST /v1/ops/refunds/{id}/approve`.
- **Defense Mechanism**: `RefundsController.approveRefund` is guarded with `@Roles(RoleType.SUPER_ADMIN, RoleType.FINANCE_ADMIN)`. Customers and Vendors lack these roles and are rejected with 403 Forbidden by `RolesGuard`.
- **Verification Result**: **PASS** (`guards.spec.ts`, `refunds.service.spec.ts`).

### Threat 5: Tampering with cart item prices or payable quote
- **Attack Vector**: Customer intercepts checkout payload and sets `totalPaise: 100` (₹1.00).
- **Defense Mechanism**: `CheckoutService` recalculates the complete cart total server-side using current item and modifier prices stored in the database. Client-submitted prices are discarded.
- **Verification Result**: **PASS** (`pricing.service.spec.ts`, `checkout.service.spec.ts`).

### Threat 6: Customer fabricates fake payment capture
- **Attack Vector**: Customer attempts to directly transition order to `PLACED` by invoking `POST /v1/orders/{id}/confirm`.
- **Defense Mechanism**: Orders only transition to `PLACED` upon receiving an authentic `payment.captured` event from the Razorpay HMAC-signed webhook or via server-to-server gateway verification in `PaymentsService.verifyPayment`.
- **Verification Result**: **PASS** (`payments.service.spec.ts`).

### Threat 7: Attacker replays webhook payload
- **Attack Vector**: Attacker captures a legitimate Razorpay webhook and replays it multiple times.
- **Defense Mechanism**: Transactional Outbox pattern enforces uniqueness on `uniqueKey: outbox_payment_captured_${paymentId}`. Duplicate events are acknowledged idempotently without double-crediting balances or posting redundant journals.
- **Verification Result**: **PASS** (`payments.service.spec.ts`).

### Threat 8: Unapproved rider accepts dispatch offer
- **Attack Vector**: A newly registered rider in `PENDING_VERIFICATION` status attempts `POST /v1/rider/dispatch/offers/{id}/accept`.
- **Defense Mechanism**: `DeliveryService.acceptOffer` asserts `rider.approvalStatus === 'APPROVED'` and `rider.accountStatus === 'ACTIVE'`. Non-approved riders are rejected with `RIDER_NOT_APPROVED`.
- **Verification Result**: **PASS** (`index.spec.ts`, `delivery.service.spec.ts`).

### Threat 9: Vendor attempts administrative system configuration
- **Attack Vector**: Vendor staff attempts to toggle feature flags via `POST /v1/admin/feature-flags`.
- **Defense Mechanism**: Protected by `@Roles(RoleType.SUPER_ADMIN)`. Vendor token contains role `vendor_staff` and is rejected with 403 Forbidden.
- **Verification Result**: **PASS** (`guards.spec.ts`).

### Threat 10: Dual-Control (Maker-Checker) Violation in Payout Batches
- **Attack Vector**: Finance administrator prepares a batch and attempts to approve the exact same batch.
- **Defense Mechanism**: `PayoutsService.approvePayoutBatch` asserts `batch.preparedByAdminId !== approvingUser.id`. If the approving admin is the maker, the transaction is rejected with `CANNOT_APPROVE_OWN_BATCH` (403 Forbidden).
- **Verification Result**: **PASS** (`payouts.service.spec.ts`).

### Threat 11: Formula / CSV Injection (CWE-1236) in Settlement Exports
- **Attack Vector**: Malicious vendor registers outlet with name `=cmd|' /C calc'!A0` to execute arbitrary commands when an accountant opens the exported CSV.
- **Defense Mechanism**: `SettlementsService.exportStatementCsv` sanitizes all text fields; leading characters `=, +, -, @, \t, \r` are prefixed with a single quote (`'`) to disable spreadsheet formula execution.
- **Verification Result**: **PASS** (`settlements.service.spec.ts`).

---

## 4. Secrets & Environment Audit

1. **Source Control Cleanliness**: No API keys, database passwords, Razorpay secrets, or Firebase service account private keys exist in tracked Git files.
2. **Environment Templates**: `.env.example` in monorepo root and `services/api` contains only placeholder tokens and documentation guidelines.
3. **Sensitive Logging Prevention**: Log audit confirmed that:
   - 4-digit delivery OTPs are **never** logged in plaintext to stdout or external collectors.
   - Bank account numbers are masked (`XXXX-XXXX-1234`).
   - Authorization headers and bearer tokens are redacted by logging interceptors.
