# 05 — Backend Database Schema, Authorization and Financial Data Model

## 1. Principles
PostgreSQL + PostGIS is the **system of record**. Use UTC `timestamptz`, UUID primary keys, integer **paise** for every money amount and ISO `INR` currency. Prevent negative quantities and impossible state transitions with constraints and application-level atomic compare-and-set. Define `created_at`, `updated_at`, `row_version`, `deleted_at` where appropriate, but **do not soft-delete ledgers, payments, order transitions or audit entries**. An authenticated principal can own many role grants, but a vendor staff member may only access approved `vendor_id`/`outlet_id` scopes.

**Data ownership:** All API reads/writes filtered by `actor_id` + authenticated role + resource ownership, never by client-supplied `vendor_id` alone. If using direct DB access from any untrusted client (not recommended), implement verified RLS; backend's controlled DB service account must enforce equivalent tenant scoping and tests.

## 2. Logical ER diagram
```mermaid
 erDiagram
  USERS ||--o{ ADDRESSES : owns
  USERS ||--o{ ROLE_GRANTS : assigned
  VENDORS ||--o{ OUTLETS : operates
  VENDORS ||--o{ VENDOR_MEMBERS : staffs
  OUTLETS ||--o{ MENU_CATEGORIES : publishes
  OUTLETS ||--o{ MENU_ITEMS : sells
  MENU_ITEMS ||--o{ ITEM_OPTION_GROUPS : defines
  USERS ||--o{ ORDERS : places
  OUTLETS ||--o{ ORDERS : fulfills
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS ||--o{ ORDER_STATUS_EVENTS : transitions
  ORDERS ||--o{ PAYMENT_ATTEMPTS : charged_by
  PAYMENT_ATTEMPTS ||--o{ PAYMENT_PROVIDER_EVENTS : observed_as
  ORDERS ||--o{ REFUNDS : may_issue
  ORDERS ||--o{ DELIVERY_TASKS : shipped_by
  RIDERS ||--o{ DELIVERY_TASKS : performs
  LEDGER_ACCOUNTS ||--o{ LEDGER_ENTRIES : has
  LEDGER_JOURNALS ||--o{ LEDGER_ENTRIES : posts
  VENDORS ||--o{ PAYOUTS : receives
```

## 3. Canonical table inventory
**Common conventions:** `id UUID PK`; foreign keys reject dangling references; all money `BIGINT` paise; status enums implemented as constrained `TEXT`/Postgres enums with documented transitions; ledger balances never stored as mutable primary truth. Indexed filtered unique constraints enforce active cart/idempotency and unique payment/provider correlations.

### A. Identity, location and roles
1. `users(id, auth_provider_uid UNIQUE, phone_e164 UNIQUE NULL, email, display_name, locale, status, created_at, updated_at)`; only safe profile information.
2. `user_consents(id, user_id FK, purpose, policy_version, granted_at, revoked_at, metadata_json)`; record evidence of notices/consent if appropriate to lawful basis.
3. `addresses(id, user_id FK, label, recipient_name, phone_e164, line1, line2, landmark, locality, city, postcode, lat, lng, service_note, is_default, created_at)`; precise fields restricted to user and current order actors.
4. `role_grants(id, user_id FK, role, resource_type, resource_id, active, created_at, UNIQUE(user_id,role,resource_type,resource_id))`; `resource_type=platform` only ops superusers.
5. `service_zones(id, name, polygon GEOGRAPHY/GEOMETRY, active, max_delivery_minutes, zone_config_json, created_at)`; geospatially indexed.

