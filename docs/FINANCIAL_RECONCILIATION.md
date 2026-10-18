# Financial Reconciliation Engine — LocalBite Platform

## 1. Overview & Objectives

The Financial Reconciliation Engine continuously audits and reconciles transactional data across three distinct financial layers:
1. **Internal Application Records**: Order transactions, payment attempts, and refunds in the PostgreSQL database.
2. **Double-Entry General Ledger**: Balanced journal entries recorded by `LedgerService`.
3. **External Gateway & Bank Statements**: Settlement clearing feeds and webhook events from Razorpay / banking nodal accounts.

The objective is zero undetected financial drift, rapid anomaly identification, and auditable discrepancy resolution.

---

## 2. Three-Way Matching Architecture

```text
       [Internal Orders & Payments]          [Double-Entry Ledger]
                 │                                    │
                 └────────────────┬───────────────────┘
                                  │
                                  ▼
                    [Reconciliation Engine]
                                  ▲
                                  │
                    [Gateway Settlement Files]
                    (Razorpay Webhooks & Statements)
```

### Automated Match Rules:
1. **Amount Invariance**: Internal `amountPaise` must identically equal the gateway statement `amount_paise`.
2. **Status Alignment**: A captured payment in the database must correspond to a settled or authorized transaction at the gateway.
3. **Fee & Tax Verification**: Gateway processing fee (MDR) and GST deducted by the payment aggregator must match calculated expectations within permissible rounding tolerance ($\le 1\text{ paisa}$).
4. **Refund Consistency**: Every internal refund record must correspond to a valid gateway refund reference ID.

---

## 3. Discrepancy Case Management

When discrepancies or anomalies are detected, the engine automatically flags a `ReconciliationCase` for finance investigation:

| Discrepancy Type | Root Cause Scenario | System Action | Resolution Workflow |
| :--- | :--- | :--- | :--- |
| `UNMATCHED_GATEWAY_TXN` | Payment captured at gateway, but customer dropped connection before checkout webhook arrived. | Create case; freeze related order from auto-cancellation. | Verify gateway receipt; trigger manual order confirmation or issue immediate refund. |
| `AMOUNT_MISMATCH` | Gateway captured different amount due to coupon / currency misconfiguration. | Flag case with high priority; halt vendor settlement. | Reconcile journal entry; recover difference or refund customer. |
| `UNMATCHED_INTERNAL_ORDER` | Database marks order paid, but gateway record is absent or failed. | Critical alert; immediate operations intervention. | Investigate payment log; contact payment aggregator; pause food preparation. |
| `LEDGER_DRIFT` | Imbalance detected between sub-ledger accounts and bank clearing balances. | Suspend automated payout batch execution via Feature Flag. | Perform ledger reconciliation audit; post corrective journal entry. |

---

## 4. Manual Discrepancy Resolution Protocol

Finance controllers resolve reconciliation cases through `/finance/reconciliation` in the Admin Web application:
1. **Inspection**: The operator reviews the order details, internal ledger entries, and gateway transaction dumps side-by-side.
2. **Resolution Action**:
   - `RECONCILE_AND_ADJUST`: Posts a compensating ledger entry with notes explaining the variance.
   - `INITIATE_REFUND`: If funds were captured without an order, triggers an automated gateway refund.
   - `MARK_RESOLVED_MANUAL`: Documents bank reference confirmation or settlement clearance.
3. **Audit Trail**: Every resolution requires mandatory notes and records the resolving administrator's user ID and timestamp.
