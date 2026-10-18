# Rider Payout Architecture — LocalBite Platform

## 1. Overview & Compensation Model

LocalBite's delivery partner compensation model ensures competitive earnings, transparent distance-based accounting, and instant visibility for delivery partners operating two-wheelers and bicycles across high-density Indian urban clusters.

### Earning Components:
1. **Base Delivery Pay**: Fixed pickup & drop-off allowance per order (typically ₹25–₹35 or 2,500–3,500 paise).
2. **Distance Pay**: Distance pay calculated on GPS road distance between vendor location and customer drop coordinates (₹8–₹12 per kilometer).
3. **Surge & Monsoon Incentives**: Automated bonus multiplier applied during inclement weather, high-demand hours, or dense market conditions.
4. **Customer Tips (100% Pass-Through)**: 100% of customer tips are credited directly to the delivery partner with zero platform deduction or processing fee withholding.
5. **Wait-Time & Multi-Order Drop Compensation**: Additional micro-allowances when kitchen preparation time exceeds SLA.

---

## 2. Earning Finalization Lifecycle

```text
               Order Delivered to Customer
              (POST /v1/delivery/tasks/:id/deliver)
                              │
                              ▼
               [DeliveryService.completeTask]
                              │
               Calculate Delivery Partner Pay:
               ├── Base Pay (Paise)
               ├── Distance Pay (GPS route km * rate)
               ├── Surge Bonus (Active zone multiplier)
               └── Tip (100% customer tip pass-through)
                              │
                              ▼
           Insert RiderEarning Record (PENDING)
                              │
                              ▼
              Post Double-Entry Ledger Entry:
              Debit:  Platform Delivery Expense (Code 5010)
              Credit: Rider Earnings Payable (Code 2300)
                              │
                              ▼
            Weekly / Daily Payout Batching:
            [PayoutsService.createPayoutBatch]
                              │
                              ▼
            Maker-Checker Approval Workflow:
            Maker initiates -> Checker (different Admin) approves
                              │
                              ▼
         Disbursement via Bank Transfer / UPI (Simulated)
```

---

## 3. Maker-Checker Payout Batch Approval

To prevent embezzlement, duplicate payouts, or unauthorized disbursements, LocalBite enforces a strict dual-control protocol:

1. **Batch Creation (`MAKER`)**:
   - A finance operator (`FINANCE` or `ADMIN` role) selects eligible pending rider earnings or vendor settlements.
   - The platform creates a `PayoutBatch` record in `PENDING_APPROVAL` status.
   - The system locks the individual earning records to prevent concurrent batching.
   - `makerUserId` is permanently stamped on the batch.

2. **Batch Verification (`CHECKER`)**:
   - A second, distinct administrator (`SUPER_ADMIN` or senior `FINANCE` controller) reviews total batch amount, bank details, beneficiary count, and ledger balances.
   - **Enforced Invariant**:
     $$\text{checkerUserId} \neq \text{makerUserId}$$
   - If `checkerUserId === makerUserId`, the API immediately rejects the approval with HTTP 403 Forbidden: `"Dual-control policy violation: Payout batch cannot be approved by the administrator who created it"`.

3. **Batch Execution**:
   - Once approved, the batch status transitions to `APPROVED` -> `PROCESSING`.
   - Disbursements are dispatched to RazorpayX / Bank Payout APIs.
   - Once bank confirmation is received, status transitions to `PAID` and individual `Payout` records are marked `SUCCESS`.

---

## 4. Rider Mobile Experience (`/earnings`)

In the rider mobile application:
- **Daily / Weekly Summary**: Live breakdown of completed deliveries, total km ridden, tips earned, and pending payout balance.
- **Trip-by-Trip Transparency**: Detailed view of each completed order showing order number, timestamp, base pay, distance bonus, and customer tip.
- **Payout Disbursement History**: Date, batch reference number, transfer mode (IMPS / UPI), and disbursement status.
