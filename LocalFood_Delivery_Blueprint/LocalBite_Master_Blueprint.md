# LOCALBITE

## Complete Food Delivery Startup Blueprint

**India-first | Version 1.0 | 8 October 2026**

**Street-food-first marketplace with a 10–15% introductory vendor commission hypothesis**

This document is a combined founder, product, engineering, design, finance, compliance and launch specification. It incorporates the six-document structure of the uploaded 'Vibe Coding' planning guide, expanded for a real delivery marketplace. LocalBite is a placeholder name. Prices, targets, schedule and budget figures are explicitly illustrative until validated in the selected launch zone. Legal and tax treatment must be checked by qualified Indian professionals.

![Four-client platform architecture](images/architecture.png){width=5.9in}

\newpage

\newpage

# 01 — Product Requirements Document (PRD)

**Project:** LocalBite (working name; rename after trademark/domain clearance)  
**Version:** 1.0 planning baseline | **Date:** 8 October 2026 | **Market:** India  
**Product thesis:** The food delivery app for beloved local street-food vendors, with clear prices, dependable fulfilment, and a fairer commercial model.

## 1. Executive premise
Start in **one neighbourhood/delivery zone**, not across a city. Onboard **10–20 popular, verifiably compliant vendors** with reproducible delivery-friendly food, and serve customers within an initial **2–4 km road-distance radius**, tuned by density, traffic, food travel quality and rider supply. Offer a **negotiated introductory commission of 10–15% on eligible food subtotal**, contractually defining discounts, cancellations, packaging, tax and payout adjustments. Acquire customers through participating vendors' authorized social content, QR codes, referrals and local creators. Scale only after measurable repeat purchasing, vendor reliability, rider utilization and positive order contribution margin.

**Non-goal:** Copy a competitor's brand, assets, source code, pricing claims, or proprietary UI. Competitor apps are benchmarks for convenience, not templates to reproduce pixel-for-pixel.

## 2. Problem and opportunity
- Customers discover famous street food in reels yet cannot reliably order it to home or office, or find fresh menus, availability, trustworthy ETAs and hygienic packaging.
- Small vendors cannot always support the economics or administrative requirements of large aggregators; however, **20–30% commission is a user-provided hypothesis, not a verified universal competitor rate**.
- Vendors may have dynamic opening hours, transient locations, manual inventory, limited staff and uneven packaging capacity.
- Customers expect predictable pricing, refunds, rider communication and live delivery progress regardless of a vendor's size.

## 3. Target personas
| Persona | Needs | Top friction | MVP promise |
|---|---|---|---|
| Neighbourhood foodie, 18–35 | Discover local favourites, quick repeat ordering | Vendor hard to find online | Discover by dish, location and curated collections |
| Busy office/hostel customer | Accurate ETA and affordable basket | Unreliable open status and delivery | Reorder and clear all-in price |
| Owner-operated cart/food truck | Orders without operational overload | Multiple devices, complex menus | Low-friction order acceptance, pausing, clear earnings |
| Delivery rider | Fair assignment, transparent earnings | Long pickup waits, unsafe routing | Simple jobs, verified pickup/drop, support |
| Operations manager | Catch problems early | No single view of paid/accepted/delivered | Live order queue, dispatch and exception handling |

## 4. Value propositions
**Customer:** Famous nearby eats, real menus, honest charges, trackable delivery and reliable issue resolution.  
**Vendor:** Fair introductory terms, self-controlled availability, payout transparency, marketing attribution and no requirement to own sophisticated hardware.  
**Rider:** Clear trip economics, safe workflows, GPS only when relevant, fast exception handling.  
**Platform:** A local demand/supply network with measurable economics, legitimate vendor relationships and reusable software infrastructure.

## 5. Scope and releases
**Pilot/Launch MVP — required (P0):**
1. Customer: location/address selection, reachable vendors, categories, search, menu/modifiers, single-vendor cart, live price breakdown, promotional coupon with guardrails, phone OTP, prepaid checkout/UPI, order status/ETA, tracking, notifications, issue reporting, order history and reorder.
2. Vendor: assisted onboarding/KYC + FSSAI or eligible deemed-registration evidence, operating hours, stall/geolocation, menu & availability, order accept/reject timer, preparation ETA, ready-for-pickup, order history, payout reports and support.
3. Rider: controlled onboarding, online/offline, offer accept/decline, maps/navigation handoff, pickup confirmation, location during delivery, drop-off confirmation, earnings and exception reporting.
4. Ops/admin: vendor approval, catalog moderation, live dispatch board/manual reassignment, refunds with approval limits, risk flags, support tickets, settlement reconciliation and audit logs.
5. Platform: signed payment webhooks, authoritative pricing, idempotent checkout, immutable order snapshots, auditable financial postings, order/dispatch state machines, push/SMS fallback and retry handling.

**Post-pilot P1:** Scheduled orders after vendor readiness, ratings with moderation, in-app chat via masked contact, improved rider auto-dispatch, credits/loyalty, notifications preferences, advanced search and vendor campaign dashboard.

**Later P2:** Multi-vendor orders (only when economics work), subscriptions, group orders, multilingual content, advanced ranking, AI-assisted support, POS integrations, corporate orders, external logistics APIs/ONDC and partner commerce integrations.

**Explicitly excluded from first launch:** Own dark stores/quick commerce inventory, guaranteed 10-minute delivery, cash-on-delivery unless operational controls exist, nationwide rollout, bespoke AI recommendation engine, multi-cart payment splitting, lending to vendors, and unapproved Blinkit/Zepto integrations.

