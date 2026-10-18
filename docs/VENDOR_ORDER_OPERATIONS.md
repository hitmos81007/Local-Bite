# LocalBite — Vendor Order Operations, Fulfilment & Kitchen Lifecycle Specification

**Phase**: 07 — Complete Vendor Order Management, Real-Time Notifications, Order Acceptance, Food Preparation & Pickup-Ready Operations  
**Architecture Reference**: `LocalFood_Delivery_Blueprint/02_TRD_Architecture.md`, `03_App_Flows.md`, `04_UI_UX_Design_Brief.md`  
**Status**: Authoritative & Production-Grade

---

## 1. Executive Summary & Operational Scope

This document specifies the vendor-side order fulfilment lifecycle for LocalBite, built for India's high-density urban street-food ecosystem (chaat stalls, momo hubs, roll counters, chai points, dhabas).

### Strict Phase 07 Boundaries:
- **Starts at**: Confirmed customer payment capture (`paymentStatus === 'CAPTURED'`, order status `PLACED`).
- **Ends at**: Food fully cooked and packaged (`READY_FOR_PICKUP`), with a durable transactional outbox event published for future rider dispatch.
- **Explicit Exclusions**: Strictly **no** rider assignment, proximity dispatch algorithms, rider GPS tracking, pickup confirmation OTPs, live transit tracking, or delivery completion (deferred to Phase 08).
- **Financial Integrity**: All financial calculations are conducted in **integer paise** ($1\text{ INR} = 100\text{ paise}$). Vendor rejection of prepaid orders initiates a balanced double-entry accounting reversal booking a refund liability; live external money movement is strictly protected by authorized financial controls.

---

## 2. Order Fulfilment Lifecycle & State Machine

```mermaid
stateDiagram-v2
    [*] --> PLACED: Verified Payment Captured (Phase 06)
    
    state "Phase 07 Vendor Kitchen Fulfilment" as Kitchen {
        PLACED --> ACCEPTED: Vendor Accepts (with Prep Estimate)
        PLACED --> CANCELLED: Vendor Rejects (Reason Code Required)
        ACCEPTED --> PREPARING: Cooking Commenced
        PREPARING --> READY_FOR_PICKUP: Food Cooked & Packed
    }
    
    CANCELLED --> [*]: Refund Liability Booked
    READY_FOR_PICKUP --> [*]: Handoff to Phase 08 Rider Dispatch
```

### State Definitions & Semantics

| State | Prisma Status | Triggering Action | Backend Invariants | Customer UI Description |
| :--- | :--- | :--- | :--- | :--- |
| `PLACED` | `PLACED` | Payment captured & verified | `paymentStatus === 'CAPTURED'`, durable event `order.placed.v1` emitted | "Order Sent to Kitchen — Waiting for stall to accept" |
| `ACCEPTED` | `ACCEPTED` | Vendor confirms capacity & estimate | `estimatedPrepMinutes` recorded (10–45m), `acceptedAt` timestamp set | "Restaurant Accepted Your Order — Estimated cooking: ~X mins" |
| `CANCELLED` | `CANCELLED` | Vendor rejects or cancels | `rejectionReason` stored, `Refund` record created (`REQUESTED`), balanced ledger reversal posted | "Order Cancelled by Restaurant — Full refund queued to your payment source" |
| `PREPARING` | `PREPARING` | Vendor starts cooking | Chef actively prepares food, `OrderStatusEvent` logged | "Food is Being Cooked — Chef is actively preparing your fresh dishes" |
| `READY_FOR_PICKUP` | `READY_FOR_PICKUP` | Food cooked, packed & labeled | `readyAt` timestamp set, durable outbox event `order.ready.v1` written for Phase 08 dispatch | "Food is Ready & Packed — Waiting for delivery partner pickup" |

---

## 3. Concurrency Protection & Idempotency

Street food kitchens are chaotic environments where multiple staff members may access the dashboard from different devices (e.g., tablet at cashier, smartphone at prep counter).

