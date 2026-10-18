# Vendor Settlement Architecture — LocalBite Platform

## 1. Overview & Business Model

LocalBite is engineered for urban Indian street-food vendors and local kitchens. In contrast to legacy food delivery platforms charging 25%–35% commissions, LocalBite operates an introductory vendor commission structure of **10% to 15%** on net food revenue.

### Core Settlement Tenets:
1. **Commission Base**: Commission is assessed *strictly* on gross food revenue. Packaging charges and customer delivery fees are 100% exempt from platform commission.
2. **Packaging Pass-Through**: 100% of packaging fees collected from customers are credited to the vendor without deduction.
3. **Statutory Tax Deductions**:
   - **GST on Commission (18%)**: In accordance with Indian tax laws, 18% Goods and Services Tax is levied on the platform's commission fee.
   - **TCS under GST Section 52 (1%)**: 1% Tax Collected at Source is deducted on net taxable supplies made through the e-commerce operator.
4. **Settlement Frequency**: Weekly or bi-weekly automated settlement cycle ($T+3$ banking days) with real-time on-demand statement generation.

---

## 2. Settlement Calculation Formula

For any settlement period, the net vendor payable is computed as:

$$\text{Net Payable} = \text{Gross Food} + \text{Packaging} - \text{Commission} - \text{GST}_{\text{commission}} - \text{TCS} - \text{Refund Adjustments}$$

Where:
- $\text{Gross Food} = \sum_{\text{delivered}} \text{Item Prices}$
- $\text{Packaging} = \sum_{\text{delivered}} \text{Packaging Charges}$
- $\text{Commission} = \text{round}\left(\text{Gross Food} \times \frac{\text{commissionRateBps}}{10000}\right)$
- $\text{GST}_{\text{commission}} = \text{round}(\text{Commission} \times 0.18)$
- $\text{TCS} = \text{round}(\text{Gross Food} \times 0.01)$
- $\text{Refund Adjustments} = \sum \text{Deductions for verified vendor faults}$

All values are computed and stored as integer paise.

---

## 3. Order-Level Settlement Example

| Item | Calculation / Rate | Amount (INR) | Amount (Paise) |
| :--- | :--- | :--- | :--- |
| **Gross Food Subtotal** | Customer ordered items | ₹400.00 | 40,000 |
| **Packaging Charges** | Vendor packaging fee | +₹30.00 | +3,000 |
| **Gross Vendor Credit** | Food + Packaging | **₹430.00** | **43,000** |
| **Platform Commission** | 10.0% introductory rate | -₹40.00 | -4,000 |
| **GST on Commission** | 18% of ₹40.00 | -₹7.20 | -720 |
| **TCS Deducted** | 1% of ₹400.00 | -₹4.00 | -400 |
| **Refund Adjustments** | No defects or complaints | ₹0.00 | 0 |
| **Net Vendor Payable** | **Credited to Bank Account** | **₹378.80** | **37,880** |

---

## 4. Vendor Portal Settlement Interface (`/dashboard/settlements`)

The vendor web application exposes:
1. **Real-Time Settlement Ledger**: Tabular order-by-order breakdown detailing order number, delivery timestamp, food gross, commission, packaging pass-through, taxes, and net payout.
2. **Aggregated Period Statements**: Summary metrics for current billing cycle, pending disbursements, and historical payout references.
3. **CWE-1236 Compliant CSV Export**: Vendors can download complete monthly statements formatted for tax filing (GSTR-1 & GSTR-8 reconciliation). Special formula injection characters (`=`, `+`, `-`, `@`) are escaped.

---

## 5. Administrative Settlement Controls (`/finance/vendor-settlements`)

Platform finance operators use the Admin Web Console to:
- Review vendor sales across customizable date filters.
- Reconcile commission yields against contract tiers (10%, 12%, 15%).
- Inspect vendor bank account KYC statuses (IFSC, Account Number verification).
- Generate settlement batches for disbursement processing.
