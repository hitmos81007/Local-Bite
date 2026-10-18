# LocalBite — Production Database Architecture & Relational Data Model

## 1. Overview

LocalBite's data tier is architected on **PostgreSQL 16+** with the **PostGIS 3.4+** spatial extension. It serves as the single authoritative system of record for all applications in the ecosystem:
- Customer Mobile Application (Expo / React Native)
- Vendor Web Portal (Next.js 14)
- Delivery Partner Mobile Application (Expo / React Native)
- Admin & Operations Dashboard (Next.js 14)
- API Gateway & Asynchronous Workers (NestJS / BullMQ)

The data model uses **Prisma ORM** for type-safe relational domain queries and parameterized raw SQL for PostGIS geospatial operations and database-level trigger constraints.

---

## 2. Logical Entity Relationship Diagram

```mermaid
erDiagram
  USERS ||--o{ ADDRESSES : owns
  USERS ||--o{ USER_CONSENTS : grants
  USERS ||--o{ ROLE_GRANTS : assigned
  USERS ||--o{ DEVICE_PUSH_TOKENS : registers
  USERS ||--o{ ORDERS : places
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ CARTS : creates
  USERS ||--o{ CHECKOUT_QUOTES : requests
  USERS ||--o| RIDERS : onboarded_as

  VENDORS ||--o{ OUTLETS : operates
  VENDORS ||--o{ VENDOR_MEMBERS : staffs
  VENDORS ||--o{ VENDOR_COMPLIANCE_DOCS : submits
  VENDORS ||--o{ PAYOUTS : receives
  COMMISSION_PLANS ||--o{ VENDORS : configures
  COMMISSION_PLANS ||--o{ VENDOR_COMMISSION_AGREEMENTS : binds
  VENDORS ||--o{ VENDOR_COMMISSION_AGREEMENTS : signs

  OUTLETS ||--o{ MENU_CATEGORIES : organizes
  OUTLETS ||--o{ MENU_ITEMS : sells
  OUTLETS ||--o{ OUTLET_SHIFT_EXCEPTIONS : schedules
  OUTLETS ||--o{ INVENTORY_OVERRIDES : manages
  OUTLETS ||--o{ ORDERS : fulfills
  OUTLETS ||--o{ CARTS : contains
  OUTLETS ||--o{ CHECKOUT_QUOTES : quotes_for

  MENU_CATEGORIES ||--o{ MENU_ITEMS : categorizes
  MENU_ITEMS ||--o{ MENU_OPTION_GROUPS : defines
  MENU_OPTION_GROUPS ||--o{ MENU_OPTIONS : lists
  MENU_ITEMS ||--o{ CART_ITEMS : added_to
  MENU_ITEMS ||--o{ ORDER_ITEMS : ordered_as

  CARTS ||--o{ CART_ITEMS : includes
  CHECKOUT_QUOTES ||--o{ PAYMENT_ATTEMPTS : initiates
  CHECKOUT_QUOTES ||--o| ORDERS : generates

  ORDERS ||--o{ ORDER_ITEMS : details
  ORDERS ||--o{ ORDER_STATUS_EVENTS : logs_transitions
  ORDERS ||--o{ PAYMENT_ATTEMPTS : captures
  ORDERS ||--o{ REFUNDS : may_issue
  ORDERS ||--o| DELIVERY_TASKS : dispatches
  ORDERS ||--o| CUSTOMER_REVIEWS : rated_by
  ORDERS ||--o{ LEDGER_JOURNALS : triggers

  RIDERS ||--o{ RIDER_COMPLIANCE_DOCS : submits
  RIDERS ||--o{ DELIVERY_TASKS : delivers
  RIDERS ||--o{ DELIVERY_OFFERS : offered
  RIDERS ||--o{ PAYOUTS : earns

  DELIVERY_TASKS ||--o{ DELIVERY_OFFERS : dispatches
  DELIVERY_TASKS ||--o{ DELIVERY_PROOFS : proves

  PAYMENT_ATTEMPTS ||--o{ REFUNDS : refunded_by
  PAYMENT_PROVIDER_EVENTS ||--o{ PAYMENT_ATTEMPTS : verifies

  LEDGER_ACCOUNTS ||--o{ LEDGER_ENTRIES : holds
  LEDGER_JOURNALS ||--o{ LEDGER_ENTRIES : balances
  PAYOUTS ||--o{ PAYOUT_ITEMS : settles
  LEDGER_JOURNALS ||--o{ PAYOUT_ITEMS : reference

  PROMOTIONS ||--o{ PROMOTION_REDEMPTIONS : applies
  ORDERS ||--o{ PROMOTION_REDEMPTIONS : redeems

  SUPPORT_TICKETS ||--o{ SUPPORT_MESSAGES : discusses
  USERS ||--o{ SUPPORT_TICKETS : reports
  ORDERS ||--o{ SUPPORT_TICKETS : concerns
```

