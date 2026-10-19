# LocalBite — Production Security Hardening & Audit Checklist

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Standard**: OWASP Top 10 API Security / RBI Digital Payment Guidelines  
**Classification**: Security Architecture Reference  

---

## 1. Authentication & Identity Hardening

- [x] **Firebase Token Verification**: Server-side validation of JWT Bearer tokens on every protected route via `FirebaseAuthGuard`. Client claims (`uid`, `phone_number`) verified against backend PostgreSQL user records.
- [x] **Role-Based Access Control (RBAC)**: Strict role decorators (`@Roles('CUSTOMER', 'VENDOR', 'RIDER', 'ADMIN')`) enforced by `RolesGuard`. Role spoofing from client-side payloads is strictly rejected.
- [x] **Privileged Route Protection**: Admin dashboard endpoints (`/v1/admin/*`) reject non-admin tokens with HTTP 403 Forbidden.
- [x] **No Default Credentials**: Zero default administrator accounts, hardcoded passwords, or bypass tokens exist in code.
- [x] **Phone Verification Enforcement**: Unverified phone sessions cannot initiate checkout or accept delivery offers.

---

## 2. Financial & Payment Security Controls

- [x] **Server-Authoritative Pricing**: All item prices, taxes, and delivery fees are calculated strictly server-side in integer paise (1 INR = 100 paise). Client requests cannot submit custom order totals.
- [x] **Razorpay Webhook Signature Verification**: Webhook payload authenticity verified using HMAC SHA-256 against `RAZORPAY_WEBHOOK_SECRET` before processing payment capture events.
- [x] **Webhook Idempotency & Deduplication**: Every incoming webhook event ID (`event_id`) is stored in an idempotent processing ledger. Duplicate webhook deliveries are acknowledged with HTTP 200 without executing duplicate balance credits.
- [x] **Financial Live-Safety Gates**: `PAYMENTS_LIVE_ENABLED`, `REFUNDS_LIVE_ENABLED`, `PAYOUTS_LIVE_ENABLED`, and `MARKETPLACE_TRANSFERS_ENABLED` default to `false`. Verified by `FinancialSafetyService`.
- [x] **Double-Entry Journal Immutability**: All financial transactions update debit and credit accounts simultaneously with balanced sums ($\sum\text{debit} = \sum\text{credit}$). Journal entries cannot be updated or deleted (`CASCADE DELETE` disabled on ledger tables).

---

## 3. Network & Ingress Security

- [x] **TLS 1.3 Ingress**: All inbound traffic enforced over HTTPS with automated TLS certificate renewal via AWS Certificate Manager (ACM). HTTP port 80 automatically redirects to HTTPS port 443.
- [x] **CORS Origin Whitelisting**: Dynamic origin validation restricting browser requests to authorized vendor and admin dashboards (`vendors.localbite.in`, `admin.localbite.in`). Wildcard `*` origins prohibited.
- [x] **Security HTTP Headers (Helmet)**:
  - `Content-Security-Policy`: Disallows unauthorized script injections.
  - `X-Frame-Options: DENY`: Prevents clickjacking.
  - `X-Content-Type-Options: nosniff`: Prevents MIME-type sniffing.
  - `Strict-Transport-Security`: HSTS preload enabled (max-age 31536000 seconds).
- [x] **API Rate Limiting**: NestJS `@nestjs/throttler` configured on public endpoints (e.g., OTP requests: 5 per minute per IP; discovery: 60 per minute per IP).

---

## 4. Container & Operating System Hardening

- [x] **Non-Root Container Execution**: API, worker, and web containers run under unprivileged user `localbite:1001`.
- [x] **Read-Only / Minimal Image Footprint**: Node.js 20 Alpine minimal base image without development utilities (gcc, bash, python stripped from final runtime layers).
- [x] **Graceful Signal Handling**: `dumb-init` PID 1 wrapper handles `SIGTERM` and `SIGINT`, permitting active HTTP requests and queue jobs up to 15 seconds to drain cleanly.
- [x] **Zero Secret Leakage in Images**: Build arguments and secret files excluded from Docker image layer history via `.dockerignore`.

---

## 5. Data Privacy & Sensitive Field Redaction

- [x] **PII Protection**: Full customer phone numbers masked in vendor and rider mobile views (e.g., `+91 98*** **321`).
- [x] **Logger Redaction**: Winston logger middleware automatically sanitizes fields matching `password`, `token`, `secret`, `private_key`, `otp`, `cardNumber`, and `cvv`.
- [x] **PostGIS Coordinate Ephemerality**: Customer precise home location is restricted to the active order window and never broadcast publicly.