### 1. Database-Level Conditional Updates
All state transitions enforce optimistic concurrency via status matching and integer version increments:
```typescript
const updated = await prisma.order.updateMany({
  where: {
    id: orderId,
    status: OrderStatus.PLACED, // Atomic precondition
  },
  data: {
    status: OrderStatus.ACCEPTED,
    version: { increment: 1 },
    acceptedAt: new Date(),
    estimatedPrepMinutes: prepMinutes,
  },
});

if (updated.count === 0) {
  // Check if already in target state (idempotency) or conflicting state
  const current = await prisma.order.findUnique({ where: { id: orderId } });
  if (current?.status === OrderStatus.ACCEPTED) return current; // Safe idempotent replay
  throw new ConflictException('Order is no longer in PLACED state (concurrent decision taken)');
}
```

### 2. Double-Decision Conflict Resolution
If Staff A taps **Accept** while Staff B taps **Reject** within milliseconds:
- The first database transaction locks and mutates the status from `PLACED` to `ACCEPTED`.
- The second transaction finds `status: 'PLACED'` condition unfulfilled (`count === 0`).
- The backend throws an HTTP 409 `ConflictException`, preventing contradictory simultaneous decisions.

---

## 4. Financial Integrity on Vendor Rejection

When a vendor rejects an order that was prepaid by the customer:
1. **Never Silently Drop**: The order must never be deleted or marked as an unhandled failure.
2. **Mandatory Reason Code**: Staff must select a valid `RejectReasonCode`:
   - `item_unavailable`: Ingredient or core dish stock exhausted.
   - `kitchen_overloaded`: Rush hour capacity exceeded.
   - `outlet_closed`: Early stall closure or power/gas disruption.
   - `cannot_prepare`: Customer cooking request/allergen cannot be honored.
   - `safety_issue`: Hygiene, weather, or operational safety concern.
   - `other`: Freeform explanation required.
3. **Prisma Refund Record Creation**:
   ```typescript
   await prisma.refund.create({
     data: {
       orderId: order.id,
       paymentAttemptId: order.paymentAttempt?.id,
       amountPaise: order.totalPaise,
       reason: `Vendor rejection: ${reasonText}`,
       status: RefundStatus.REQUESTED, // Awaiting banking settlement batch
     },
   });
   ```
4. **Double-Entry Ledger Reversal**:
   `LedgerService` atomically records a balanced accounting journal:
   - **Debits** (reversing provisional credits):
     - `VENDOR_PAYABLE`: `order.vendorEarningsPaise`
     - `PLATFORM_REVENUE`: `order.commissionPaise + order.platformFeePaise`
     - `DELIVERY_PAYABLE`: `order.deliveryFeePaise`
     - `GST_TAX_LIABILITY`: `order.taxTotalPaise`
   - **Credits** (booking customer refund liability):
     - `REFUND_LIABILITY`: `order.totalPaise`
   - Balance Assertion: $\sum \text{Debits} \equiv \sum \text{Credits} \equiv \text{order.totalPaise}$.
5. **Durable Outbox Event**:
   Event `order.cancelled.v1` is written to `transactional_outbox` with payload:
   ```json
   {
     "orderId": "...",
     "outletId": "...",
     "refundRequired": true,
     "amountPaise": 24500,
     "reasonCode": "kitchen_overloaded"
   }
   ```

---

## 5. Real-Time Architecture & Event Delivery

### Transport Mechanism: Server-Sent Events (SSE)
- **Endpoint**: `GET /v1/vendor/outlets/:outletId/events?token={firebase_token}`
- **Channel Isolation**: RxJS Subject room scoped strictly to `outletId`. Staff assigned to Outlet A cannot subscribe to Outlet B's event stream.
- **Keep-Alive Pings**: Server issues a heartbeat ping every 25 seconds (`: ping\n\n`) to prevent aggressive mobile carrier proxy disconnects.
- **Audio Chime**: Synthetic dual-tone chime (880 Hz $\to$ 1320 Hz) generated via Web Audio API. Zero external MP3 asset network dependencies.
- **Visual Pulse**: Sticky notification banner pulsing amber/red until acknowledged by staff.
- **REST Catch-Up Fallback**: If SSE disconnects or browser tab enters background sleep, client executes a bounded 20-second REST poll (`fetchOutletOrders`) on reconnect.