---

## 3. Canonical Table Inventory

The schema encompasses **48 normalized tables** categorized across 9 core business domains:

### Domain A: Identity, Access & Devices
1. `users`: Core identity accounts with UUID PK and unique mapping to external `auth_provider_uid` (e.g. Firebase UID).
2. `user_consents`: Records of user privacy consent, terms acceptance, and policy versions under DPDP Act requirements.
3. `addresses`: Verified customer delivery locations with `latitude`, `longitude`, and PostGIS `geography(Point, 4326)` columns.
4. `role_grants`: Multi-tenant authorization assignments (`CUSTOMER`, `VENDOR_OWNER`, `VENDOR_STAFF`, `RIDER`, `ADMIN_OPS`, `FINANCE_ADMIN`, `SUPER_ADMIN`).
5. `device_push_tokens`: Push notification tokens per platform (iOS, Android, Web) with hashed token indexing.

### Domain B: Vendors, Outlets & Commercial Agreements
6. `commission_plans`: Configurable vendor commission policies (e.g. 1250 bps = 12.50%) with effective date ranges.
7. `vendor_commission_agreements`: Versioned contracts signed between a legal vendor entity and a commission plan.
8. `vendors`: Legal business organizations and merchants with entity types (`stall`, `truck`, `restaurant`, `cloud_kitchen`).
9. `vendor_compliance_docs`: FSSAI licenses, GSTIN certificates, and bank account proofs with verification states.
10. `vendor_members`: Staff-to-vendor role relationships (`owner`, `manager`, `staff`).
11. `outlets`: Physical dispatch points with PostGIS `pickup_geog`, capacity, default prep minutes, and operating schedules.
12. `outlet_shift_exceptions`: Real-time schedule closures (weather, festivals, supply shortages, mobility).
13. `service_zones`: Polygonal and circular serviceability boundaries with GiST indexing.

### Domain C: Catalog, Menus & Inventory
14. `menu_categories`: Outlet-scoped display categories with custom ordering.
15. `menu_items`: Menu products with integer paise base prices, veg classification (`VEG`, `NON_VEG`, `EGG`, `UNKNOWN`), and tax categories.
16. `menu_option_groups`: Item-level customization containers (e.g. "Spice Level", "Extra Cheese", "Portion Size") with min/max selection bounds.
17. `menu_options`: Individual variant choices with delta price adjustments in integer paise.
18. `inventory_overrides`: Temporary out-of-stock switches or daily quantity limits.

### Domain D: Customer Shopping & Quotes
19. `carts`: Active customer or guest session carts. Enforces the **single-outlet per cart rule** at both the application and database index level.
20. `cart_items`: Menu item lines with selected option payloads and observed menu version.
21. `promotions`: Coupon campaigns with budget caps in integer paise and per-customer usage limits.
22. `promotion_redemptions`: Audit trail of coupon reservations and redemptions per order.
23. `checkout_quotes`: Immutable pricing quotes with cryptographic content hash, 10-minute expiry, and a database-level `CHECK` constraint validating price components.

### Domain E: Orders, Snapshots & Transition Events
24. `orders`: Authoritative order system of record with public display number (`LB-YYYYMMDD-XXXX`), full JSON snapshots of vendor and address, status FSM, and totals in integer paise.
25. `order_items`: Line items with immutable item name and option snapshots.
26. `order_status_events`: Append-only transition log tracking status history, acting principal, and reason codes.

### Domain F: Delivery Operations
27. `riders`: Delivery partner profiles with onboarding status, vehicle type, and availability flag.
28. `rider_compliance_docs`: Driver's license, Aadhaar, and vehicle RC documentation records.
29. `delivery_tasks`: Dispatched delivery lifecycle tracking arrival, pickup, and dropoff milestones.
30. `delivery_offers`: Broadcast offers sent to nearby riders with expiration timers and response tracking.
31. `delivery_proofs`: Audit trail of OTP verification, photos, or signature tokens upon order dropoff.

### Domain G: Payments & Gateway Webhooks
32. `payment_attempts`: Gateway charges (e.g. Razorpay orders/payments) with currency, paise amount, and status.
33. `payment_provider_events`: Webhook ingestion log ensuring idempotent deduplication via `(provider, provider_event_id)` uniqueness.
34. `refunds`: Refund requests and provider transactions with reason codes and requested/approved audit fields.

