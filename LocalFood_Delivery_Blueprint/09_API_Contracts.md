# 09 — Initial REST, WebSocket and Event API Contracts

**Version:** `/v1`; all requests JSON unless signed media uploads, all dates UTC ISO 8601, all money in **paise** and currency `INR`. Use OpenAPI-generated TypeScript clients; these are **proposed contracts** for implementation review, not a running deployed API.

## 1. Customer endpoints
| Method | Endpoint | Function and permissions |
|---|---|---|
| `GET` | `/v1/config/public` | Safe client config / region / feature flags |
| `GET` | `/v1/locations/serviceability?lat=&lng=` | Serviceability by address/zone (rate limited, no personal logging) |
| `GET` | `/v1/outlets?lat=&lng=&query=&cursor=` | Discover available outlets, categories, ETA ranges and minimum spend |
| `GET` | `/v1/outlets/:outletId` | Vendor profile, verification display details, menus |
| `GET` | `/v1/outlets/:outletId/menu` | Available items, options and version |
| `GET` | `/v1/me` / `PATCH /v1/me` | Private profile; identity from signed auth token |
| `GET`/`POST` | `/v1/me/addresses` | Scoped addresses, validation and consent |
| `PATCH`/`DELETE` | `/v1/me/addresses/:id` | Owner scoped |
| `POST` | `/v1/checkout/quotes` | Server reprices cart, fees and applicability; expires |
| `POST` | `/v1/payment-intents` | Customer authenticated, idempotency key, quote ID only |
| `GET` | `/v1/payment-intents/:id` | Payment status via backend, recovery from redirect/webhook delay |
| `GET` | `/v1/orders?cursor=` | Only authenticated customer's orders |
| `GET` | `/v1/orders/:id` | Owner or resource-scoped permitted actor |
| `POST` | `/v1/orders/:id/cancel-requests` | Evaluate eligibility; may require support |
| `POST` | `/v1/orders/:id/support-tickets` | Submit issue, permitted evidence |
| `GET` | `/v1/orders/:id/receipt` | Server-composed receipts consistent with tax/legal classification |

## 2. Vendor endpoints
| Method | Endpoint | Function |
|---|---|---|
| `POST` | `/v1/vendor-onboarding` | Apply / upload verified doc metadata; admin approval required |
| `GET` | `/v1/vendor/outlets` | User's permitted vendor outlets |
| `PATCH` | `/v1/vendor/outlets/:id` | Scoped schedule/pickup/capacity; location changes may need approval |
| `POST` | `/v1/vendor/outlets/:id/shift-start` | Confirm today's location, availability and capacity |
| `POST` | `/v1/vendor/outlets/:id/pause` | Prevent new quotes without cancelling existing orders |
| `GET` | `/v1/vendor/outlets/:id/orders?state=` | Scoped active order queue |
| `POST` | `/v1/vendor/orders/:id/accept` | Idempotent, version-controlled; prep estimate required |
| `POST` | `/v1/vendor/orders/:id/reject` | Within allowed state; reason required |
| `POST` | `/v1/vendor/orders/:id/preparing` | Versioned state transition |
| `POST` | `/v1/vendor/orders/:id/ready` | Versioned state transition |
| `POST` | `/v1/vendor/orders/:id/pickup-confirm` | Verify assigned rider handoff |
| `POST`/`PATCH` | `/v1/vendor/menu/items` / `.../:id` | Tenant-scoped item maintenance |
| `GET` | `/v1/vendor/settlement-statements?from=&to=` | Tenant-scoped accounting, export |