---

## 6. Preparation Queue & Operational Controls

### 1. Kitchen Order Display (KDS) Tabs
The vendor web application (`apps/vendor-web/src/app/dashboard/orders`) organizes the active service period into 5 focused tabs:
1. **NEW ORDERS**: Orders awaiting vendor accept/reject decision. Features elapsed time badge and primary Accept / Reject buttons.
2. **ACCEPTED**: Confirmed orders with preparation countdown based on accepted estimate.
3. **PREPARING**: Active cooking line. Action: "Mark Ready for Pickup".
4. **READY FOR PICKUP**: Food cooked, packed, and awaiting rider collection.
5. **ORDER HISTORY**: Historical records filtered by date, status, and reference search.

### 2. Operational Capacity Controls (Kitchen Pause)
Vendors can temporarily throttle demand without closing their business permanently:
- **Action**: `PATCH /v1/vendor/outlets/:outletId/accepting-orders` with `{ isPaused: true, pauseReason: "Kitchen rush / High order volume" }`.
- **Effect**: Immediately prevents customers from creating new checkout quotes for this stall.
- **Preservation**: All previously placed and paid orders remain active in the kitchen queue.

---

## 7. No-Response Escalation & Admin Monitoring

### Operational Exception Detection
Backend analytics service (`AdminOrdersController`) identifies orders exceeding SLA thresholds:
1. **Unaccepted Overdue (>5 mins)**: Orders confirmed as `PLACED` where the vendor has not responded within 5 minutes. Displayed on Admin Operations Board for telephone escalation.
2. **Long Preparation (>45 mins)**: Orders remaining in `PREPARING` for over 45 minutes, flagging possible kitchen stall or forgotten status transition.
3. **Rejected Prepaid Liabilities**: Orders cancelled with captured payments, providing operations staff visibility into pending customer refund batches.

---

## 8. Customer Status Synchronization

Customer mobile application (`apps/customer-mobile/src/screens/OrderDetailsScreen.tsx`) displays the identical authoritative backend lifecycle:
- **Visual Stepper**: 4-step progress tracker (`Placed` $\to$ `Accepted` $\to$ `Cooking` $\to$ `Ready`).
- **Prep Time Callout**: Directly reflects the vendor's confirmed estimate (`order.estimatedPrepMinutes`).
- **Auto-Polling**: Automatically syncs every 12 seconds while in active states (`PLACED`, `ACCEPTED`, `PREPARING`, `READY_FOR_PICKUP`).
- **Manual Refresh**: Interactive "⟳ Refresh" header action.
- **Honest Delivery Messaging**: Explicitly states: *"Delivery Dispatch Note: Rider matching & live GPS routing become active in Phase 08 once food preparation reaches READY_FOR_PICKUP."*

---

## 9. Downstream Event Contract for Phase 08

When food preparation reaches completion, `markReadyForPickup` publishes the authoritative handoff event to the transactional outbox:

```json
{
  "eventId": "evt_01J9...",
  "eventType": "order.ready.v1",
  "aggregateType": "ORDER",
  "aggregateId": "ord_9182...",
  "payload": {
    "orderId": "ord_9182...",
    "publicOrderNo": "LB-7821-44",
    "outletId": "out_01J...",
    "outletName": "Old Famous Paratha Corner",
    "outletCoordinates": {
      "latitude": 28.6562,
      "longitude": 77.2310
    },
    "deliveryAddress": {
      "latitude": 28.6610,
      "longitude": 77.2395,
      "fullAddress": "Flat 302, Chandni Chowk, Delhi 110006"
    },
    "readyAt": "2026-10-12T16:15:00.000Z",
    "foodSubtotalPaise": 22000,
    "packagingPaise": 2000,
    "itemsCount": 3
  }
}
```

Phase 08's BullMQ dispatch consumer will listen for `order.ready.v1` and initiate proximity-based rider candidate searches within the outlet's geospatial radius.
