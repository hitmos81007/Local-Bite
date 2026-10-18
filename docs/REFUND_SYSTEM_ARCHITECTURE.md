# Refund System Architecture — LocalBite Platform

## 1. Overview & Policy Rules

The LocalBite Refund System manages partial and full refunds arising from customer cancellations, kitchen stockouts, delivery failures, damaged items, and administrative resolutions.

### Critical Invariants:
1. **Server-Authoritative Integer Currency**: All refund calculations, capacities, and limits are strictly represented in integer paise ($1\text{ INR} = 100\text{ paise}$). Floating point math is strictly forbidden.
2. **Refund Capacity Guard**: Under no circumstances can total processed refunds exceed the net customer payment:
   $$\sum \text{Refunds}_{\text{processed}} + \text{Refund}_{\text{requested}} \le \text{Payment}_{\text{captured}}$$
3. **Double-Entry Financial Balancing**: Every approved refund creates a balanced journal entry in `LedgerService`, debiting customer refunds payable and crediting the gateway settlement clearing account.
4. **Idempotency Guarantee**: All refund mutations require an `Idempotency-Key` or derive a deterministic idempotency key from `refund_req_{orderId}_{amountPaise}_{timestamp}` to prevent duplicate credits.
5. **No Direct Production Gateway Refunds**: In sandbox and test environments, `RazorpayAdapter.createRefund` returns simulated successful refund references without making live external banking calls.

---

## 2. Cancellation & Refund Lifecycle

```text
               Customer Requests Cancellation
               (POST /v1/customer/orders/:id/cancel)
                              │
               Order Status in {PLACED, CONFIRMED}?
               ┌──────────────┴──────────────┐
              YES                            NO
               │                             │
    Kitchen Preparation Started?      Order in Food Prep
    ┌──────────┴──────────┐           or Out for Delivery?
   NO                    YES                 │
    │                     │                  ▼
Auto-Approved       Vendor / Admin     Requires Admin Approval
Full Refund         Manual Review      Partial Refund (Delivery/Item)
(100% capacity)     (Food wastage fee) or Rejection
    │                     │                  │
    └─────────────────────┼──────────────────┘
                          ▼
            Execute Refund Transaction
     ┌──────────────────────────────────────────────┐
     │ 1. Validate remaining refundable capacity     │
     │ 2. Insert Refund record (PENDING)            │
     │ 3. Execute Payment Gateway Adapter refund    │
     │ 4. Post Double-Entry Ledger Transaction      │
     │ 5. Update Refund record to (COMPLETED)       │
     │ 6. Transition Order state & emit Event       │
     │ 7. Record immutable AuditLog                 │
     └──────────────────────────────────────────────┘
```

---

## 3. Refund Types & Policy Table

| Trigger | Eligibility Window | Refund Scope | Deductions / Adjustments |
| :--- | :--- | :--- | :--- |
| **Pre-Confirmation Cancel** | Before vendor accepts order | 100% Full Refund (Food + Packaging + Delivery + Taxes) | ₹0 deduction |
| **Vendor Cancellation** | Item out of stock / kitchen closed | 100% Full Refund | ₹0 deduction; vendor penalization flag if habitual |
| **Missing / Damaged Item** | Within 2 hours of delivery | Item Value + Proportional Tax | Packaging & delivery fee retained unless whole order ruined |
| **Late Delivery / SLA Breach**| Delivery delayed > 45 mins | Delivery Fee Refund or Platform Coupon | Food subtotal retained if food delivered warm & intact |
| **Food Quality Dispute** | Customer complaint verified | Partial or Full Refund | Investigated by Support; vendor payout adjusted if fault proven |

---

## 4. Ledger Double-Entry for Refunds

When a customer refund of ₹150 (15,000 paise) is completed for order `#ORD-9821`:

| Account | Code | Type | Debit (Paise) | Credit (Paise) |
| :--- | :--- | :--- | :--- | :--- |
| **Customer Refunds Payable** | `2100` | Liability | 15,000 | 0 |
| **Payment Gateway Clearing** | `1020` | Asset | 0 | 15,000 |

If the refund results from vendor fault (e.g. spoiled food), the subsequent vendor settlement applies an offsetting recovery:

| Account | Code | Type | Debit (Paise) | Credit (Paise) |
| :--- | :--- | :--- | :--- | :--- |
| **Vendor Settlement Payable** | `2200` | Liability | 12,000 | 0 |
| **Vendor Refund Recoveries** | `4300` | Contra-Expense | 0 | 12,000 |

---

## 5. Security & Abuse Prevention

1. **Velocity Limits**: Maximum of 2 automated refund requests per customer within a 24-hour rolling window. Third requests trigger an mandatory support review ticket.
2. **Maker-Checker Threshold**: Manual refunds initiated by support staff exceeding ₹500 (50,000 paise) require supervisor approval (`ADMIN` or `SUPER_ADMIN` role).
3. **CWE-1236 Defense**: All refund exports to CSV sanitize fields to prevent spreadsheet formula injection.