### B. Vendor onboarding and catalog
6. `vendors(id, legal_name, display_name, entity_type, onboarding_status, commission_plan_id FK NULL, contact_phone, created_at)`.
7. `vendor_compliance_docs(id, vendor_id FK, document_type, encrypted_object_key, issuing_authority, registration_no_encrypted, valid_from, valid_to, verification_status, reviewed_by, reviewed_at)`; support deemed-registration evidence and vendor licensing category.
8. `vendor_members(id, vendor_id FK, user_id FK, role, active, created_at, UNIQUE(vendor_id,user_id,role))`.
9. `outlets(id, vendor_id FK, name, description, pickup_geog POINT, pickup_address, phone_masked_proxy, schedule_json, max_parallel_orders, prep_minutes_default, service_radius_km_cap, is_active, is_paused, verification_state, created_at)`; schedule exceptions separate.
10. `outlet_shift_exceptions(id, outlet_id FK, begins_at, ends_at, status, reason)`; festivals/weather/mobility.
11. `menu_categories(id, outlet_id FK, name, sort_order, is_active)`.
12. `menu_items(id, outlet_id FK, category_id FK, name, description, base_price_paise, veg_kind, allergens_json, available, max_qty_per_order, image_object_key, preparation_minutes, tax_category_code, version, created_at, updated_at)`.
13. `item_option_groups(id, menu_item_id FK, name, min_select, max_select, sort_order, required)` and `item_options(id, option_group_id FK, label, delta_price_paise, available)`.
14. `inventory_overrides(id, outlet_id FK, menu_item_id FK, quantity_available NULL, available_override NULL, starts_at, ends_at)`; `NULL` quantity means not tracked, not zero.
15. `commission_plans(id, name, rate_bps, fee_rules_json, effective_from, effective_to, approved_by)` and `vendor_commission_agreements(id, vendor_id FK, plan_id FK, effective_from, effective_to, contract_object_key)`; explicitly signed and versioned.

### C. Cart, quotes, promotions and orders
16. `carts(id, user_id FK NULL, guest_token_hash NULL, outlet_id FK, status, expires_at, created_at)` and `cart_items(id, cart_id FK, menu_item_id FK, qty, selected_options_json, note, observed_menu_version)`; final values always revalidated.
17. `promotions(id, code UNIQUE, rule_json, eligibility_json, funding_party, total_budget_paise, per_customer_limit, starts_at, ends_at, active)` and `promotion_redemptions(id, promotion_id FK, user_id FK, order_id FK, discount_paise, status)` with concurrency-safe cap consumption.
18. `checkout_quotes(id, user_id FK, cart_id FK, outlet_id FK, address_id FK, pricing_json, food_subtotal_paise, packaging_paise, delivery_fee_paise, platform_fee_paise, discount_paise, tax_total_paise, payable_paise, quote_hash, expires_at, status)`; snapshot tax rules and serviceability.
19. `orders(id, customer_id FK, outlet_id FK, address_snapshot_json, vendor_snapshot_json, quote_id FK, order_number UNIQUE, status, payment_status, fulfillment_status, food_subtotal_paise, packaging_paise, delivery_fee_paise, platform_fee_paise, discount_paise, tax_total_paise, total_paise, commission_rate_bps, accepted_at, picked_up_at, delivered_at, placed_at, row_version)`.
20. `order_items(id, order_id FK, menu_item_id FK NULL, menu_name_snapshot, base_price_paise, options_snapshot_json, qty, line_total_paise, item_tax_json, note)`; references can be null only if archived catalog purged; snapshots always present.
21. `order_status_events(id, order_id FK, from_status, to_status, actor_id, actor_kind, reason_code, notes, occurred_at, metadata_json)`; immutable history and index on `(order_id,occurred_at)`.
22. `order_events_outbox(id, aggregate_type, aggregate_id, event_type, payload_json, created_at, available_at, published_at, attempt_count, unique_key UNIQUE)`; durable async publication.

