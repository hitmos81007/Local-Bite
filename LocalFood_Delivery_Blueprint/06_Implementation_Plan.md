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
