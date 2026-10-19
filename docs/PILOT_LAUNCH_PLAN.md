# LocalBite — Controlled Real-World MVP Pilot Launch Plan

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Target Initial Zone**: Defined Urban Street-Food Cluster (Single Delivery Zone)  
**Scale Target**: 10–20 Street-Food Vendors | 5–10 Dedicated Delivery Riders  
**Classification**: Product & Operational Strategy Guide  

---

## 1. Controlled Launch Philosophy

The LocalBite pilot is deliberately scoped to minimize operational exposure, ensure high vendor and customer satisfaction, and validate unit economics before geographic expansion.

### Core Operating Constraints:
1. **Single Operating Zone**: Compact delivery polygon of maximum 2.5 km to 3.5 km radius.
2. **Single-Stall Orders**: Multi-vendor basket consolidation is strictly disabled to prevent food cooling and dispatch complexity.
3. **One Active Order Per Rider**: Batching multiple customer deliveries to one rider is disabled in Phase 11.
4. **Controlled Operating Hours**: Initial lunch window (`12:00 PM – 3:30 PM`) and evening snack/dinner window (`5:30 PM – 9:30 PM`).
5. **Configurable Introductory Commission**: 10% to 15% platform commission on gross food revenue.

---

## 2. Four-Stage Rollout Strategy

```
[ Stage 1: Internal System Verification ] ──► Fictional test accounts & Razorpay Test Mode
                 │
                 ▼
[ Stage 2: Closed Operational Dry-Run ]  ──► 3-5 real food stalls, company staff orders
                 │
                 ▼
[ Stage 3: Controlled Public Pilot ]     ──► 10-20 vetted vendors, limited order capacity
                 │
                 ▼
[ Stage 4: Monitored Expansion ]         ──► Geographic expansion after unit economic validation
```

### Stage 1: Internal System Verification (Current State)
- Execution on staging containers using Razorpay Test Mode and sandbox accounts.
- Zero live card charges; complete end-to-end milestone verification.

### Stage 2: Closed Operational Dry-Run (Duration: 3 Days)
- 3 to 5 select street-food vendors operating live in one physical market cluster.
- Closed testing group of 15 company employees and designated friends/family.
- Physical riders performing live on-road transit with real packaging and temperature validation.
- Supervised order fulfillment testing with real GPS location tracking.

### Stage 3: Controlled Public Pilot (Duration: 14 Days)
- 10 to 20 approved, FSSAI-compliant street-food stalls.
- Customer access unlocked within the approved geofence.
- Daily capacity limit enforced (e.g., maximum 100 orders per day) to prevent overwhelming early vendor capacity.
- Dedicated field operations supervisor stationed in the vendor cluster.

### Stage 4: Monitored Expansion (Post-Review Gate)
- Geographic expansion to adjacent street-food hubs triggered only after meeting success metric targets.

---

## 3. Pilot Success Metrics & Target Thresholds

| Metric | Planning Target (from Blueprint) | Measurement Method | Minimum Acceptable Threshold |
| :--- | :--- | :--- | :--- |
| **Vendor Acceptance Rate** | > 92% | Accepted Orders / Paid Orders Received | $\ge 88\%$ |
| **Median Vendor Response Time** | < 90 Seconds | Timestamp (`CONFIRMED` $\to$ `PREPARING`) | $\le 120$ Seconds |
| **Dispatch Assignment Time** | < 120 Seconds | Timestamp (`PREPARING` $\to$ `ASSIGNED`) | $\le 180$ Seconds |
| **Delivery Completion Rate** | > 95% | Delivered Orders / Confirmed Orders | $\ge 92\%$ |
| **Payment Gateway Success Rate**| > 90% | Captured Orders / Initiated Checkouts | $\ge 85\%$ |
| **Refund Incidence** | < 3% | Refunded Orders / Total Orders | $\le 5\%$ |
| **Customer Support Ticket Rate**| < 4% | Support Tickets / Delivered Orders | $\le 6\%$ |
| **Financial Ledger Balance** | 100.0% | Double-Entry Integrity Check ($\sum D = \sum C$) | Exactly 100.0% (Zero Delta) |

---

## 4. Unit Economics Validation Framework (Per Order Model)

Every completed order must validate positive or near-breakeven contribution margin:

$$\text{Contribution Margin} = (\text{Platform Commission} + \text{Customer Platform Fee}) - (\text{Rider Compensation} + \text{Payment Gateway Fee} + \text{Variable Ops Cost})$$

### Baseline Planning Assumption (₹150 Average Order Value):
- **Vendor Food Revenue**: ₹150.00 (15,000 paise)
- **Platform Commission (12%)**: ₹18.00 (1,800 paise)
- **Customer Platform Fee**: ₹5.00 (500 paise)
- **Gross Platform Revenue**: **₹23.00** (2,300 paise)
- **Customer Delivery Fee (Paid to Rider)**: ₹30.00 (3,000 paise)
- **Platform Rider Top-Up / Subsidy**: ₹10.00 (1,000 paise)
- **Payment Processing Fee (2% + GST)**: ₹3.54 (354 paise)
- **Packaging / Ops Allowance**: ₹2.00 (200 paise)
- **Net Order Contribution Margin**: $₹23.00 - (₹10.00 + ₹3.54 + ₹2.00) = \mathbf{+₹7.46}$

> [!NOTE]
> If on-road delivery costs exceed ₹45 per delivery, the platform must adjust customer delivery fees or vendor minimum basket sizes to prevent chronic negative contribution margin.