### D. Payments, refunds and accounting
23. `payment_attempts(id, order_id FK NULL, checkout_quote_id FK, provider, provider_order_id UNIQUE, provider_payment_id UNIQUE NULL, amount_paise, currency, status, created_at, updated_at)`; handle pending before order is placed.
24. `payment_provider_events(id, provider, provider_event_id UNIQUE, event_type, body_hash, verified_at, processing_status, error_code, processed_at)`; store sensitive payload only in secured, redacted audit area if needed.
25. `refunds(id, order_id FK, payment_attempt_id FK, provider_refund_id UNIQUE NULL, amount_paise, reason_code, status, requested_by, approved_by, created_at, processed_at)`; partial refunds permitted with capped sum.
26. `ledger_accounts(id, owner_type, owner_id NULL, account_type, currency, UNIQUE(owner_type,owner_id,account_type,currency))`.
27. `ledger_journals(id, order_id FK NULL, reference_type, reference_id, journal_type, occurred_at, created_by, unique_key UNIQUE)` and `ledger_entries(id, journal_id FK, account_id FK, direction CHECK IN ('debit','credit'), amount_paise CHECK >0, currency)`; enforce per-journal debit sum = credit sum at posting, in DB procedure/service transaction. Never modify posted journal.
28. `payouts(id, vendor_id FK NULL, rider_id FK NULL, provider_transfer_id UNIQUE NULL, period_start, period_end, amount_paise, status, created_at, settled_at)` and `payout_items(id, payout_id FK, ledger_journal_id FK, amount_paise)`; prevent same payable from settling twice.
29. `reconciliation_runs(id, provider, run_date, input_object_key, status, discrepancy_count)` and `reconciliation_cases(id, run_id FK, reference_id, discrepancy_type, expected_paise, observed_paise, status, resolved_by)`.

### E. Riders, dispatch and safety
30. `riders(id, user_id FK UNIQUE, onboarding_status, vehicle_type, masked_contact, payment_account_ref, available, last_online_at, created_at)`.
31. `rider_compliance_docs(id, rider_id FK, document_type, encrypted_object_key, expiry_date, status, reviewed_by)`.
32. `delivery_tasks(id, order_id FK UNIQUE, rider_id FK NULL, status, assigned_at, offered_at, accepted_at, arrived_pickup_at, picked_up_at, delivered_at, expected_rider_pay_paise, final_rider_pay_paise, pickup_code_hash, delivery_code_hash, version)`.
33. `delivery_offers(id, delivery_task_id FK, rider_id FK, expires_at, responded_at, decision, expected_pay_paise, UNIQUE(delivery_task_id,rider_id,expires_at))`; rider may not accept multiple incompatible offers.
34. `rider_locations(id, rider_id FK, delivery_task_id FK, location_geog POINT, recorded_at, accuracy_m, expires_at)` — only if persistence necessary. Prefer **ephemeral Redis TTL** for live location and retain minimal auditable milestones, minimizing precise-location history.
35. `delivery_proofs(id, delivery_task_id FK, method, evidence_object_key NULL, confirmation_hash NULL, captured_at, retention_until)`.

### F. Support and control plane
36. `support_tickets(id, order_id FK NULL, reporter_user_id FK, category, status, priority, assigned_admin_id FK NULL, created_at, resolved_at)` and `support_messages(id, ticket_id FK, sender_user_id FK, body_redacted, attachment_key NULL, created_at)`.
37. `notifications(id, user_id FK, event_type, channel, dedupe_key UNIQUE, payload_redacted_json, status, attempts, delivered_at, created_at)`.
38. `audit_logs(id, actor_id FK NULL, actor_role, action, resource_type, resource_id, before_json_redacted, after_json_redacted, ip_masked, request_id, occurred_at)` append only.
39. `feature_flags(id, key UNIQUE, configuration_json, enabled, updated_by, updated_at)`; fine-grained zone-based rollout.
40. `device_push_tokens(id, user_id FK, platform, token_hash UNIQUE, encrypted_token, last_seen_at, invalidated_at)`.

