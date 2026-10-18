# 03 — Complete App Flows and Navigation Map

## 1. Customer app — navigation
**Bottom tabs:** Home, Search, Orders, Account. Cart is a persistent bottom bar when nonempty. Header: deliver-to address, zone status, search, help. Guests may browse; require phone OTP only for checkout/history. Deep links: vendor, dish, campaign, order, support; always enforce serviceability before checkout.

| Screen ID | Screen | Core actions | Next page/state |
|---|---|---|---|
| C00 | Splash / version checks | Initialize config, check forced update | C01 |
| C01 | Location onboarding | Use location / enter area manually | C02 or unavailable-state |
| C02 | Home | Trending stalls, food collections, banner, filters | C03/C04/C05 |
| C03 | Search | Dish, vendor, cuisine; recent searches, no results | C04/C05 |
| C04 | Vendor details | Hours, live ETA, full menu, hygiene info, reviews after v1 | C05/C06 |
| C05 | Item details/modal | Variants, quantities, modifiers, special instructions | C06 or C04 |
| C06 | Cart | Modify items, quote refresh, tip/coupon if enabled | C07 |
| C07 | Checkout | Choose address, contactless note, price breakout, coupon | C08 |
| C08 | OTP / identity | Verify mobile number; profile consent screens | C07 |
| C09 | Payment handoff | Select UPI/card; redirect/SDK | C10 pending, C11 failure |
| C10 | Order confirmation/status | Confirmation, vendor progress, delivery tracking | C12/C13 |
| C11 | Payment unresolved/failure | Retry safely / inspect payment status | C09 or C10 (if captured) |
| C12 | Active delivery view | Rider ETA, map after pickup, contact/support | C13 |
| C13 | Order receipt/detail | Receipt, help, reorder, issue reporting | C14 / C04 |
| C14 | Support | Choose issue, submit evidence, follow case | C13 |
| C15 | Orders history | Filter completed/cancelled, receipts | C13 |
| C16 | Account/addresses | Edit profile, saved addresses, notification controls, data requests | C01/C02 |

### Customer happy path
```mermaid
flowchart TD
  A[Install/open] --> B[Choose delivery address]
  B --> C[Browse nearby available stalls]
  C --> D[Select items and options]
  D --> E[Review cart + delivery fees]
  E --> F{Logged in?}
  F -- No --> G[Phone OTP] --> H[Confirm checkout quote]
  F -- Yes --> H
  H --> I[Payment gateway]
  I --> J{Server confirms capture?}
  J -- Yes --> K[Place order and alert vendor]
  J -- No / uncertain --> L[Pending/retry/reconcile screen]
  K --> M[Vendor accepts + prepares]
  M --> N[Rider picks up]
  N --> O[Live tracking]
  O --> P[Delivery verified]
  P --> Q[Receipt / support / reorder]
```

**Mobile UX contract:** No forced login before discovery, no unexpected cart reset, no hidden fee after payment selection, stable back navigation, skeletons during loading, one-tap reorder, and show exactly what is happening during payment uncertainty. Use live ETA range not false countdown precision.

## 2. Vendor web/PWA — screens and daily flow
**Nav:** Orders (New / Preparing / Ready), Menu, Schedule & Capacity, Earnings/Settlements, Insights (basic), Profile/Compliance, Help. Full-screen sound-enabled order alert on supported browsers, browser-notification opt-in, visible unread-order count; persistent refresh fallback. Owner can delegate staff roles.

**V00:** Invite + onboarding → business identity/owner phone → pickup pin, stall operating details → food safety documentation/appropriate exemption basis → bank linked account/KYC → menu upload & photo consent → admin review → staging sample order → Activate.

**V01:** Open shift → confirm location & prep capacity → go live. **V02:** Incoming paid order → accept with prep time or reject with mandatory reason before 60–90 sec configurable timeout; escalation alert if unanswered. **V03:** Mark preparing → ready for pickup → verify rider code and hand over sealed order. **V04:** Mark sold-out or paused; applied to new quotes instantly. **V05:** View daily order summary and settlement (pending, paid, adjusted).

**Variants:** Unverified vendor cannot go live; missed order triggers auto-unavailable + ops alert; if vendor moves location, pending orders remain bound to original pickup point unless customer/rider/ops-approved change; insufficient stock rejects safely and triggers refund.

## 3. Rider mobile — screens and route
**Tabs:** Home/Availability, Active Delivery, Earnings, Support/Profile. Rider sees expected compensation before accepting offer, not hidden after pickup.

R00 application and verification → R01 availability home (online/offline, service area) → R02 offer card (vendor, estimated travel, compensation, pickup deadline) → R03 navigate pickup → R04 arrive/wait and report delay → R05 scan/enter vendor handoff code & count packages → R06 navigate customer (privacy-masked contact) → R07 arrive drop → R08 delivery OTP/proof per risk policy → R09 earnings entry.

