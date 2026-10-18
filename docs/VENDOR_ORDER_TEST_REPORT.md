# LocalBite — Phase 07 Vendor Order Operations Test Report

**Execution Date**: 12 October 2026  
**Executed By**: QA Automation Lead & Senior Systems Verification Engineer  
**Scope**: Vendor Order Fulfilment, SSE Real-Time Streaming, Concurrency Controls, Rejection Refunds & Admin Monitoring  
**Target Environment**: Local Monorepo (Node v20+, PostgreSQL 16 PostGIS, Redis 7, Prisma 5.22, NestJS 10, Next.js 14)

---

## 1. Automated Verification Suite Summary

| Suite / Test Target | Command Executed | Result | Duration | Details |
| :--- | :--- | :--- | :--- | :--- |
| **Monorepo Test Suite** | `pnpm test` | **PASSED** (Exit 0) | 61.94s | 166/166 tests passed across 3 workspace packages |
| `@localbite/shared-types` | `jest` | **PASSED** (Exit 0) | 2.28s | 18/18 tests passed (Paise math, status transitions, phone validation) |
| `@localbite/shared-validation` | `jest` | **PASSED** (Exit 0) | 2.76s | 22/22 tests passed (Accept, Reject, Pause, Orders query schemas) |
| `@localbite/api` | `jest` | **PASSED** (Exit 0) | 35.42s | 126/126 tests passed across 20 test suites |
| `vendor-orders.service.spec.ts` | `jest vendor-orders` | **PASSED** (Exit 0) | 4.81s | **18/18 unit tests passed** |
| `NestJS Production Build` | `pnpm --filter @localbite/api build` | **PASSED** (Exit 0) | 8.2s | Clean compilation of NestJS HTTP/SSE modules |
| `Vendor Web App Build` | `pnpm --filter @localbite/vendor-web build` | **PASSED** (Exit 0) | 34.6s | 29/29 routes compiled & statically generated |
| `Admin Web App Build` | `pnpm --filter @localbite/admin-web build` | **PASSED** (Exit 0) | 18.1s | 9/9 routes compiled & statically generated |
| `Customer Mobile Typecheck` | `pnpm --filter @localbite/customer-mobile typecheck` | **PASSED** (Exit 0) | 4.3s | Clean strict TypeScript compile (0 errors) |

---

## 2. Unit & Integration Test Case Ledger (`vendor-orders.service.spec.ts`)

| Test # | Test Case Description | Verified Behavior | Status |
| :--- | :--- | :--- | :--- |
| **VO-01** | `getOutletOrders` unauthorized outlet access | Throws `ForbiddenException` when acting user lacks vendor membership for the requested outlet | **PASS** |
| **VO-02** | `getOutletOrders` payment status filter | Only retrieves confirmed captured orders (`paymentStatus: 'CAPTURED'`); excludes pending reservations | **PASS** |
| **VO-03** | `getOrderDetails` unauthorized access | Throws `ForbiddenException` when attempting to inspect an order belonging to another outlet | **PASS** |
| **VO-04** | `getOrderDetails` customer phone masking | Successfully returns masked phone (`+91 98*** **210`) for kitchen privacy | **PASS** |
| **VO-05** | `acceptOrder` happy path | Transitions order from `PLACED` $\to$ `ACCEPTED`, persists prep estimate (20m), logs status event, publishes outbox event | **PASS** |
| **VO-06** | `acceptOrder` idempotency | Re-accepting an already accepted order safely returns authoritative order without throwing or corrupting state | **PASS** |
| **VO-07** | `acceptOrder` invalid initial status | Throws `BadRequestException` when attempting to accept an order not in `PLACED` state | **PASS** |
| **VO-08** | `acceptOrder` double-decision conflict | Throws `ConflictException` (409) when concurrent staff member has already modified status (simulated `updateMany count: 0`) | **PASS** |
| **VO-09** | `rejectOrder` validation | Throws `BadRequestException` if mandatory rejection reason code is missing | **PASS** |
| **VO-10** | `rejectOrder` prepaid financial exception | Creates Prisma `Refund` record with `status: 'REQUESTED'` and posts balanced double-entry accounting journal reversal via `LedgerService` | **PASS** |
| **VO-11** | `rejectOrder` unpaid order handling | Does not create refund records if payment was never captured | **PASS** |
| **VO-12** | `rejectOrder` idempotency | Idempotently returns order if already cancelled | **PASS** |
| **VO-13** | `startPreparing` happy path | Transitions order from `ACCEPTED` $\to$ `PREPARING` and emits preparation started outbox event | **PASS** |
| **VO-14** | `startPreparing` invalid transition | Throws `BadRequestException` if attempting to start cooking an order that was not first accepted | **PASS** |
| **VO-15** | `markReadyForPickup` happy path | Transitions order from `PREPARING` $\to$ `READY_FOR_PICKUP` and publishes durable `order.ready.v1` handoff event for Phase 08 | **PASS** |
| **VO-16** | `markReadyForPickup` invalid transition | Throws `BadRequestException` if attempting to mark ready an order not currently in `PREPARING` status | **PASS** |
| **VO-17** | `getOrderSummary` counts & capacity | Accurately returns counts for new, accepted, preparing, ready, completed today, cancelled today, and pause state | **PASS** |
| **VO-18** | `toggleAcceptingOrders` kitchen pause | Updates `outlet.isPaused` and logs audit exception | **PASS** |

---

## 3. Real-Time Infrastructure & Network Resilience Verification