## 6. Functional requirements and acceptance criteria
| ID | Priority | Requirement | Testable acceptance |
|---|---|---|---|
| C-01 | P0 | Discover vendors by delivery address | Show only serviceable active outlets; clearly explain empty zone |
| C-02 | P0 | Browse menu/options | Availability, variants, allergens/veg status when supplied, final option price accurate |
| C-03 | P0 | Server-authoritative cart | Reprice on checkout, warn before replacing sold-out item, prevent mixed-vendor cart |
| C-04 | P0 | Transparent checkout | Food, packaging, delivery, platform charges, discounts, applicable taxes and total visible before pay |
| C-05 | P0 | Prepaid checkout | One idempotent merchant order per successful payment intent; handle failures, duplicates and late webhooks |
| C-06 | P0 | Tracking | Customer can see order milestone and rider location **after pickup**, with appropriate privacy controls |
| C-07 | P0 | Cancellation/refund | Display policy before purchase; reason-based eligibility and tracked refund status |
| V-01 | P0 | Vendor order workflow | Accept/reject before timeout; accept provides prep ETA; active vendor cannot miss order silently |
| V-02 | P0 | Pause stock/vendor | Paused/sold-out items never pass new checkout; already accepted orders preserved |
| V-03 | P0 | Vendor settlement | Statement ties each order to gross, tax, discounts, commission, fees, adjustments and net payout |
| R-01 | P0 | Rider job lifecycle | Offer → accept → arrive pickup → verify pickup → navigate → verify delivery |
| R-02 | P0 | Rider earnings | Expected trip pay shown before acceptance; history matches finalized ledger |
| O-01 | P0 | Ops intervention | Staff can view queues, reassign with audit trail, contact relevant actors, issue controlled refunds |
| SEC-01 | P0 | Authentication/authorization | Backend validates credentials and scopes on **every** private operation |
| FIN-01 | P0 | Payment correctness | Duplicate webhooks cannot create duplicate orders, credits or refunds |
| OPS-01 | P0 | Recovery | Stuck paid/unaccepted orders appear in alert queue and resolve with a documented SLA |

## 7. User stories
- As a first-time customer, I can browse without signing in so I understand options before receiving OTP.
- As a customer, I can choose an accurate map pin/landmark so the rider can find me.
- As a customer, I can compare the **final payable amount** before confirming payment.
- As a customer, if the vendor rejects after payment, I receive an unambiguous cancellation/refund status and estimate.
- As a popular vendor, I can switch an item to unavailable in two taps during a rush.
- As an owner, I can see why a payout differs from sales and download a statement.
- As a rider, I see pickup/drop information only for an assigned trip and can report a closed stall.
- As support, I can reconstruct the timeline of price, payment, handoffs and adjustments without editing history.

## 8. Product rules and decisions
- **One outlet per cart/order** in MVP; multi-vendor orders need distinct batching, split refunds, rider routing and tax logic.
- Guest discovery enabled; OTP required at payment, address persistence and order history.
- Serviceability uses rider-traversable estimated road distance/time, not simply a radius; geofence + vendor-specific max range + live rider capacity.
- Vendor prices are vendor-controlled; the platform records commission basis and cannot unilaterally hide increased menu prices.
- Orders are never created as confirmed purely from the client success screen: payment verification is a server-side workflow.
- Post-payment cancellation uses policy and state-specific rules, never a broad customer-side order deletion.
- Viral or celebrity association is displayed only with permission and verifiable attribution; do not use creator footage without rights.
- Street-food stalls require a stable pickup point, approved alternate point procedure, daily hours and capped preparation load.

## 9. Pilot success metrics (proposed thresholds, not forecasts)
| Measure | Definition | Pilot gate |
|---|---|---|
| Completed orders | Delivered / successfully paid placed orders | >= 95% after stabilization |
| Vendor acceptance | Accepted / valid incoming offers | >= 92% |
| Operational on-time rate | Delivered at or before **committed ETA + 10 min** / delivered | >= 85% |
| Median full delivery time | placed→delivered during active operating hours | Aim <= 40 min; adapt by local conditions |
| Paid order contribution margin | Net platform proceeds - variable fulfillment/transaction/promotion/support costs | Positive over trailing 4 weeks before expanding |
| Customer 30-day repeat | Customers with 2+ orders within first 30 days | Aim >= 25% |
| Refund/complaint incidence | Affected orders / delivered orders | <= 3–5%, then improve |
| Merchant retention | Active pilot merchants still active 60 days later | >= 85% |
| Rider quality | Payout corrections per 100 trips | < 2 |

Gates above are **targets to test**, not guaranteed industry benchmarks. Always segment by zone, merchant, AOV and time of day.

## 10. Dependencies, risks and sign-off
Vendor licensing, operating permits, food safety, payment-provider marketplace onboarding, GST interpretation, invoicing responsibility, runner contracts/insurance, and privacy rights need legal/CA review before go-live. Protect vendor and rider livelihoods via clear and written commercial terms.

**Business owner sign-off required:** Launch city/zone; who funds riders; target average order value; initial budget; whether customer app ships as Android-first or simultaneous iOS; platform fee policy; refund policy; merchant payout frequency; accessibility languages.


\newpage

# 02 — Technical Requirements Document (TRD) and System Architecture

**Baseline:** India-first hyperlocal food-delivery platform; Android-first production launch while maintaining iOS-ready code. Do not build microservices at launch.

## 1. Selected technology stack
| Layer | Decision | Rationale |
|---|---|---|
| Customer app | React Native + Expo, TypeScript | Shared Android/iOS code, fast iterations and native navigation |
| Rider app | React Native + Expo development builds, TypeScript | Location, maps, notifications and job workflow; test actual background-location permissions |
| Vendor portal | Next.js + TypeScript, Tailwind + accessible component primitives | Mobile/tablet-first PWA; no mandatory download for carts |
| Ops/admin | Next.js (separate routes/app) + TypeScript | Dispatch board, finance and moderation operations |
| API | NestJS, Node.js LTS, TypeScript | Modules, validation, guarded endpoints, WebSocket support |
| DB | PostgreSQL 16+ + PostGIS | Transactional orders, ledgers and spatial delivery lookup |
| Query access | Prisma for common records + SQL migrations/queries for PostGIS, locks and ledger | Type safety while preserving advanced relational semantics |
| Async jobs | Redis + BullMQ | Offer expirations, notifications, timeout jobs, reconciliation |
| Realtime | WebSocket gateway backed by Redis pub/sub; event sequence for reconciliation | Live orders and riders without client polling storms |
| Object storage | Private S3-compatible bucket + signed uploads | Menu photos, compliance docs, evidence attachments |
| Auth | Firebase Authentication (phone OTP for consumer/rider; roles owned by backend); MFA for ops | Validated identity with backend-controlled access decisions |
| Payments | Razorpay (subject to commercial approval), UPI/cards, provider webhooks, Route/split settlements only if enabled | Indian payments and marketplace tooling |
| Maps | Google Maps Platform or equivalent licensed provider with clear budget caps | Geocoding, ETA/routing and navigation deep links |
| Notifications | FCM + APNs; transactional SMS via India-DLT-compliant provider; optional WhatsApp via compliant BSP | Redundant operational messaging |
| Monitoring | Sentry + OpenTelemetry-compatible traces + metrics/logging | Investigate failures and latency |
| Infrastructure | India-region managed PostgreSQL, container backend, Redis, object storage and secrets; CDN for images | Data locality and staged scale; finalize provider/region after pricing, security and contract review |
| CI/CD | GitHub Actions + EAS Build/Submit + preview/staging production gates | Repeatable releases |

