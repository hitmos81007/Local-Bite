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
