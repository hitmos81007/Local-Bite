# LocalBite — Order Lifecycle & State Machine Specification (Phase 06 & Phase 07)

This document specifies the canonical order lifecycle, finite state machine transitions, actor permissions, immutable snapshot guarantees, and downstream handoff boundaries for LocalBite.

---

## 1. Canonical Finite State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: Checkout Initiated
    PENDING_PAYMENT --> PAYMENT_VERIFICATION_PENDING: Payment Callback Received
    PENDING_PAYMENT --> PAYMENT_EXPIRED: 15-Min Quote TTL Expired
    PENDING_PAYMENT --> PAYMENT_FAILED: Payment Declined
    PAYMENT_VERIFICATION_PENDING --> PLACED: Signature & Capture Verified
    PAYMENT_VERIFICATION_PENDING --> PAYMENT_EXCEPTION_REQUIRES_REVIEW: Verification / Outlet Anomaly

    state "Phase 07 Vendor Kitchen Fulfilment (Complete)" as Kitchen {
        PLACED --> ACCEPTED: Vendor Confirms Order (Prep Estimate 10–45m)
        PLACED --> CANCELLED: Vendor Rejects (Reason Code Required)
        ACCEPTED --> PREPARING: Kitchen Starts Cooking
        PREPARING --> READY_FOR_PICKUP: Food Cooked & Packed
    }

    state "Phase 08 Dispatch & Delivery (Next Scope)" as Delivery {
        READY_FOR_PICKUP --> PICKED_UP: Rider Collects Food
        PICKED_UP --> EN_ROUTE: Rider Out for Delivery
        EN_ROUTE --> DELIVERED: Customer Receives Order (OTP Verified)
        EN_ROUTE --> DELIVERY_FAILED: Rider Delivery Problem
    }