**Important:** Specific cloud vendor/region and OTP vendor commercial eligibility remain procurement choices, but the database, service boundaries, languages and interfaces above are fixed for v1. Avoid a Firebase Firestore-only backend: orders and settlement require strong relational transactional behavior.

## 2. Architecture: modular monolith + separate clients
![System flow illustration](images/architecture.png){width=5.9in}

**Core modules:** identity/RBAC; customer profiles and addresses; vendors/outlets and KYC; catalog/stock; discover/search; promotions; quote/cart; payments; orders; dispatch/rider; geo/ETA; notifications; support/refunds; financial ledger/payouts; analytics/events; audit/feature flags. Modules own services, tables and events, but deploy together initially.

## 3. Strict boundaries and transaction patterns
- Client-supplied totals, user IDs, commission, payout, roles and statuses are **not trusted**. Validate all on the server.
- `POST /checkout/quotes` computes a short-lived **signed/versioned quote** (5 minutes nominal), including delivery and tax components. Recompute before charging if basket/zone/menu/fees changed.
- `POST /payments/intents` uses a caller idempotency key scoped to authenticated user and cart fingerprint; reserve inventory/merchant capacity with expiration and a transaction.
- Only a **verified, signature-checked and idempotently ingested** provider event may finalize capture; API also polls gateway to recover missing webhooks.
- In the same DB transaction that marks a valid paid order, write an outbox event. Worker publishes to vendor/dispatch and retries independently.
- Never do external HTTP calls inside a DB lock/transaction. Use outbox, provider correlation IDs and retry-safe state transitions.
- Settlement uses **double-entry postings** for cash, merchant payable, rider payable, revenue, fees, tax liabilities, refunds and promotional liabilities. Transactions must balance and be immutable; adjustments are reversing entries.
- A confirmed order stores snapshots of vendor, items, modifiers, address, fee amounts, tax components, commission rules and price policy. Historic statements remain correct after menu edits.
- Location samples from rider are not authoritative for delivering, verifying pickup or changing financial state. Use valid authenticated transitions plus proof.

## 4. Order, payment and dispatch states
**Order:** `PENDING_PAYMENT -> PLACED -> ACCEPTED -> PREPARING -> READY_FOR_PICKUP -> PICKED_UP -> EN_ROUTE -> DELIVERED`. Valid exception transitions: `CANCELLED`, `DELIVERY_FAILED` from eligible non-terminal states, each with actor/reason. Avoid `REFUNDED` as an order state; refund has its own lifecycle.

**Payment:** `CREATED -> PROCESSING -> AUTHORIZED/CAPTURED` or `FAILED/EXPIRED`; `PARTIALLY_REFUNDED/REFUNDED` reflect aggregate refunds; preserve individual payment/refund records. Capture semantics follow the actual provider configuration.

**Rider task:** `SEARCHING -> OFFERED -> ACCEPTED -> ARRIVED_PICKUP -> PICKED_UP -> ARRIVED_DROPOFF -> COMPLETED` with `OFFER_EXPIRED`, `CANCELLED`, `REASSIGNED` and no-show exception records.

**Critical race handling:** A vendor acceptance and customer cancellation arriving together must go through versioned compare-and-set server rules; a rider cannot mark pickup before vendor ready; duplicate `capture` webhook must be no-op after first processed event; driver reassignment must release prior assignment and preserve audit logs.

## 5. Service-level objectives and constraints
| Property | Starting goal | Verification |
|---|---|---|
| API responsiveness | p95 < 400 ms for simple internal endpoints (excluding third-party calls) | Load test at representative concurrent traffic |
| Checkout recovery | 100% paid-uncertain records automatically reconciled or put in alert queue | Failure injection |
| Client crashes | >=99.5% crash-free sessions during pilot | Sentry or equivalent |
| Uptime | >=99.5% monthly pilot backend availability, with incident process | Synthetic checks + alerting |
| Realtime | Vendor new paid order visible/alerted within ~5s under healthy network | WebSocket and push tests |
| Security | No cross-role/cross-vendor data access | Automated adversarial integration tests |
| Data retention | Policy-based retention, encrypted PII, restricted rider live coordinates | Review against DPDP obligations |

**Security:** TLS, secure token storage, Firebase Admin verification, RBAC + tenant ownership checks, deny-by-default policies, secret manager, rate limits/OTP abuse defenses, audit logging, least privilege, presigned uploads, malware/file checks, encryption at rest, separate prod/stage, admin MFA and restricted access, no raw card credentials, API abuse monitoring, automated backups + restore drills. Define data deletion/retention per legal and legitimate operational constraints; never promise unconditional erasure of records required by law.

## 6. Mobile-specific details
Customer and rider apps need explicit handling for offline, poor network, location permission denied and battery restrictions. Rider **background location** should start only during active delivery where legally justified and permissioned; stop immediately afterward; apply update throttling and retention bounds. Push is best-effort and cannot be the only reliable order signal—vendor PWA has periodic fallback refresh and escalation calls/SMS for timeouts. Test Google Play/App Store background location and disclosure rules before release.

## 7. Repo layout
```text
apps/
  customer-mobile/       # Expo / React Native
  rider-mobile/          # Expo / React Native
  vendor-web/            # Next.js mobile-first portal
  admin-web/             # Next.js operations
  api/                   # NestJS monolith modules
  worker/                # BullMQ consumer processes
packages/
  api-contracts/         # OpenAPI generated types and zod schemas
  design-tokens/         # shared colors, typography, spacings
  domain/                # enums, events, policies (no infra deps)
  config/                # eslint, tsconfig, tooling
infrastructure/
  docker/ terraform/ ci/
database/
  migrations/ seed/ sql/
docs/
  product/ architecture/ runbooks/ decisions/
```

