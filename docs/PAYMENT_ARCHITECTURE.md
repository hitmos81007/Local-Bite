# LocalBite — Payment Architecture & Financial Integrity (Phase 06)

This document specifies the payment processing architecture, Razorpay gateway integration, cryptographic verification, webhook deduplication, double-entry ledger integration, and failure recovery protocols for LocalBite.

---

## 1. System Architecture & Responsibility Separation

```text
┌────────────────────────┐                    ┌────────────────────────┐
│  Customer Mobile App   │                    │     NestJS API /       │
│  (React Native / Expo) │                    │    PaymentsModule      │
└──────────┬─────────────┘                    └───────────┬────────────┘
           │                                              │
           │ 1. POST /v1/checkout/initiate                │
           ├─────────────────────────────────────────────►│
           │                                              │ 2. Create Razorpay Order
           │                                              │    (Paise amount, INR)
           │ 3. Return key_id, razorpay_order_id          │
           │◄─────────────────────────────────────────────┤
           │                                              │
           ▼                                              │
┌────────────────────────┐                                │
│   Razorpay Gateway     │                                │
│ (Test Mode / Sandbox)  │                                │
└──────────┬─────────────┘                                │
           │                                              │
           │ 4. User completes payment via UPI / Card     │
           ├─────────────────────────────────────────────►│ 5. Webhook:
           │                                              │    order.paid / payment.captured
           │                                              │
           │ 6. SDK returns payment_id & signature        │
           ▼                                              │
┌────────────────────────┐                                │
│  Customer Mobile App   │ 7. POST /v1/payments/verify    │
│  (PaymentProcessing)   ├───────────────────────────────►│
└────────────────────────┘                                │ 8. Verify HMAC-SHA256 signature
                                                          │ 9. Verify capture state & amount
                                                          │ 10. Atomically transition to PLACED
                                                          │ 11. Post balanced double-entry ledger
                                                          │ 12. Write transactional outbox event
                                                          │
                                   200 OK (Confirmed)     │
                          ◄───────────────────────────────┘
```

### Responsibility Matrix

| Area | Client Responsibility | Server Responsibility |
| :--- | :--- | :--- |
| **Payable Amount** | Displays server-supplied quote | Computes authoritative integer paise |
| **Credentials** | Holds only public `key_id` | Holds secret `key_secret` & `webhook_secret` |
| **Card Data** | Never collected or stored | Never touched (PCI-DSS compliant via Razorpay SDK) |
| **Payment Verification** | Submits provider tokens | Cryptographically verifies HMAC-SHA256 signature |
| **Order Confirmation** | Waits for server confirmation | Authoritatively updates `Order` status to `PLACED` |
| **Financial Ledger** | None | Atomically posts balanced double-entry journals |

---

## 2. Razorpay Gateway Adapter (`RazorpayAdapter`)

The payment provider is isolated behind `RazorpayAdapter` (`services/api/src/payments/razorpay.adapter.ts`). Core ordering logic never interacts directly with low-level Razorpay SDK dependencies.

### Environment & Mode Detection
```typescript
this.keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_localbite_sandbox';
this.keySecret = process.env.RAZORPAY_KEY_SECRET || 'test_secret_localbite_sandbox';
this.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 'test_webhook_secret_sandbox';
```
- **Live / Test Key Mode**: When standard Razorpay test credentials (`rzp_test_...`) are supplied, calls are dispatched to `https://api.razorpay.com/v1/orders`.
- **Sandbox Adapter Mode**: When test keys are omitted, a deterministic sandbox mock adapter activates. It generates standard order and payment IDs and verifies cryptographic signatures safely without network flakiness.

---

## 3. Cryptographic Signature Verification

Verification ensures that client-submitted payment responses were truly signed by Razorpay using our shared secret.

### Formula
$$\text{Expected Signature} = \text{HMAC-SHA256}(\text{razorpay\_order\_id} \mathbin{\Vert} \text{"|"} \mathbin{\Vert} \text{razorpay\_payment\_id}, \text{key\_secret})$$

### Timing-Safe Evaluation
To defend against side-channel timing attacks, comparison is performed strictly via `crypto.timingSafeEqual`:
```typescript
const generated = crypto
  .createHmac('sha256', this.keySecret)
  .update(`${orderId}|${paymentId}`)
  .digest('hex');

const genBuf = Buffer.from(generated, 'utf8');
const sigBuf = Buffer.from(signature, 'utf8');

if (genBuf.length !== sigBuf.length) return false;
return crypto.timingSafeEqual(genBuf, sigBuf);
```

