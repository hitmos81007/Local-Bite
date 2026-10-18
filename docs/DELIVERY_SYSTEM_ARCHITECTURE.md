# LocalBite — Delivery System Architecture & Operations Specification

## 1. Overview & Operational Principles

The **LocalBite Delivery System** orchestrates hyper-local food deliveries from street-food outlets and small food trucks to residential and commercial customers within urban microzones (starting with Koramangala 5th Block, Bengaluru).

### Core Operational Rules
1. **MVP Single-Order Exclusivity**: Exactly one active delivery task per rider. Exactly one active rider per order. No multi-order batching during MVP.
2. **Server-Authoritative State**: Roster availability, candidate selection, offer generation, verification tokens, and completion transitions are authoritatively calculated and enforced by the NestJS backend.
3. **Integer Currency Integrity**: All driver compensation and liability accruals are calculated and booked in integer paise (100 paise = 1 INR) via `LedgerService`. Floating-point arithmetic is strictly prohibited.
4. **Physical Handoff Verifications**:
   - **Pickup Verification**: Requires a secure 4-digit code generated per handoff to confirm the correct food parcel is handed over at the outlet.
   - **Delivery Verification**: Requires a secure 4-digit customer Delivery OTP provided to the customer at order placement and submitted by the rider upon physical arrival at the customer's door.
5. **No Fabricated Telemetry**: Location updates, distances, durations, and ETA calculations are derived strictly from device-reported coordinates or provider-backed routing. Stale GPS updates (>2 minutes) are honestly exposed to customers as delayed signals rather than simulated animations.

---

## 2. Delivery Lifecycle State Machine

The delivery task obeys the following finite state machine:

```mermaid
stateDiagram-v2
    [*] --> SEARCHING: Order Ready / In Dispatch
    SEARCHING --> OFFERED: Candidate Rider Selected (45s Expiry)
    OFFERED --> SEARCHING: Offer Expired / Declined
    OFFERED --> ACCEPTED: Rider Accepts Offer (Atomic Tx)
    ACCEPTED --> ARRIVED_PICKUP: Rider at Outlet Stall
    ARRIVED_PICKUP --> PICKED_UP: 4-Digit Pickup Code Verified
    PICKED_UP --> ARRIVED_DROPOFF: Rider at Customer Address
    ARRIVED_DROPOFF --> COMPLETED: Customer 4-Digit OTP Verified
    COMPLETED --> [*]: Financial Earning Liability Accrued

    ACCEPTED --> CANCELLED: Pre-pickup Cancel / Issue
    ARRIVED_PICKUP --> CANCELLED: Stall Issue / Reassignment
    CANCELLED --> [*]
```

### State Definitions
| State | Trigger | Order Status Transition | Event Emitted |
|---|---|---|---|
| `SEARCHING` | Order marked ready / dispatch triggered | `READY_FOR_PICKUP` | `delivery.searching.v1` |
| `OFFERED` | Best eligible rider candidate identified | `READY_FOR_PICKUP` | `delivery.offer_created.v1` |
| `ACCEPTED` | Rider clicks "Accept Order" | `ACCEPTED` (Rider assigned) | `delivery.assigned.v1` |
| `ARRIVED_PICKUP` | Rider reaches outlet geofence / confirms arrival | `READY_FOR_PICKUP` | `delivery.rider_arrived_pickup.v1` |
| `PICKED_UP` | Vendor hands over parcel; 4-digit code entered | `EN_ROUTE` | `delivery.picked_up.v1` |
| `ARRIVED_DROPOFF`| Rider reaches customer address snapshot | `EN_ROUTE` | `delivery.rider_arrived_destination.v1` |
| `COMPLETED` | Customer provides 4-digit OTP; rider submits | `DELIVERED` | `delivery.delivered.v1` |
| `CANCELLED` | Administrative exception or safe pre-pickup cancel | `CANCELLED` | `delivery.exception.v1` |

---

## 3. Dispatch Candidate Selection & Scoring Engine

When an order enters dispatch, `DeliveryService.evaluateDispatchForOrder(orderId)` performs deterministic candidate filtering:

### Filtering Gates
1. **Onboarding Status**: Rider `onboardingStatus === 'APPROVED'`.
2. **Duty Availability**: Rider `available === true`.
3. **No Active Assignment**: Rider holds zero delivery tasks in status `ACCEPTED`, `ARRIVED_PICKUP`, `PICKED_UP`, or `ARRIVED_DROPOFF` (enforced by SQL query and unique database partial index).
4. **Microzone Geofencing**: Outlet coordinate must be within rider's operating zone (Koramangala 3.5 km radius).
5. **Telemetry Freshness**: Rider `lastLocationAt` must be within the last 5 minutes.
6. **No Prior Decline**: Rider has not previously declined or timed out on an active offer for this task.