## 8. Required environment variable names (values in secret store)
`DATABASE_URL`, `DATABASE_READONLY_URL`, `REDIS_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `PAYMENT_KEY_ID`, `PAYMENT_KEY_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `MAPS_SERVER_KEY`, `MAPS_MOBILE_KEY`, `SMS_PROVIDER_KEY`, `FCM_SERVICE_CREDENTIALS`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `SENTRY_DSN`, `PUBLIC_API_BASE_URL`, `WEB_ORIGIN_ALLOWLIST`, `OTP_RATE_LIMIT`, `NODE_ENV`, `APP_REGION`, `FEATURE_COD_ENABLED`, `FEATURE_AUTO_DISPATCH_ENABLED`.

No secrets in code, mobile bundles, CI logs or docs. App-visible map keys must be platform-restricted; server-only keys never ship in clients.

## 9. External API and webhook contract baseline
All mutating endpoints have auth, idempotency where appropriate, validation and OpenAPI response schemas. Version endpoints under `/v1`. Pagination is cursor-based, errors use stable `code`, `message`, `request_id`, `retryable` fields, and timestamps are UTC ISO 8601 (display in local time). Webhooks verify signatures against **raw payload** and provider event IDs before any mutation. Retries are exponential with jitter; dead-letter queue and operator replay are mandatory.

## 10. Disaster recovery and deployment
Database snapshots and point-in-time recovery as provider permits; daily reconciliation export; restoration rehearsal before launch; staging seeded with synthetic data; canary deployments and rollback runbooks; one-click feature flags to disable coupons, payment methods, new orders or auto-dispatch independently. Limit blast radius with caps on vendor concurrency and rider assignments. Baseline RPO <24h and RTO <4h as pilot targets; improve before multi-city expansion.


\newpage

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
![System flow illustration](images/checkout.png){width=5.9in}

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
![System flow illustration](images/data_model.png){width=5.9in}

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


\newpage

# 04 — UI/UX Design Brief

## 1. Product personality
**Direction:** Familiar delivery-app ergonomics with a distinctive, local-street-food identity. Warm, lively, trustworthy and clean; accessible in bright daylight and on budget Android devices. Prioritize food photography and fast actions over decorative gradients. Do not use competitors' logos, layout assets, art, slogans or proprietary visuals.

**Working brand:** LocalBite (placeholder). Tagline: **Your city's famous bites, delivered.** Validate name, trademark and domain first.

## 2. Design system tokens (initial proposal)
| Token | Value / rule |
|---|---|
| Primary | `#E94B2B` warm chili orange-red; validate contrast for text |
| Primary dark | `#B92D14` for accessible solid button color |
| Background | `#FFFCF7` warm off-white |
| Surface | `#FFFFFF` |
| Main text | `#1B2420` charcoal |
| Secondary text | `#59635E` |
| Accent | `#13795B` fresh green for valid/available status |
| Destructive | `#B42318` plus explicit text/icon |
| Radius | 12px cards / 16px modals / 999px pills |
| Spacing | 4/8/12/16/24/32px scale; >=44x44px touch targets |
| Typography | Inter or platform-native UI; display 28/32, section 20/26, body 16/24, captions 13/18 |
| Iconography | Coherent 24px line icons; status never color-only |
| Motion | 150–250 ms small transitions; honor reduced-motion settings |

Light theme first; dark theme post-pilot. Use semantic color tokens, screen-reader text, meaningful image labels and local-language support architecture even if initial UI English-first.

## 3. Signature product patterns
- **Home:** Sticky delivery location header; search field with dish/vendor intent; horizontally scrollable categories; 'Reel-famous nearby' collection only with documented attribution; cards with genuine photo, live open/closed, preparation time, approximate ETA range and transparent delivery estimate.
- **Vendor card:** 1:1 photo, vendor name, cuisine/category, distance/estimate, ratings only after enough verified orders, "popular locally" claim only with verifiable basis, no invented ratings.
- **Vendor menu:** Image optional, description, veg/non-veg label and declared allergens where available, item availability, modifier sheets and fixed add buttons.
- **Cart:** Sticky CTA stating `Continue • ₹[total]`; itemized cost + optional charges; make user confirmation necessary for any material quote change.
- **Checkout:** Visible address with landmark pin, contact number, delivery instructions, totals including tax components, payment options and support/refund note.
- **Order timeline:** milestone-driven progress, vendor ETA and rider ETA separately; map only when rider pickup confirmed; no fabricated 'live tracking' if no location received.
- **Merchant dashboard:** Large accept/reject targets, high-contrast prep timers, audible/browser notifications with fallback, menu toggles, clear settlement downloadable CSV.
- **Rider dashboard:** Single active action, large navigation button, visible distance/earning offer, quick issue escalation, battery-aware map.
- **Ops dashboard:** Dense but legible order exception table, action history, filtering by urgent state, confirm dialogs for financial actions.

## 4. Layout sketches (description-level wireframes)
**Customer home:** `[Address ▾] [Help]` / `[Search dishes or stalls]` / `[Cuisine icons]` / `[Trending local favourites]` / `[Nearby open stalls cards]` / sticky tabs.  
**Vendor details:** `[Back] [Hero] [Vendor name · status · pickup/ETA]` / `[Popular | Snacks | Drinks]` / `[Item + Add]` / sticky cart summary.  
**Checkout:** `[Delivery to...]` / `[Items and notes]` / `[Offers]` / `[Breakdown food, packaging, delivery, service, tax, discount]` / `[Payment]` / sticky `Pay ₹X`.  
**Tracking:** `[Timeline]` / `[vendor/rider status]` / `[map after pickup]` / `[Need help]` / `[Receipt]`.

## 5. Content and microcopy standards
Be specific and honest. Examples: `Vendor usually responds within 90 seconds`, `Your payment is still being verified. Please don't pay again yet`, `This dish is sold out`, `Rider location last updated 42 seconds ago`, `Refund initiated; bank processing may take longer`. Avoid false scarcity, manipulated discount anchors, undisclosed packaging charges and misleading delivery guarantees.

## 6. Accessibility and localization
- Minimum AA-appropriate contrast, readable on sunlit low-end screens; minimum 16px body in key transactional flows.
- Meaningful tab order and labelled controls; support screen readers and scalable text; focus management for modal sheets.
- Error reasons next to input; icons never alone carry critical state; form progress recoverable after intermittent data.
- Indian address patterns support flat/block, landmark, phone fallback, pin adjustment and complex gated-community entry.
- Local language UI via i18n keys; start with English plus pilot zone language if operationally feasible; currency localized to `₹` and Indian digit grouping.
- Use genuine food imagery with vendor consent and rights clearance. Images should not imply false hygiene certification or celebrity endorsement.