## 3. Rider endpoints
| Method | Endpoint | Function |
|---|---|---|
| `GET` | `/v1/rider/me` | Rider onboarding/availability/vehicle verification status |
| `PUT` | `/v1/rider/availability` | Online/offline, permitted zone |
| `GET` | `/v1/rider/offers` | Authenticated and available rider offer queue |
| `POST` | `/v1/rider/offers/:id/decision` | Accept/decline before offer expiry; server checks incompatible tasks |
| `POST` | `/v1/rider/tasks/:id/arrive-pickup` | Active assignment only |
| `POST` | `/v1/rider/tasks/:id/confirm-pickup` | Server pickup code or verified merchant handoff |
| `POST` | `/v1/rider/tasks/:id/arrive-dropoff` | Active assignment only |
| `POST` | `/v1/rider/tasks/:id/confirm-delivery` | Delivery code/proof per risk rules |
| `PUT` | `/v1/rider/tasks/:id/location` | Active task only, rate limited, accuracy + timestamp validated |
| `POST` | `/v1/rider/tasks/:id/exceptions` | Breakdown, access denied, no-show, spill with ticket |
| `GET` | `/v1/rider/earnings` | Scoped finalized earnings and payout history |

## 4. Admin & finance endpoints
`GET /v1/ops/orders/live`; `GET /v1/ops/orders/:id/timeline`; `POST /v1/ops/deliveries/:id/reassign`; `GET /v1/ops/vendors/pending`; `POST /v1/ops/vendors/:id/review`; `GET /v1/ops/tickets`; `POST /v1/ops/tickets/:id/resolve`; `POST /v1/ops/refunds/:id/approve`; `GET /v1/finance/ledger/journals`; `GET /v1/finance/reconciliation/cases`; `POST /v1/finance/payout-batches/:id/approve`. Each requires named role grant, reason, audit trail and, for money movement, dual control and fraud thresholds.

## 5. Provider webhooks
`POST /v1/webhooks/payments` and `POST /v1/webhooks/transfers` must accept **provider-signed raw bodies**, verify signature, timestamp / replay protection as supported, persist unique `(provider,event_id)` before ack, then enqueue and retry. Never depend on request body values without signature verification. Return `2xx` after durable ingestion even if async processing waits; request provider retry for failed persistence.

## 6. Sample request/response (planning contract)
```json
{
  "outlet_id": "uuid-outlet",
  "address_id": "uuid-address",
  "items": [
    {"menu_item_id": "uuid-dish", "quantity": 2,
     "option_ids": ["uuid-option-a"], "note": "Mild spice"}
  ],
  "promo_code": "LOCAL10"
}
```

```json
{
  "quote_id": "uuid-quote", "expires_at": "2026-10-08T13:00:00Z",
  "currency": "INR", "food_subtotal_paise": 30000,
  "packaging_paise": 1000, "delivery_fee_paise": 4000,
  "platform_fee_paise": 400, "discount_paise": 1000,
  "tax_total_paise": 1500, "total_paise": 35900,
  "tax_lines": [{"kind": "example-only", "basis_paise": 30000, "amount_paise": 1500}],
  "outlet_id": "uuid-outlet", "quote_version": 1,
  "warnings": []
}
```

**Note:** Example tax entries intentionally carry no hard-coded applicable legal rate; use verified tax policy classifications. Customers never supply `total_paise`, payout, tax rate or vendor commission in the payment creation call.

## 7. Realtime subscriptions
Authenticate WebSocket handshake with short-lived validated auth; allow `customer.order.{orderId}`, `vendor.outlet.{outletId}`, `rider.task.{taskId}`, `ops.zone.{zoneId}` only after strict ownership checks. Event envelope: `event_id`, `event_type`, `aggregate_id`, `aggregate_version`, `occurred_at`, `data` with redacted role-specific fields. On disconnect/reconnect, clients query `GET /orders/:id` or event replay from sequence; do not trust WebSocket as the single durable source of truth.

## 8. Error envelope and HTTP conventions
```json
{"error":{"code":"QUOTE_EXPIRED","message":"Prices may have changed. Review the updated total.","request_id":"req_123","retryable":false}}
```
`400` malformed fields; `401` unauthenticated; `403` authenticated but insufficient role; `404` nonexistent or hidden resource; `409` state/version/idempotency conflict; `410` expired quote where appropriate; `422` valid JSON but invalid business data; `429` throttled; `503` temporary dependency failure. Define `Idempotency-Key` for payment/refund and compatible order-changing POSTs; persist response fingerprint and reject a reused key with a materially different body.