## 4. Required indexes and invariants
- `GIST(service_zones.polygon)`, `GIST(outlets.pickup_geog)`; published vendor catalog indexes `(outlet_id,available,category_id)` and search `GIN(to_tsvector(...))` where locale supports.
- `orders(customer_id,placed_at DESC)`, `orders(outlet_id,status,placed_at)`, `orders(status,placed_at)`, `order_status_events(order_id,occurred_at)`.
- `delivery_tasks(rider_id,status)`, partial unique active task per rider where product policy permits; geolocation in Redis geo-index or PostGIS recent tracker.
- `payment_provider_events(provider, provider_event_id)` unique; `payment_attempts(provider,provider_order_id)` unique; `order_events_outbox(unique_key)` unique; `ledger_journals(unique_key)` unique; `refunds(provider_refund_id)` unique when not null.
- Cannot capture twice for a payment; `SUM(refunds.amount_paise where not failed) <= captured payment amount`; one completed delivery task per order; one active merchant outlet association per order; no accepted order without appropriate paid/approved pay-on-delivery state.
- Monetary computation: configurable tax policy per classified supply; store tax base/rate/amount per line and fee. Rounding happens **at documented line-level** in paise; aggregate reconciliation must match final charged amount exactly.
- DB transactions take ordered locks by order ID/ledger journal to avoid deadlocks; external gateway calls outside locks; consistent `SERIALIZABLE` or `SELECT FOR UPDATE` for promotional caps and stock reservations.

## 5. Authorization matrix
| Action | Customer | Vendor owner/staff | Rider | Ops support | Finance admin |
|---|---|---|---|---|---|
| Read own orders/address | Own | Only assigned outlet and minimized address per fulfillment | Current assignment only | With purpose and audit | Redacted details |
| Edit menu / outlet hours | No | Scoped authorized members | No | Approval-only override | No |
| Accept order | No | Scoped, active outlet | No | Controlled exception | No |
| Rider job state | No | Pickup confirmation only | Assigned job | Reassign/override audited | No |
| Issue refund | Request | Request investigation | Report incident | Within tier limit | Approve high-value |
| Trigger payout | No | View own statement | View own earnings | No | Dual approval + reconciliation |
| Change commission | No | Cannot self-edit; negotiated | No | No | Super-admin + signed agreement |
| View logs / KYC | Own limited | Vendor relevant | Own limited | Minimized case view | Only needed for financial controls |

Use explicit scopes: `vendor:outlet:read`, `vendor:orders:act`, `rider:assigned:act`, `ops:refund:limited`, `finance:payout:approve`, etc. The backend resolves scopes from the DB, not mutable JWT custom claims alone.

## 6. SQL starter
See `schema_starter.sql` for concrete, runnable **foundation** DDL: users, vendors/outlets, menu, quotes, orders, payment events, delivery tasks, ledger journal, append-only event trail, indexes and invariants. It is a **starter migration**, not all 40 production tables: generate remaining migrations in implementation phases with integration tests and formal review. Do not claim production completeness from the starter alone.

## 7. Event-driven integration contracts
| Event | Trigger | Subscribers |
|---|---|---|
| `payment.captured.v1` | Verified gateway + committed DB change | Order lifecycle, finance reconciliation |
| `order.placed.v1` | Paid order committed | Vendor alerts, SLA monitoring |
| `order.accepted.v1` | Vendor accepts | Dispatch, ETA, customer notification |
| `order.ready.v1` | Vendor taps ready | Rider message / exception timer |
| `delivery.assigned.v1` | Rider accepts | Customer status update |
| `delivery.picked_up.v1` | Verified pickup | GPS sharing, ETA recalculation |
| `order.delivered.v1` | Verified drop | Finance journal, support window, rating eligibility |
| `order.cancelled.v1` | Rule-authorized cancellation | Refund coordinator, finance, customer |
| `refund.updated.v1` | Provider verified result | Ledger, support, customer |
| `payout.completed.v1` | Provider confirmation + ledger | Vendor/rider statement |

Version event payloads, use `event_id`/`aggregate_version`/`occurred_at`/`trace_id`, and require consumers to deduplicate by ID and apply events monotonically per aggregate.

## 8. Data retention and privacy safeguards
Classify phone, address, latitude/longitude, financial details, identity documents and support evidence as sensitive operational data. Encrypt at rest and limit field access; use short-lived signed URLs for images/documents. Define retention matrix with counsel under India's DPDP Act/Rules and tax/financial retention laws. Location tracking only during active work and never marketed as 24/7. Provide consent notices, contact for privacy requests, correction/erasure flows subject to legal constraints, breach incident runbook and vendor processor agreements.