### Domain H: Double-Entry Financial Ledger & Settlements
35. `ledger_accounts`: Chart of accounts categorized by owner (`platform`, `vendor`, `rider`, `customer`) and account type.
36. `ledger_journals`: Immutable transaction headers linked to orders, payouts, or adjustments.
37. `ledger_entries`: Debits and credits in integer paise enforcing `debits = credits` balance.
38. `payouts`: Settlement transfers to vendor and rider bank accounts.
39. `payout_items`: Breakdown of ledger journals settled in a given payout batch.
40. `reconciliation_runs`: Automated daily payment gateway settlement reconciliation logs.
41. `reconciliation_cases`: Discrepancy cases identified for finance team review.

### Domain I: Ratings, Support, Outbox & Audit Logs
42. `customer_reviews`: Customer ratings (1-5 stars) for food and delivery.
43. `support_tickets`: Customer and vendor support tickets with priorities and category routing.
44. `support_messages`: Threaded messages within support tickets.
45. `notifications`: Multi-channel notification queue (push, SMS, in-app).
46. `outbox_events`: Transactional outbox table for reliable asynchronous domain event delivery via BullMQ.
47. `audit_logs`: Immutable security log of sensitive mutations and administrative actions.
48. `feature_flags`: Dynamic platform flags for gradual zone-based feature rollout.

---

## 4. Financial Integrity & Invariants

1. **Integer Minor Currency Units (Paise)**:
   - All monetary fields use `BIGINT` integer paise (1 INR = 100 paise). Floating-point numeric columns for money are strictly prohibited.
2. **Quote & Order Totals Equality Invariant**:
   - Both `checkout_quotes` and `orders` enforce a database-level `CHECK` constraint:
     ```sql
     CHECK (payable_paise = food_subtotal_paise + packaging_paise + delivery_fee_paise + platform_fee_paise + tax_total_paise - discount_paise)
     ```
3. **Double-Entry Balanced Posting Trigger**:
   - The PostgreSQL trigger `ensure_balanced_posting()` intercepts updates to `ledger_journals` when transitioning from `'draft'` to `'posted'`.
   - It asserts that $\sum(\text{debits}) = \sum(\text{credits})$ for each currency, throwing an exception if unbalanced.
   - Once posted, journals and their associated `ledger_entries` are immutable (guarded by `guard_posted_ledger_entries()`).
4. **Non-Negative Constraints**:
   - `base_price_paise >= 0`, `delta_price_paise >= 0`, `food_subtotal_paise >= 0`, `total_paise >= 0`, `amount_paise > 0` for ledger entries and refunds.

---

## 5. Spatial Data Design

1. **Coordinate System**:
   - Standard **WGS 84 (EPSG:4326)** is used throughout.
   - Latitudes and longitudes are stored as `double precision` floating points in application models, with generated PostGIS `geography(Point, 4326)` columns on `outlets` and `addresses`.
2. **Spatial Indexes**:
   - `outlets.pickup_geog`: Indexed with `USING GIST(pickup_geog)`.
   - `addresses.location`: Indexed with `USING GIST(location)`.
   - `service_zones.polygon`: Indexed with `USING GIST(polygon)`.
3. **Spatial Query Patterns**:
   - **Radius Search**: `ST_DWithin(pickup_geog, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, radius_meters)`.
   - **Zone Boundary Containment**: `ST_Within(point, polygon)` or polygon intersection.
   - **Straight-Line Proximity**: Haversine distance formula implemented in [`GeospatialHelper`](file:///c:/Users/mohit/Downloads/localbite-app/services/api/src/database/geospatial.helper.ts) for instant client sorting without external API costs.

---

## 6. Indexing & Concurrency Constraints

- **Single Active Cart per User**:
  ```sql
  CREATE UNIQUE INDEX user_active_cart_one ON carts(user_id) WHERE user_id IS NOT NULL AND status = 'active';
  ```
- **Single Active Delivery Task per Rider**:
  ```sql
  CREATE UNIQUE INDEX rider_active_task_one ON delivery_tasks(rider_id)
  WHERE rider_id IS NOT NULL AND status IN ('offered', 'accepted', 'arrived_pickup', 'picked_up', 'arrived_dropoff');
  ```
- **Webhook Deduplication**:
  ```sql
  UNIQUE (provider, provider_event_id) ON payment_provider_events
  ```
- **Transactional Outbox Polling Index**:
  ```sql
  CREATE INDEX outbox_unpublished_idx ON outbox_events(available_at) WHERE published_at IS NULL;
  ```

---

## 7. Migration & Local Database Commands

```bash
# Validate Prisma schema
pnpm --filter @localbite/api exec prisma validate

# Generate Prisma Client
pnpm --filter @localbite/api exec prisma generate

# Apply pending SQL migrations to local database
pnpm --filter @localbite/api exec prisma migrate deploy

# Run development seed script
pnpm --filter @localbite/api run seed

# Run database automated unit test suite
pnpm --filter @localbite/api test
```