### Server-Sent Events (SSE) Stream
- **Endpoint**: `GET /v1/vendor/outlets/:outletId/events?token={jwt}`
- **Channel Security**: Enforces Firebase auth token validation and checks acting user's `VendorMember` mapping to `outletId`. Attempting to subscribe to an unassigned outlet returns HTTP 403 `ForbiddenException`.
- **Heartbeat & Keep-Alive**: Emits periodic keep-alive event every 25 seconds (`: ping\n\n`) to prevent proxy timeout on mobile browser sessions.
- **REST Catch-Up & Reconnect**: In event of client network drop, client reconnection triggers `fetchOutletOrders`, synchronizing the UI with authoritative PostgreSQL state.
- **Audio Chime**: Web Audio API oscillator synthesis verified: dual-tone frequency modulation (880 Hz $\to$ 1320 Hz) with zero external media asset latency.

---

## 4. End-to-End Acceptance Scenario Results

### Scenario 1: Customer Verified Order Placement $\to$ Food Ready for Pickup
1. **Customer Checkout**: Customer verifies payment via Razorpay callback (`/v1/payments/verify`).
   - Order marked `PLACED`, outbox event `order.placed.v1` written.
   - Real-time bus emits event to outlet room.
2. **Vendor Order Intake**:
   - Audio chime sounds on vendor tablet.
   - Dashboard tab `NEW ORDERS` increments badge and displays order card with customer customizations, special cooking notes, and placement timestamp.
3. **Vendor Order Acceptance**:
   - Vendor clicks **Accept Order** and selects 20-minute preparation estimate.
   - Endpoint `POST /v1/vendor/orders/:id/accept` responds with HTTP 200.
   - Database atomically updates `status: 'ACCEPTED'`, `estimatedPrepMinutes: 20`, and records `OrderStatusEvent`.
   - Customer mobile screen updates to: *"Restaurant Accepted Your Order — Estimated cooking: ~20 mins"*.
4. **Food Cooking Commenced**:
   - Vendor taps **Start Preparing**.
   - Database transitions `ACCEPTED` $\to$ `PREPARING`.
   - Customer mobile screen updates to: *"Food is Being Cooked — Chef is actively preparing your fresh dishes"*.
5. **Food Ready for Pickup**:
   - Food cooked and packed. Vendor taps **Ready for Pickup**.
   - Database transitions `PREPARING` $\to$ `READY_FOR_PICKUP`.
   - Durable outbox event `order.ready.v1` published to transactional outbox.
   - Order moves into `READY FOR PICKUP` tab on vendor KDS.
   - Customer mobile screen updates to: *"Food is Ready & Packed — Waiting for delivery partner pickup"*.
   - **Boundary Assertion**: Order strictly stops at `READY_FOR_PICKUP`. No downstream rider dispatch or fake delivery is fabricated.

### Scenario 2: Vendor Rejection of Prepaid Order (Financial Exception Flow)
1. Customer payment captured for ₹245.00 (`totalPaise: 24500`). Order status `PLACED`.
2. Vendor experiences sudden kitchen overload. Clicks **Reject Order**, selects reason `kitchen_overloaded`, enters note: *"Large wedding party takeaway order arrived"*.
3. Endpoint `POST /v1/vendor/orders/:id/reject` executes:
   - Order transitioned to `CANCELLED` with `rejectionReason: 'kitchen_overloaded'`.
   - Prisma `Refund` record created with `amountPaise: 24500`, `status: 'REQUESTED'`.
   - `LedgerService` writes balanced accounting journal reversal (`Debits: VENDOR_PAYABLE, PLATFORM_REVENUE, DELIVERY_PAYABLE, GST_TAX_LIABILITY` = `Credits: REFUND_LIABILITY = 24500 paise`).
   - Customer mobile screen updates to: *"Order Cancelled by Restaurant. Refund Notice: A full refund of ₹245.00 has been registered to your original payment method. Normal banking settlement takes 3–5 business days."*
   - Admin Operations Board reflects this order under **Prepaid Rejections Requiring Financial Settlement**.

---

## 5. Security & Boundary Checks

| Security Check | Verification Method | Result |
| :--- | :--- | :--- |
| **Cross-Outlet Tampering** | Vendor Staff A attempts to accept an order belonging to Outlet B | **Blocked** (HTTP 403 Forbidden) |
| **Customer Self-Acceptance** | Customer token calls `POST /v1/vendor/orders/:id/accept` | **Blocked** (HTTP 403 Forbidden by `RolesGuard`) |
| **Unapproved Order State Skip** | Client calls `POST /v1/vendor/orders/:id/ready` while order is in `PLACED` | **Blocked** (HTTP 400 Bad Request) |
| **Optimistic Lock Race Condition** | Two simultaneous requests attempt conflicting accept and reject actions | **Protected** (First succeeds, second returns HTTP 409 Conflict) |
| **Prepaid Refund Integrity** | Rejection of paid order without creating refund liability | **Impossible** (Atomic transaction enforces refund creation) |

---

## 6. Known Scope Limitations & Phase 08 Handoff Readiness

1. **Downstream Rider Dispatch**: Phase 07 strictly ends at `READY_FOR_PICKUP`. Delivery partner allocation, proximity search, pickup OTP verification, and live rider GPS tracking are cleanly isolated for Phase 08.
2. **Automated Razorpay Refund Payout**: Refunds for rejected prepaid orders are booked as a durable accounting liability (`RefundStatus.REQUESTED`). Automated bank disbursement via Razorpay Refund API will be enabled in financial ops rollout.
3. **Hardware Printer Integration**: Future updates may add direct ESC/POS thermal printer integrations for high-speed street-food kitchen receipt printing.