### Proximity Scoring
Candidate ranking uses Haversine distance with provider-backed Google Maps fallback:
$$\text{Score} = \text{Distance}(\text{RiderLocation}, \text{OutletLocation})$$
The candidate with minimum distance is selected. A durable `DeliveryOffer` record is inserted with a 45-second server-authoritative expiration (`expiresAt = now + 45s`).

---

## 4. Concurrency-Safe Atomic Assignment

When multiple riders receive sequential offers or attempt concurrent accepts, double-booking is prevented using PostgreSQL transactions and row locking:

```typescript
await this.prisma.$transaction(async (tx) => {
  // 1. Lock rider profile and verify availability
  const rider = await tx.rider.findUnique({ where: { id: riderProfileId } });
  if (!rider.available) throw new ConflictException('Rider is not available');

  // 2. Verify offer validity and server expiration
  const offer = await tx.deliveryOffer.findUnique({ where: { id: offerId } });
  if (offer.status !== 'offered' || offer.expiresAt <= new Date()) {
    throw new ConflictException('Offer has expired or is no longer available');
  }

  // 3. Verify task is still unassigned
  if (offer.task.status !== 'OFFERED' && offer.task.status !== 'SEARCHING') {
    throw new ConflictException('Task already assigned to another partner');
  }

  // 4. Update task atomically
  await tx.deliveryTask.update({
    where: { id: offer.taskId },
    data: { riderId: rider.id, status: 'ACCEPTED', assignedAt: new Date() },
  });

  // 5. Expire competing offers for this task
  await tx.deliveryOffer.updateMany({
    where: { taskId: offer.taskId, id: { not: offer.id }, status: 'offered' },
    data: { status: 'expired' },
  });
});
```

---

## 5. Physical Handoff Verification Mechanisms

### Pickup Verification (Vendor $\to$ Rider)
- **Token Generation**: Upon task creation, a cryptographically secure 4-digit numeric code (`pickupCode`, e.g., `"4819"`) is generated.
- **Verification Rule**: The rider presents their identity to the vendor; the vendor reads the 4-digit pickup code displayed on their Kitchen Order Display (KDS); the rider enters this code into the mobile app (`POST /v1/deliveries/:id/verify-pickup`).
- **Attempt Rate-Limiting**: The backend limits failed attempts to 5. After 5 failed attempts, the handoff locks and requires operator intervention.
- **State Change**: Task moves to `PICKED_UP`; order status moves to `EN_ROUTE`.

### Dropoff Delivery Verification (Rider $\to$ Customer)
- **Token Generation**: Upon order confirmation, a secure 4-digit Delivery OTP (`dropoffCode`, e.g., `"7291"`) is generated and stored in `delivery_tasks`.
- **Customer Confidentiality**: The code is exposed *only* to the authenticated customer through `GET /v1/orders/:id/tracking`. It is never returned in rider payloads or logged in plain text.
- **Verification Rule**: The customer physically inspects their food parcel and communicates the 4-digit OTP to the rider. The rider enters the code in `POST /v1/deliveries/:id/verify-delivery`.
- **Completion & Ledger Accrual**:
  - Task transitions to `COMPLETED`; order status transitions to `DELIVERED`.
  - Double-entry accounting journal is booked via `LedgerService` crediting `rider_payable` and debiting `delivery_expense` in exact integer paise.

---

## 6. Operational Reassignment & Exception Handling

If a partner experiences a breakdown or emergency:
1. **Rider Issue Reporting**: The rider submits an issue (`POST /v1/deliveries/:id/report-issue`) choosing from canonical categories (`vehicle_breakdown`, `customer_unreachable`, `wrong_address`, `damaged_package`, `outlet_closed`, `other`).
2. **Operational Console**: Admins monitor issues in `apps/admin-web/src/app/dispatch`.
3. **Safe Reassignment**: An authorized operator clicks "Reassign", selects an active approved idle partner, and specifies an administrative reason (`POST /v1/admin/deliveries/:id/reassign`).
4. **Audit Trail**: The previous rider's assignment is revoked, the new rider receives the task atomically, and an immutable audit entry is written.
