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