```

---

## 2. Order States Ledger

| State | Prisma Enum Value | Description | Phase |
| :--- | :--- | :--- | :--- |
| `PENDING_PAYMENT` | `PENDING_PAYMENT` | Order reservation created alongside Razorpay payment attempt. Not visible in confirmed customer order history. | Phase 06 |
| `PAYMENT_VERIFICATION_PENDING` | `PAYMENT_VERIFICATION_PENDING` | Payment response received; awaiting cryptographic signature and provider capture verification. | Phase 06 |
| `PLACED` | `PLACED` | Payment captured and verified. Order officially confirmed. Emits `order.placed.v1`. | Phase 06 |
| `PAYMENT_FAILED` | `PAYMENT_FAILED` | Payment declined by bank or invalid signature provided. Order cannot proceed. | Phase 06 |
| `PAYMENT_EXPIRED` | `PAYMENT_EXPIRED` | Customer abandoned payment session and quote TTL passed. | Phase 06 |
| `PAYMENT_EXCEPTION_REQUIRES_REVIEW` | `PAYMENT_EXCEPTION_REQUIRES_REVIEW` | Edge case: payment captured but outlet became unserviceable before finalization. Flagged for operational review/refund. | Phase 06 |
| `ACCEPTED` | `ACCEPTED` | Vendor confirms order capacity and commits to estimated prep time (10–45 mins). Emits `order.accepted.v1`. | Phase 07 |
| `CANCELLED` | `CANCELLED` | Vendor rejects order or administrative intervention. If prepaid, books `Refund` record and posts balanced ledger reversal. | Phase 07 |
| `PREPARING` | `PREPARING` | Vendor actively starts cooking and packing fresh street food. Emits `order.preparing.v1`. | Phase 07 |
| `READY_FOR_PICKUP` | `READY_FOR_PICKUP` | Food is cooked, packaged, and labeled for rider collection. Emits `order.ready.v1` handoff event for Phase 08. | Phase 07 |
| `PICKED_UP` | `PICKED_UP` | Rider verifies pickup with vendor. *(Phase 08)* | Phase 08 |
| `EN_ROUTE` | `EN_ROUTE` | Rider in transit to customer delivery address. *(Phase 08)* | Phase 08 |
| `DELIVERED` | `DELIVERED` | Delivery completed with customer OTP verification. *(Phase 08)* | Phase 08 |
| `DELIVERY_FAILED` | `DELIVERY_FAILED` | Delivery could not be completed. *(Phase 08)* | Phase 08 |

---

## 3. Transition Permissions & Actors

State transitions are validated by `canTransitionOrder()` in `@localbite/shared-types` and enforced server-side.

| Transition | Authorized Actor | Validation Rules & Preconditions |
| :--- | :--- | :--- |
| `[*] -> PENDING_PAYMENT` | `CUSTOMER` | Customer must own valid, non-expired checkout quote. |
| `PENDING_PAYMENT -> PLACED` | `SYSTEM` (PaymentsService / Webhook) | Cryptographic signature valid, provider amount matches authorized quote, provider status = `captured`. |
| `PENDING_PAYMENT -> PAYMENT_FAILED` | `SYSTEM` | Signature invalid, bank decline webhook, or provider failure callback. |
| `PENDING_PAYMENT -> PAYMENT_EXPIRED` | `SYSTEM` (Reconciliation Worker) | Payment attempt timed out beyond quote TTL without provider payment capture. |
| `PLACED -> ACCEPTED` | `VENDOR` | Acting user has verified `VendorMember` mapping for the specific `outletId`. Estimated prep minutes between 10 and 45. Optimistic lock on `status: 'PLACED'`. |
| `PLACED -> CANCELLED` | `VENDOR` / `ADMIN` | Acting user has verified outlet membership. Valid `RejectReasonCode` supplied. If prepaid (`CAPTURED`), creates `Refund` record (`REQUESTED`) and posts balanced ledger reversal. |
| `ACCEPTED -> PREPARING` | `VENDOR` | Acting user owns outlet. Precondition: current status is `ACCEPTED`. |
| `PREPARING -> READY_FOR_PICKUP` | `VENDOR` | Acting user owns outlet. Precondition: current status is `PREPARING`. Publishes durable `order.ready.v1` outbox event for Phase 08. |
| Direct mutation via public API | **NONE** | Direct database status mutations via public endpoints are rejected. |

---

## 4. Immutable Historical Snapshots

When an order transitions to `PLACED`, its financial and operational details are frozen:

1. **Items Snapshot**: Stored in `order_items` table:
   - `name`: Menu item title at purchase time
   - `unit_price_paise`: Unit price paid
   - `quantity`: Number of portions
   - `options`: Selected add-ons and variants snapshot
   - `notes`: Specific preparation notes from customer
   *Guarantee*: If the vendor later changes the price of "Masala Dosa" from ₹80 to ₹90, past orders retain ₹80.
2. **Delivery Address Snapshot**: Stored in `orders.delivery_address_snapshot` (JSON):
   - Full recipient name, flat number, street, locality, landmark, city, postcode, and delivery instructions.
   *Guarantee*: If the customer modifies their saved "Home" address tomorrow, past orders retain the historical delivery address.
3. **Financial Snapshot**: Stored in `orders` and `ledger_entries`:
   - Exact food subtotal, packaging, delivery fee, platform fee, discount, and tax lines in integer paise.

---

## 5. Downstream Phase Boundaries

### Phase 06 Scope (Completed)
- Customer checkout flow (C07–C11)
- Authoritative pricing & GST taxes
- Razorpay payment creation & verification
- Order reservation & transition to `PLACED`
- Balanced double-entry financial ledger journal posting
- Real customer order history (C12) & historical order details (C13)

### Phase 07 Scope (Completed)
- Real-time vendor Kitchen Display System (KDS) with SSE stream & Web Audio chime
- Vendor order acceptance (`PLACED` $\to$ `ACCEPTED`) with estimated prep time (10–45m)
- Vendor order rejection (`PLACED` $\to$ `CANCELLED`) with reason codes, Prisma refund creation & ledger reversals
- Kitchen preparation flow (`ACCEPTED` $\to$ `PREPARING` $\to$ `READY_FOR_PICKUP`)
- Customer order screen synchronization (visual 4-step stepper, live polling, honest status labels)
- Operational capacity controls (kitchen pause toggle)
- Admin operations monitoring board (exceptions queue for overdue unaccepted, long prep, and prepaid rejections)

### Phase 08 Scope (Next Phase — Rider Dispatch & Logistics)
- Authoritative consumption of `order.ready.v1` outbox event
- Hyperlocal dispatch engine and rider candidate scoring
- Rider mobile application (`apps/rider-mobile`)
- Real-time GPS location tracking & live route ETAs
- Pickup OTP verification and delivery handoff (`EN_ROUTE` $\to$ `DELIVERED`)