### Pre-Placement Sanity Checks
Even with a valid cryptographic signature, the server executes:
1. **Ownership Validation**: Verifies that the payment attempt belongs to the authenticated customer.
2. **Server-Held Provider Order ID**: Matches `dto.razorpayOrderId` against `paymentAttempt.providerOrderId`.
3. **Provider Amount & Currency Match**: Fetches the payment record from the provider and asserts:
   - `providerPayment.amount === Number(paymentAttempt.amountPaise)`
   - `providerPayment.currency === 'INR'`

---

## 4. Secure Webhook Processing (`POST /v1/webhooks/razorpay`)

Webhooks inform LocalBite of payments completed outside the mobile app or when the client disconnected before callback submission.

### Raw Body Preservation & Signature Check
The raw request payload buffer is preserved before JSON parsing. Verification validates the `x-razorpay-signature` header:
$$\text{Webhook Signature} = \text{HMAC-SHA256}(\text{rawRequestBody}, \text{webhook\_secret})$$

### Deduplication & Out-Of-Order Safety
1. Every incoming webhook stores an entry in `payment_provider_events` using `provider_event_id` as a unique primary key.
2. If `provider_event_id` has already been recorded:
   - If `status === 'PROCESSED'`, the webhook handler returns `HTTP 200 OK` immediately (idempotent no-op).
3. If an older status event arrives after an order is already `CAPTURED` or `PLACED`, terminal states are preserved and never rolled backward.

---

## 5. Double-Entry Financial Ledger Integration (`LedgerService`)

To maintain complete accounting integrity, every captured payment generates an immutable double-entry journal transaction in PostgreSQL.

### Financial Accounts
- `GATEWAY_CLEARING`: Asset / receivable from Razorpay escrow.
- `PLATFORM_PROMO_EXPENSE`: Expense account for platform discounts.
- `VENDOR_PAYABLE`: Liability account owed to the vendor for food and packaging.
- `PLATFORM_REVENUE`: Platform fee and introductory vendor commission.
- `DELIVERY_PAYABLE`: Rider / logistics delivery fee liability.
- `GST_TAX_LIABILITY`: Government tax liability (5% food GST + 18% platform GST).

### Balanced Transaction Rules
$$\sum \text{Debits} = \sum \text{Credits}$$

#### Example Transaction (Subtotal ₹250, Packaging ₹10, Delivery ₹25, Platform ₹3, Discount ₹20, Tax ₹12.50, Commission 15%):
- **Customer Paid**: ₹280.50 (28050 paise)
- **Discount (Platform funded)**: ₹20.00 (2000 paise)
- **Food + Packaging**: ₹260.00
- **Vendor Commission (15%)**: ₹39.00
- **Vendor Net Payable**: ₹221.00 (22100 paise)
- **Platform Revenue**: Platform Fee (₹3.00) + Commission (₹39.00) = ₹42.00 (4200 paise)
- **Delivery Payable**: ₹25.00 (2500 paise)
- **GST Liability**: ₹12.50 (1250 paise)

$$\text{Debits} = 28050 + 2000 = 30050 \text{ paise}$$
$$\text{Credits} = 22100 + 4200 + 2500 + 1250 = 30050 \text{ paise}$$
$$\mathbf{30050 = 30050} \quad \checkmark \text{ (Balanced to the exact paisa)}$$

---

## 6. Payment Idempotency & Edge Case Protocols

| Edge Case | System Behavior |
| :--- | :--- |
| **Double-Tapping Pay** | Idempotency key on `POST /v1/checkout/initiate` reuses the active `PaymentAttempt` and returns the existing order reference. |
| **User Cancels Razorpay Modal** | Mobile shows "Payment Cancelled"; cart and quote remain saved. Pending order remains awaiting payment or expires gracefully. |
| **Client Disconnects After Payment** | Razorpay webhook `payment.captured` arrives, verifies signature, captures payment, confirms order to `PLACED`, and clears customer cart. |
| **Client Callback & Webhook Race** | Database transaction with row-level locks ensures the first one captures and posts ledger entries; the second encounters `paymentAttempt.status === 'CAPTURED'` and short-circuits safely. |
| **Quote Expires During Payment** | Server rejects payment verification if quote TTL expired, flags for automatic refund, and prevents invalid order placement. |
| **Captured But Unfulfillable** | If outlet closes between quote and verification, order transitions to `PAYMENT_EXCEPTION_REQUIRES_REVIEW` with an outbox event. Ledger holds the refund liability until Phase 07/08 refund processing. |
