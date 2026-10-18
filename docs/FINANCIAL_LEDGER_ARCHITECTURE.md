# Financial Ledger Architecture — LocalBite Platform

## 1. Core Principles

LocalBite implements a double-entry ledger system adhering to standard accounting standards. The ledger provides the financial source of truth for all transactions across customers, vendors, delivery partners, and the platform.

### Fundamental Accounting Invariants:
1. **Integer Arithmetic**: Every monetary value is stored as integer paise ($1\text{ INR} = 100\text{ paise}$). Floating point representations are disallowed in persistence, domain services, and transfer objects.
2. **Double-Entry Balance Constraint**: Every transaction consists of two or more journal entries. The sum of debits must identically equal the sum of credits:
   $$\sum_{i=1}^{n} \text{Debit}_i = \sum_{i=1}^{n} \text{Credit}_i$$
   Transactions that violate this equality fail hard and throw an unrecoverable database transaction rollback.
3. **Immutability**: Ledger journal entries are append-only. Once committed, an entry cannot be modified or deleted. Corrections must be booked as compensating journal entries referencing the original transaction.

---

## 2. Chart of Accounts

| Account Code | Account Name | Type | Normal Balance | Description |
| :--- | :--- | :--- | :--- | :--- |
| `1010` | Bank Operations (Escrow) | Asset | Debit | Primary nodal/escrow operating bank account. |
| `1020` | Payment Gateway Clearing | Asset | Debit | Funds captured by Razorpay pending bank payout settlement. |
| `1100` | Accounts Receivable | Asset | Debit | Pending receivables from corporate or third-party aggregators. |
| `2010` | Customer Wallet / Escrow | Liability | Credit | Customer funds held in escrow until order delivery. |
| `2100` | Customer Refunds Payable | Liability | Credit | Approved customer refund liabilities awaiting gateway clearance. |
| `2200` | Vendor Settlement Payable | Liability | Credit | Net food revenue and packaging payable to street-food vendors. |
| `2300` | Rider Earnings Payable | Liability | Credit | Net delivery compensation and tips payable to delivery partners. |
| `2400` | GST Tax Payable | Liability | Credit | Output GST liability collected on platform commission. |
| `2410` | TCS Tax Payable (Sec 52) | Liability | Credit | Tax Collected at Source (1%) withheld from vendor payouts. |
| `3010` | Platform Equity | Equity | Credit | Retained platform capital. |
| `4010` | Platform Commission Revenue | Revenue | Credit | Commission earned on food items (10–15% introductory rate). |
| `4020` | Platform Delivery Revenue | Revenue | Credit | Delivery fee component retained by platform. |
| `4030` | Customer Surge Fees | Revenue | Credit | Surge and priority delivery fees collected from customer. |
| `5010` | Delivery Partner Subsidies | Expense | Debit | Platform-funded delivery incentives and guaranteed base pay. |
| `5020` | Gateway Processing Fees | Expense | Debit | Merchant discount rate (MDR) paid to Razorpay/banks. |

---

## 3. Order Journal Entry Workflow

Consider an order with the following breakdown:
- Customer Paid: ₹350 (35,000 paise)
- Food Subtotal: ₹250 (25,000 paise)
- Packaging Fee: ₹20 (2,000 paise)
- Delivery Fee: ₹50 (5,000 paise)
- Platform Fee: ₹10 (1,000 paise)
- Taxes (GST): ₹20 (2,000 paise)
- Vendor Commission: 10% on Food = ₹25 (2,500 paise)
- GST on Commission: 18% on ₹25 = ₹4.50 -> rounded to 450 paise
- TCS on Gross Food: 1% on ₹250 = ₹2.50 -> rounded to 250 paise
- Net Vendor Payable: $250 + 20 - 25 - 4.50 - 2.50 = \text{₹}238$ (23,800 paise)
- Rider Pay: ₹45 (4,500 paise)

### Journal Entry 1: Order Payment Captured
| Account Code | Account Name | Debit (Paise) | Credit (Paise) |
| :--- | :--- | :--- | :--- |
| `1020` | Payment Gateway Clearing | 35,000 | 0 |
| `2010` | Customer Escrow Liability | 0 | 35,000 |
| **Total** | | **35,000** | **35,000** |

### Journal Entry 2: Order Delivered & Finalized
| Account Code | Account Name | Debit (Paise) | Credit (Paise) |
| :--- | :--- | :--- | :--- |
| `2010` | Customer Escrow Liability | 35,000 | 0 |
| `2200` | Vendor Settlement Payable | 0 | 23,800 |
| `2300` | Rider Earnings Payable | 0 | 4,500 |
| `4010` | Platform Commission Revenue | 0 | 2,500 |
| `4020` | Platform Delivery Revenue | 0 | 500 |
| `4030` | Platform Convenience Revenue | 0 | 1,000 |
| `2400` | GST Output Tax Payable (18%) | 0 | 450 |
| `2410` | TCS Tax Payable (1%) | 0 | 250 |
| `2400` | Food GST Tax Payable (Passed through) | 0 | 2,000 |
| **Total** | | **35,000** | **35,000** |

$$\sum \text{Debit} = 35,000 \quad \text{paise} \quad = \quad \sum \text{Credit} = 35,000 \quad \text{paise}$$

---

## 4. Ledger Service Interface

```typescript
export interface CreateLedgerEntryInput {
  accountCode: string;
  entryType: 'DEBIT' | 'CREDIT';
  amountPaise: number;
  description?: string;
}

export interface PostTransactionInput {
  transactionType: LedgerTransactionType;
  referenceType: string;
  referenceId: string;
  entries: CreateLedgerEntryInput[];
  notes?: string;
}
```

The database transaction performs runtime validation before persisting:
```typescript
const totalDebit = entries
  .filter((e) => e.entryType === 'DEBIT')
  .reduce((sum, e) => sum + e.amountPaise, 0);

const totalCredit = entries
  .filter((e) => e.entryType === 'CREDIT')
  .reduce((sum, e) => sum + e.amountPaise, 0);

if (totalDebit !== totalCredit) {
  throw new BadRequestException(
    `Unbalanced ledger entry: Debit=${totalDebit} paise, Credit=${totalCredit} paise. Difference must be zero.`
  );
}
```