## 7. Quality bar and UX instrumentation
Prototype and test at least 10 actual customers and 5 vendors before release, including lower-connectivity devices. Measure search-to-menu, add-to-cart, checkout started, payment attempts, customer abandonment, vendor accept-time, delivery help taps and refund support journey. Do not log full address, payment details, OTP or precise location into product analytics.

**Design sign-off:** Usability of new customer order, vendor rush-hour order handling and rider no-network recovery must be demonstrated with clickable Figma prototypes before implementation lock.


\newpage

# 05 — Backend Database Schema, Authorization and Financial Data Model

## 1. Principles
PostgreSQL + PostGIS is the **system of record**. Use UTC `timestamptz`, UUID primary keys, integer **paise** for every money amount and ISO `INR` currency. Prevent negative quantities and impossible state transitions with constraints and application-level atomic compare-and-set. Define `created_at`, `updated_at`, `row_version`, `deleted_at` where appropriate, but **do not soft-delete ledgers, payments, order transitions or audit entries**. An authenticated principal can own many role grants, but a vendor staff member may only access approved `vendor_id`/`outlet_id` scopes.

**Data ownership:** All API reads/writes filtered by `actor_id` + authenticated role + resource ownership, never by client-supplied `vendor_id` alone. If using direct DB access from any untrusted client (not recommended), implement verified RLS; backend's controlled DB service account must enforce equivalent tenant scoping and tests.

## 2. Logical ER diagram
![System flow illustration](images/data_model.png){width=5.9in}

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


\newpage

# 06 — Implementation Plan, Milestones and Definition of Done

**Planning assumption:** One experienced full-stack lead, 1–2 mobile/web engineers, 1 designer part time, QA support and a separate operations/vendor acquisition owner. **Estimated 18–24 weeks** to disciplined pilot from a reasonably staffed team, not a fixed guarantee. Solo vibe-coding can take longer and requires independent security/payment testing. Scope is reduced by a controlled **single-zone** launch, manual rider dispatch fallback, one-vendor cart and mobile-first vendor web dashboard.

## 1. Founding discovery, before feature code — weeks 0–2
- Choose launch neighbourhood (walk street, verify customer housing/hostels/offices, food travel quality, delivery routes and peak hours).
- Interview >=20 potential customers, >=10 vendors, >=5 prospective riders.
- Collect honest AOV/packing/prep/delivery cost data for 5+ realistic baskets from each vendor.
- Shortlist first 10–20 compliant vendors; draft written commission, payout, refund, food safety and marketing consent terms.
- Have CA/legal assess FSSAI e-commerce operator obligations, current registration rules, section 9(5) restaurant-service GST, other supply categories, relevant TCS/invoicing and DPDP compliance.
- **Exit:** One validated zone, named pilot merchants, dispatch and compliance owner, business unit economics model and signed product decisions.

## 2. Software milestones and sprints
| Week | Deliverable | Done/acceptance gate |
|---|---|---|
| 1–2 | Repo/monorepo; CI; staging; architecture decisions; design tokens and story map | Test/lint/build pipeline; staging API health check; role permissions specified |
| 3–4 | Schema migration baseline, transaction layer, sample seed data, audit events; auth/RBAC | Migration up/down tested; unauthorized cross-tenant access rejected |
| 5–6 | Vendor onboarding, outlet scheduling, menus, option pricing, basic search and serviceability | Approved vendor can go live, pause, mark sold out; disabled area blocked |
| 7–8 | Customer screens: home, search, vendor, item, cart, address, quotes | Cart price correctness and no stale quote checkout in tests |
| 9–10 | Payment intents, signed webhook ingestion, order state machine, vendor order queue | Double webhook creates one order; payment uncertainty auto recovers |
| 11–12 | Rider app, controlled manual dispatch, pickup/drop verification, basic ETA | Paid order from customer reaches vendor → rider → customer with audit trail |
| 13–14 | Ledger journal, settlement statements, refunds, payout reconciliation, support tickets | Each order financial journal balanced; successful/failed refund verified |
| 15–16 | UX polish, accessibility, notifications, analytics, compliance and fault injection | At least 30 system E2E cases; 5 user usability tests; privacy review |
| 17–18 | Closed beta: 2–5 vendors + 20–50 invited customers in one microzone | 100–200 paid test/pilot orders with full reconciliation and stable operations |
| 19–20 | Pilot broadened to 10–20 vendors; rider scheduling, SLA monitoring | End-to-end guardrails and incident process; daily ops review |
| 21–24 | Tune fees/dispatch/pricing/retention, expand coverage only if unit economics support | Four-week positive contribution margin and reliability gate, or remain at pilot |

These are **overlapping planning ranges**, contingent on engineering capability, approvals and vendor/rider supply.

## 3. Detailed build order and tickets
### Stage A — Technical foundations
- Initialize pnpm/Turborepo, TypeScript configs, ESLint/Prettier, commit hooks and branch protections.
- Add NestJS health/metrics, structured request IDs and env validation.
- Add PostgreSQL extensions/migrations, Redis and outbox worker; separate local/staging/prod configurations.
- Seed fake customer, five outlets, menus, fake riders; synthetic India addresses (not real PII).
- Design role matrix and implement backend guards/integration tests before UI access.
- **Done:** Continuous delivery to staging, no hard-coded secrets, consistent API error schema, DB backup/restore proof.

### Stage B — Vendors and catalog
- Merchant approval data and e-commerce compliance evidence; private document storage; rejection and expiry alerts.
- Merchant schedule and mobile pickup pin; dynamic daily location confirmation for movable vendors.
- Category/item/option CRUD, stock toggles, moderation, photo upload, menu version/immutable order snapshot.
- **Done:** Food item 120 + 20 modifier priced correctly; paused outlet never appears as orderable; onboarding review all audited.

### Stage C — Quotes, checkout and order lifecycle
- Address validation, routing quote, capacity availability, configured fees and taxes, promotion redemptions.
- Checkout quote snapshots/hash; one active payment intent and idempotency fingerprint.
- Gateway SDK and signature-verified webhook, reconciliation job, outbox, vendor new-order alerts and timeout escalation.
- Model orders with explicit transitions, reason codes, optimistic concurrency, payment failure states.
- **Done:** Automated tests for paid/failed/late/duplicate gateway callbacks; no duplicate orders; retry doesn't double-charge; every accepted order ties to captured payment.