**Exceptions:** Breakdown, road closure, unsafe delivery area, phone outage, vendor closed, customer unreachable and damaged spill. Rider can request help, not arbitrarily cancel a paid order; ops reassigns with immutable history. Precise customer contact details hidden after job ends.

## 4. Admin/operations — screen set
**A00 Admin login (MFA)**; **A01 live dashboard** (paid waiting accept, preparing late, rider unassigned, active deliveries, failed handoffs); **A02 order timeline** with financial audit; **A03 dispatch map** with suggested nearby riders and manual assign/reassign; **A04 vendor approval & compliance**; **A05 catalog review**; **A06 customer/rider support**; **A07 refund desk** with role-based amount thresholds; **A08 payouts** with ledger tie-out, failed transfers and bank reconciliation; **A09 pricing/service zones/feature flags**; **A10 metrics**; **A11 audit log**; **A12 access roles**.

Ops can resolve issues but **cannot erase, silently edit or overwrite original financial events**.

## 5. Full lifecycle swimlane
```mermaid
sequenceDiagram
  autonumber
  participant C as Customer
  participant API as Platform API
  participant P as Payments
  participant V as Vendor
  participant D as Dispatch/Rider
  participant F as Finance
  C->>API: Request final quote
  API-->>C: Signed priced quote
  C->>API: Checkout + idempotency key
  API->>P: Create payment intent
  P-->>C: Payment SDK / UPI request
  P->>API: Signed captured webhook
  API->>API: Atomic paid order + outbox
  API-->>V: New order alert
  V->>API: Accept + preparation ETA
  API->>D: Dispatch job (or wait for readiness)
  D->>API: Rider accepts
  V->>API: Ready for pickup
  D->>API: Verified pickup
  API-->>C: Tracking milestones / ETA
  D->>API: Verified delivered
  API->>F: Ledger posting and settlement eligibility
  F-->>V: Statement / payout status
```

## 6. Edge-case decision matrix
| Situation | Customer UI | Server/ops behavior |
|---|---|---|
| Area unavailable | Choose another delivery address; no false vendor cards | Serviceability rules explicit and versioned |
| Item sells out while in cart | Suggest alternative / remove; ask user to confirm new total | Quote invalidated; never auto-charge new price |
| Payment cancelled/failed | Safe retry; show previous intent status | Do not create another order without gateway check |
| Payment successful, client disconnects | Order appears on next app open | Webhook creates order and sends push independently |
| Signed webhook arrives twice | Single confirmation | `provider_event_id UNIQUE` and idempotent processor |
| Paid order vendor rejects | Apology + refund status | Cancel by permitted transition; automatically initiate eligible refund |
| Vendor does not respond | 'Awaiting vendor' with escalation | Timeout, pause outlet, ops call and cancel/refund if necessary |
| Rider unavailable | Communicate ETA revision and option to cancel per policy | Surge-control delivery zone; manual dispatch or pause orders |
| Rider assigned but drops job | Updated arrival ETA, no personal details exposed | Audit reassign and compensate fairly per policy |
| Wrong/missing item | Support case with photos if user wishes | Case evidence, capped credits/refund, vendor liability process |
| Customer unreachable | Timed contact protocol | Rider/ops exception, documented proof and final status |
| Refund provider delayed | Status 'initiated / processing / completed' | Reconcile provider events; no false 'refunded' label |
| Vendor moves pickup stall | Visible changes before purchase | Update location only for future orders; existing require controlled reroute |
| Delivery connectivity lost | Latest confirmed milestone and last-updated timestamp | Queue rider actions offline with conflict checks; never spoof GPS |

## 7. State-specific notification contract
`order.paid`: vendor alert + customer confirmation; `vendor.accepted`: customer ETA; `order.preparing`: customer; `order.ready`: rider; `rider.assigned`: customer milestone; `rider.picked_up`: customer map available; `rider.nearby`: customer; `order.delivered`: receipt; `order.cancelled`: both customer/vendor plus refund policy; `refund.updated`: customer; `settlement.paid`: vendor. Each notification references a durable event and can be deduplicated; app screens query actual backend state after deep linking.

## 8. Acceptance journey walkthroughs
1. New user in serviceable zone buys one item via UPI, order survives app termination and appears on vendor/rider/customer devices; receipts and payout reflect same records.
2. Customer attempts to buy sold-out item; cannot pay outdated amount.
3. Vendor never responds; customer receives explicit cancellation/processing-refund and ops sees exception.
4. Webhook is delivered 3 times; exactly one order and one initial merchant payable.
5. Rider GPS stops updating; customer sees last-updated time; operations can still complete verified workflow.
6. Payment refund partially succeeds; statement and customer support reflect outstanding remainder.
