# LocalBite — Customer Checkout Architecture (Phase 06)

This document specifies the server-authoritative checkout quote, address serviceability validation, and pricing engine architecture for the LocalBite food-delivery marketplace.

---

## 1. Architectural Overview & Core Principles

The checkout experience connects customers to local street-food stalls, food trucks, and neighborhood kitchens with the reliability of a Tier-1 consumer platform.

```text
[Customer Reviews Cart]
        │
        ▼
[C07: Delivery Address Selection] ──► Validates Indian Address, Lat/Lng & 10km Radius
        │
        ▼
[C08: Authoritative Server Quote] ──► Revalidates Menu, Prices, Packaging, Delivery & Taxes
        │                             (Immutable Quote Generated with 15-Min TTL)
        ▼
[Coupon / Promotion Validation]   ──► Validates Minimum Basket, Date Window, Capped Discount
        │
        ▼
[C09: Checkout Initiation]        ──► Creates Pending Order & Payment Attempt (Idempotent)
        │
        ▼
[C10: Razorpay Payment Bridge]    ──► Opens Test Mode Gateway / SDK Bridge
        │
        ▼
[Server Payment Verification]     ──► Cryptographic HMAC-SHA256, Amount & Currency Check
        │
        ▼
[C11: Order Confirmation]         ──► Status = PLACED, Double-Entry Balanced Ledger Posted
```

### Core Tenets
1. **Zero Client Authority on Pricing**: The mobile client never calculates or dictates item prices, delivery charges, packaging fees, discounts, taxes, or total payable amounts. All prices originate from PostgreSQL and the server-side `PricingService`.
2. **Strict Integer Paise**: All monetary amounts are calculated and stored in integer paise (₹1.00 = 100 paise). Floating-point arithmetic for currency is strictly prohibited across the entire stack.
3. **15-Minute Ephemeral Quotes**: Quotes expire after 15 minutes (`CHECKOUT_QUOTE_TTL_SECONDS = 900`). Expired quotes cannot initiate payment attempts or create orders.
4. **Single-Outlet Cart Constraint**: A customer may only checkout items from one vendor outlet per order.
5. **Pre-Payment Authentication**: Guest users may browse menus and build carts, but must complete Firebase Phone OTP authentication before generating quotes or proceeding to payment.

---

## 2. Server-Authoritative Pricing Engine (`PricingService`)

The pricing engine computes all cost items deterministically:

$$\text{Total Payable} = \text{Food Subtotal} + \text{Packaging Fee} + \text{Delivery Fee} + \text{Platform Fee} + \text{Taxes} - \text{Discount}$$

### Price Components & Pilot Policies

| Component | Policy / Rule | Calculation | Example (₹) |
| :--- | :--- | :--- | :--- |
| **Food Subtotal** | Sum of items + customization options | Stored integer paise from database menu snapshot | ₹250.00 (25000 paise) |
| **Packaging Fee** | Configurable per outlet policy | Flat ₹10.00 (`1000 paise`) default pilot fee | ₹10.00 (1000 paise) |
| **Delivery Fee** | Distance-tiered pilot pricing | ₹15.00 (`1500 paise`) for first 1.5 km; ₹10.00 (`1000 paise`) per km beyond 1.5 km (rounded up via `Math.ceil`); ₹25.00 fallback if distance unmeasurable | ₹25.00 (2500 paise) for 2.2 km |
| **Platform Fee** | Flat consumer platform charge | Flat ₹3.00 (`300 paise`) | ₹3.00 (300 paise) |
| **Promotions / Discount** | Verified coupon codes | Max ₹50.00 (`5000 paise`) cap, validated against minimum basket requirements | -₹25.00 (-2500 paise) |
| **Food GST (5%)** | Section 9(5) CGST/SGST e-commerce operator liability | 2.5% CGST + 2.5% SGST on (Food Subtotal + Packaging - Discount) | ₹11.75 (1175 paise) |
| **Platform GST (18%)** | Standard GST on platform convenience service | 9% CGST + 9% SGST on Platform Fee (₹3.00) | ₹0.54 (54 paise) |
| **Total Payable** | Final integer paise sum | $\ge 0$ strictly enforced | **₹275.29 (27529 paise)** |

---

## 3. Indian Address Model & Serviceability Validation

Local delivery addresses require specific Indian urban hierarchy:

- `recipientName`: Customer or contact name
- `phoneE164`: Standard Indian mobile (+91)
- `line1`: Flat / Room / Door / House number
- `line2`: Apartment, society, or street name
- `landmark`: Landmark reference (e.g., "Near Metro Station")
- `locality`: Neighborhood / Ward / Colony
- `city`: Operating city (e.g., "Bengaluru")
- `postcode`: 6-digit Indian PIN code
- `latitude` / `longitude`: PostGIS coordinates for distance calculation
- `serviceNote`: Delivery instructions (e.g., "Leave with security guard")
- `label`: `Home`, `Work`, or `Other`

### Serviceability Rules
- Straight-line and route distance checks between outlet coordinates and delivery coordinates:
  - Deliverable if distance $\le 10.0 \text{ km}$.
  - Beyond 10 km: Quote generation returns a non-serviceable exception (`DISTANCE_LIMIT_EXCEEDED`).
- Outlet operational status: Outlet must have `is_open = true` and `accepting_orders = true`.

---

## 4. Quote Lifecycle & Idempotent Checkout Sessions

```mermaid
stateDiagram-v2
    [*] --> CREATED: POST /v1/checkout/quote
    CREATED --> EXPIRED: 15 Minutes TTL Passed
    CREATED --> INITIATED: POST /v1/checkout/initiate
    INITIATED --> COMPLETED: Payment Verified
    INITIATED --> CANCELLED: Payment Failed / Cancelled
    EXPIRED --> [*]
    COMPLETED --> [*]
```

### Checkout Quote Record
Each quote stores:
1. `id`: Unique UUID
2. `userId`: Authenticated customer ID
3. `outletId`: Target vendor outlet
4. `addressId`: Saved delivery address
5. `addressSnapshot`: Immutable JSON copy of address at quote time
6. `contentHash`: SHA-256 hash of cart items and customizations
7. `foodSubtotalPaise`, `packagingPaise`, `deliveryFeePaise`, `platformFeePaise`, `discountPaise`, `taxTotalPaise`, `payablePaise`
8. `expiresAt`: `createdAt + 15 minutes`
9. `status`: `PENDING` $\to$ `CONVERTED` $\to$ `EXPIRED`

### Duplicate-Charge Prevention & Session Recovery
- `POST /v1/checkout/initiate` accepts an `idempotency_key`.
- If a client resubmits `POST /v1/checkout/initiate` with the same quote or key:
  - If a payment attempt already exists with status `CREATED`, the server reuses the existing `PaymentAttempt` and provider order without calling Razorpay repeatedly.
  - If the order has already transitioned to `PLACED`, the server returns the existing order reference immediately.