### Stage D — Rider/dispatch and customer tracking
- Rider onboarding/authorization, online presence and single-job offers.
- Manual assignment dashboard then optional rule-based ranking by pickup ETA, availability, fairness and rider acceptance history.
- Pickup verification, masked contact, limited GPS sharing, route ETA refresh, drop-off verification and issues.
- Customer milestone timeline and receipt; clear stale-location badge.
- **Done:** Tests for job offer expiry, reassignment, phone network dropout, vendor no-show, customer unreachable and delivery OTP failure.

### Stage E — Finance and operations
- Balanced append-only ledger journals; tax components and commission agreements.
- Refund engine, support ticket workflows, role-dependent approval limits and customer messaging.
- Vendor/rider payouts with settlement attempts, provider events and independent nightly reconciliation.
- **Done:** Daily control totals match provider cash flow, liabilities and settled transfers; ops cannot rewrite past journals.

### Stage F — Launch protection and observability
- Functional smoke E2E: test devices, database migrations in pre-prod, load test, local-language/currency checks.
- Rate limit OTP, gateway calls and refunds; privileged staff MFA and audit review.
- Tracking permissions and privacy notices reviewed; crash monitoring and alert paging.
- Vendor/rider onboarding videos, FAQ, backup phone/WhatsApp support, incident playbooks.
- **Done:** Emergency stop flags work, refunds documented, support coverage during service hours, signed pilot vendors verified, reconciliation is repeated daily.

## 4. Test plan and quality gates
**Unit:** price/tax/discount rules, stale menu invalidation, commission basis, delivery fee caps, state transitions, journal balance.  
**Integration:** auth guards, Postgres transaction/locks, webhook signature, idempotency, Redis job retries and outbox publisher.  
**End to end:** app payment → vendor acceptance → rider pickup → delivery → settlement; all negative edge flows in doc 03.  
**Reliability:** simulated 2G/offline, push disabled, payment callback delayed, Redis down, vendor accepts while auto-timeout triggers, rider background GPS blocked, duplicate retry.  
**Security:** OWASP API/mobile risks, IDOR/tenant escape, replay attacks, admin permissions, storage access and secret scanning.  
**Performance:** peak lunch and dinner load with minimum 3x expected order attempt bursts; check database pool starvation and third-party quota caps.

## 5. Pilot day-by-day operating plan
**T-14 to T-7:** compliance verification; customer recruitment; real menu photography; banking/payment live account; staff/rider training; map route checks.  
**T-7 to T-1:** UAT, test ₹1 sandbox/live transactions as allowed by provider, verify test refunds, perform full settlement dry run; publish return/refund/complaint policy and support number.  
**T0:** open with only 2–5 vendors, limited hours and capped new-order flow, ops staff watch every order.  
**T+1 to T+14:** daily exception review, on-time and AOV tracking, packaging fixes, accept/reject timeouts, one zone at a time.  
**T+15 onward:** add vendors in controlled batches, evaluate retention and contribution margin before marketing spend.

## 6. Post-pilot go/no-go decisions
**Go** if legally ready, completed orders >=95%, no unreconciled payment anomalies beyond the agreed incident window, vendor acceptance >=92%, rider payout error rate low, at least four consecutive weeks of non-negative variable contribution (including properly allocated promos and refunds) and reliable customer support.  
**Hold** if timeouts, vendor packing quality or rider scarcity are unresolved.  
**Stop/pivot** if real rider economics cannot support the proposed price/commission, repeated food safety issues arise, or vendor acquisition lacks a differentiated reason to stay.

## 7. Delivery owner and accountability
| Workstream | Accountable role | Backup |
|---|---|---|
| Merchant onboarding / food safety | Operations founder | Compliance consultant |
| Engineering architecture / security | Tech lead | Independent code reviewer |
| Payment / taxes / payouts | Finance owner + CA | Founder |
| UX / design system | Product designer | PM |
| Rider staffing / dispatch | Logistics operations | Shift supervisor |
| Customer support | Support manager | Ops supervisor |
| Marketing rights and creators | Growth owner | Legal review |

## 8. First 30 concrete implementation tickets
01 scaffold monorepo; 02 CI checks; 03 env validation; 04 JWT verifier; 05 API permissions; 06 PostGIS zones; 07 users/addresses; 08 vendors/documents; 09 outlets/shift management; 10 menu categories/items; 11 option modifier rules; 12 sold-out pause; 13 home/search API; 14 customer location UX; 15 cart persistence; 16 quote pricing; 17 delivery fee quote; 18 tax/discount policy; 19 payment intent; 20 signature webhook; 21 idempotency ledger; 22 paid order transaction; 23 vendor new order UX; 24 accept timeout job; 25 rider offer acceptance; 26 pickup verification; 27 delivery confirmation; 28 customer order timeline; 29 refund reconciliation; 30 ops incident dashboard.

## 9. What an AI coding agent may and may not do
The six documents are the source of truth. A coding agent should implement **one ticket at a time**, show changes + tests + migration plan, never assume secrets, never merge schema alterations without review, never implement unsupervised fund transfers, never self-approve security issues or bypass user acceptance criteria, and never introduce a new framework or database without an architecture decision record. Every completed ticket must include screenshots or device run, tests, API contracts and rollback notes.


\newpage

# 07 — Business Model, Unit Economics, Operations and India Compliance

## 1. Commercial offer and positioning
**Customer positioning:** Reliable access to the food people already travel across town to eat.  
**Vendor offer:** Launch partner package: **10–15% introductory commission** on defined eligible food revenue; transparent vendor-funded vs platform-funded promotions; weekly or agreed settlement subject to provider timing; owned menu edits, rush-mode pause and clear dispute/refund policy; affordable photo/menu digitization and co-marketing. Treat 10–15% as a **negotiated offer**, not a claim that competitors universally charge 20–30%.

**Vendor contract minimum:** Legal identity; food business authorization & hygiene obligation; stall location; hours, accepted-food pack standard; price parity clauses if any (avoid abusive restrictions); commission base & applicable GST; promo allocation; packaging ownership; merchant fault penalties with due process; cancellations; chargebacks; data privacy; IP/media permission; settlement cycle; dispute process; termination and suspension triggers; liability/insurance; complaint escalation.

## 2. Feasibility: example per-order contribution (illustrative only)
This model treats figures as **net of pass-through taxes** and does **not** mistake gross order value for platform revenue. Amounts are hypothetical in INR and should be replaced with actual contractual costs.

| Line item | Healthy basket | Small basket |
|---|---:|---:|
| Food subtotal / GMV | ₹300 | ₹180 |
| Platform merchant commission at 12% | +₹36 | +₹21.60 |
| Customer delivery charge retained by platform | +₹40 | +₹35 |
| Customer platform fee retained | +₹4 | +₹4 |
| **Net platform transaction proceeds** | **₹80** | **₹60.60** |
| Rider pay / fulfillment cost | -₹52 | -₹50 |
| Payment processing | -₹7 | -₹5 |
| Expected refunds / support leakage | -₹5 | -₹5 |
| Promo subsidy (platform-funded) | -₹8 | -₹8 |
| Variable infrastructure/messages | -₹3 | -₹3 |
| **Contribution per delivered order** | **₹5** | **-₹10.40** |

**Interpretation:** Healthy basket contributes only ₹5 before fixed salaries, operations rent, marketing overhead and taxes not already excluded from the model. Small baskets lose money. A low vendor commission can coexist with a sustainable platform only with careful routing, high AOV, basket minimums, efficient rider utilization, transparent delivery fees and restrained discounts. **No guarantee of profit** is implied.

**Break-even fixed expenses (toy illustration):** If monthly fixed cost is ₹4,00,000 and contribution is ₹5 per order, about **80,000 delivered orders/month** are needed to cover fixed expense—clearly impractical for a pilot. At ₹25 contribution, ~16,000/month. This is why launch decisions must use actual delivery costs, paid acquisition and demand density. Exclude any taxes owed to government from available gross proceeds and separately model refunds/chargebacks, gateway fees, cash timing and working capital.

## 3. Target economics levers (test, don't promise)
- One 2–4 km dense delivery zone with reliable pickup clustering.
- Minimum order value or transparent small-cart delivery charge on low baskets; show before checkout.
- Prepare-ahead/just-in-time rider arrival so idle waiting doesn't consume driver economics.
- Cap vendor concurrent workload during peak; protect delivery ETA quality.
- Encourage high-conversion combos that vendors willingly create and price.
- Avoid continuous deep discounting or free delivery that destroys unit economics.
- Negotiate gateway fees, rider insurance and shipment costs as volume grows; track fees net of taxes.
- Use vendor media collaborations as a lower-CAC acquisition channel; obtain rights in writing.

## 4. Demand and vendor acquisition strategy
**Zone selection scorecard (rate 1–5):** Influencer-recognized stalls, dense repeat buyers/hostels, typical AOV, street-food items that survive transit, vendor compliance, rider route safety and parking, peak demand overlap, local competition, merchant willingness to participate. Choose the zone with strongest **density**, not just social-media views.

**Vendor lead funnel:** shortlist 50 → site visit 30 → trial menu/packing 20 → approved compliant 10–20 → active and accepting order 10+. Evaluate actual sales uplift, not vanity video impressions.

**Pilot channels:** on-premise QR menu, consented Instagram creator links/UTMs, vendor-invited launch lists, college/office microcampaigns, first-order offer with capped funding, referral with fraud caps, vendor-provided bundles and neighborhood pop-up tasting (only where permitted). Avoid unapproved customer phone imports or bulk messaging.

**Merchant scorecard:** completion rate, acceptance latency, preparation accuracy, complaint per 100 deliveries, packaging leak rate, repeat ordering, average basket, revenue uplift, payout dispute rate and compliance status.

## 5. Rider operations model
Phase 1 dispatch: 3–6 riders per peak shift **only as staffing hypothesis**, adjustable after observing average orders/hour, trip cycle length, breaks and rider income requirements. If independently contracted riders: fair clear terms and applicable labor/gig-worker requirements, safety training, licenses/insurance where required; no misleading earnings guarantees. An operations dispatcher should have a manual backstop. Pay rider time, distance, peak wait compensation and any legally required benefits transparently; don't push cost pressure into unsafe speeding.

Peak operating procedure: 30 min before peak confirm vendor presence, rider capacity and slot inventory; freeze distant deliveries during rider shortage; alert on new paid order not accepted within specified threshold; rider reassignment within operational SLA; handle rain and traffic by updating promised ETA and delivery charges prospectively, not retrospectively.

## 6. FSSAI: 2026 food vendor changes and marketplace obligations
**Verified official rule change:** From **1 April 2026** FSSAI turnover bands changed: registration up to ₹1.5 crore, state licensing above ₹1.5 crore and up to ₹50 crore, central licensing above ₹50 crore. Street vendors registered with eligible Municipal Corporations or Town Vending Committees under applicable street-vending law may be **deemed registered under FSSAI**; still collect/verifiably retain proper eligibility evidence, and review activities for any further authorizations. Source: Ministry of Health/FSSAI press release [FSSAI 2026 reform](https://www.fssai.gov.in/upload/uploadfiles/files/Press%20Release_FSSAI%20Reforms_130326.pdf) and [PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2239834&lang=1&reg=1).

**Marketplace licensing:** FSSAI's guidelines apply to e-commerce food business operators, and the platform's own appropriate licensing/registration and vendor disclosure requirements must be reviewed for this specific model. Collect accurate FSSAI numbers or deemed-registration evidence, display legally required information, monitor validity, and have food complaint traceability and safety suspension procedures. Source: [FSSAI e-commerce food business guidelines](https://www.fssai.gov.in/upload/advisories/2018/02/5a968f14cc994189.pdf). Check current official regulations and local street vending permits with Indian counsel. A viral vendor is **not exempt from food safety** merely because it is popular.

## 7. GST and payment/tax legal architecture
Under CBIC Circular 167/23/2021-GST, in relevant cases e-commerce operators pay GST on **restaurant services** supplied through them under CGST section 9(5); treatment differs for other goods/services not covered by that notification, and TCS rules may differ. Source: [CBIC Circular 167/23/2021-GST](https://cbic-gst.gov.in/pdf/Circular-167-17-12-2021-GST.pdf). **Do not hard-code a universal tax rate or allocate all tax liability to vendors.** Ask a GST CA to classify every food/service product, platform service, packaging/delivery charge and special vendor situation; verify applicable rates as at launch and invoice issuer for each supply.

Payment gateway: use Indian marketplace-capable provider with signed webhooks and authorized split/payout facility. Razorpay Route is one option; provider acceptance, settlement controls and fees require contract approval. Source: [Razorpay Route](https://razorpay.com/route/). Do not act as an unlicensed payment aggregator or improvise escrow. Payments, commission taxes and vendor/rider payables each require reconciled separate ledger accounts.

## 8. Privacy, consumer rights, labor and tax checklist
- India's DPDP Act 2023 and notified DPDP Rules 2025 have phased commencement provisions; review obligations applicable at actual launch: clear purpose-specific notice, rights handling, retention, processor contracts, breach response, age-related safeguards and security. Source: [Government PIB on notified Rules](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190655&lang=2&reg=48).
- Consumer Protection (E-Commerce) Rules 2020 and other consumer law require accurate disclosures and grievance handling. Source: [Department of Consumer Affairs official rule list](https://consumeraffairs.nic.in/acts-and-rules/consumer-protection/consumer-protection). Avoid dark patterns, fake ratings, exaggerated discount claims and hidden charge revelation.
- Confirm business entity, local registrations, GST registration/returns, trade and shop requirements, staff/rider contracts, workplace safety, insurance, local labor/social-security rules and grievance officer details with professionals.
- Test all jurisdictions/localities separately; street vendor rights and permitted vending zones are municipal/area-specific.

## 9. Financial reporting and control daily ritual
Each day reconcile **captured customer payments** ↔ **confirmed order gross payable** ↔ **pass-through tax liabilities** ↔ **commission/platform proceeds** ↔ **vendor payables** ↔ **rider payables** ↔ **refunds and credits** ↔ **gateway settlements and payout transfers**. Alert if any mismatch, delayed transfer, refund overrun, unexpected negative balance or missing webhook. Do not transfer payouts against a mutable spreadsheet; reconcile and approve through the ledger workflow.

## 10. Expansion and partnership reality
- **Phase 1 validation:** one zone with repeat customers, compliant vendors and variable positive unit economics.
- **Phase 2:** additional nearby zone, restaurants/cafes, semi-automated dispatch, vendor campaigns, robust payouts and independent delivery supply.
- **Phase 3:** pitch third-party logistics, ONDC network integration or other providers **if the commercial APIs and permissions are available**. ONDC is an existing network of buyer/seller/logistics participants ([official list](https://www.ondc.org/pages/network-participants.html)), but joining requires protocol, legal and operational work.
- **Strategic investor/quick-commerce collaboration:** Approach major quick-commerce businesses with measured retention, cost per order, zone margins, merchant supply rights and integration readiness. No Blinkit/Zepto integration, funding or distribution should appear in launch forecasts without an executed agreement.

## 11. Risks and mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| 10–15% fee underfunds fulfillment | Cash burn | Basket floor, real delivery charges, narrow zone, weekly cohort P&L |
| Vendors cannot handle spikes | Cancellations | Capacity caps, queue throttling, fallback order pause |
| Viral fame does not convert | Poor retention | A/B authentic menus; marketing attribution; first-order and 30-day repeat cohort |
| Stall relocation/unlicensed vending | Failed pickup/compliance | Shift location verification, document validation, suspensions and local permits |
| Low rider supply | Late deliveries | Peak shift commitments, backup dispatcher, transparent serviceability cuts |
| Packaging spoils food | Refunds/reputation | Travel-ready items only, packaging trial, vendor scorecard |
| Fraud/duplicate payment | Financial loss | Server verification, idempotency, strict journal and reconciliation |
| Customer abuse/refund abuse | Margin leakage | Evidence-based tickets, per-user caps, human review and fair appeals |
| Social content rights issues | Legal/reputation | Written vendor/creator usage permission and explicit labels |
| No big partner agrees | Growth blocked | Standalone sustainable plan and alternative logistics providers |


\newpage

# 08 — AI Coding Agent: Implementation Contract and Prompt

## Paste this as the project's top-level agent instruction

> You are the staff software engineer implementing an India-first hyperlocal street-food delivery marketplace named LocalBite (working title). Follow the six approved project documents in `docs/` as source of truth and `07_Business_Operations_Finance_Compliance.md` for operating constraints. Do not copy proprietary competitor assets. Build only the next approved implementation ticket. The MVP consists of customer and rider React Native Expo applications, mobile-first vendor PWA, admin dashboard and a NestJS modular monolith with PostgreSQL/PostGIS and Redis. All money is integer paise and all checkout prices are authoritative on the server. Order creation requires server-verified payment. Use signed, idempotent provider webhooks, outbox events, immutable order price snapshots, guarded order-state transitions, append-only balanced accounting and role-scoped authorization. Never bypass compliance checks or hard-code a universal GST rate. Stop when a business or legal rule is ambiguous. Before committing, write acceptance tests, run lint/typecheck/tests, explain security and data migration impacts, and provide steps to verify the screen/API manually. Do not mark tasks complete without a working end-to-end demonstration.

## Reusable ticket template
**Ticket ID / title:**  
**Business requirement reference:**  
**Scope:** One feature and its backend/frontend dependencies.  
**Inputs and constraints:** Known API schemas, state transitions, roles and UI components.  
**Acceptance cases:** Positive and negative tests, mobile/network edge cases.  
**Migration changes:** SQL/up/down/backfill, test data compatibility.  
**Security review:** IDOR, permissions, PII handling, provider secrets.  
**Observability:** Event names, request IDs, alerts.  
**Definition of done:** Unit + integration + E2E, screenshots/device flow, rollout flag and rollback plan.

## Recommended first agent tasks
1. Generate only the monorepo skeleton, README, ADR and CI checks; return changes for review.
2. Generate the database baseline migration and test against isolated PostgreSQL 16/PostGIS; do **not** create user-facing screens first.
3. Implement Firebase token verification, core user resolution and resource-scoped role guards; add tenant isolation tests.
4. Implement vendor/outlet and menu APIs with seed data and robust pause/available controls.
5. Implement quote pricing engine with fixture-based tests for variants, taxes and stale menu.
6. Add signed payment webhook event ingestion with replay tests before customer payment UX.

## Never let a coding agent invent
Payment provider credentials; tax rates; FSSAI proof or registration status; production vendor data; actual legal terms; payout authorization; rider identity; user consent; external partnerships; expected app-store approval; proof that code is production-safe merely because it compiles.

## Change management
Every new feature proposal must update PRD requirement ID, app flow screen/state, API contract, schema/migration as needed, security permissions, tests and rollout plan together. Prefer decision records to speculative rewrites. Implement measured rollout flags by delivery zone and app version.


\newpage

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
