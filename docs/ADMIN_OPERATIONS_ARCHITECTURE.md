# Admin Operations Architecture — LocalBite Platform

## 1. Executive Summary
The Administrative Operations System provides platform operators, support agents, and finance controllers with full operational observability, intervention capabilities, and administrative control over the hyper-local food delivery lifecycle. The architecture enforces least-privilege role-based access control (RBAC), multi-channel partner support, audit logging, emergency feature toggles, and dual-control administrative actions.

---

## 2. Security & Role-Based Access Control (RBAC)

The administrative system strictly segregates privileges using server-authoritative JWT verification and database-backed role validation:

| Role | Access Scope | Permitted Actions |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | Platform-wide | All operations, system configuration, feature switch overrides, payout batch approvals. |
| `ADMIN` | General Ops | Order management, support ticket resolution, refund approvals (within threshold), vendor onboarding. |
| `OPERATOR` | Daily Dispatch | Dispatch monitoring, ticket triage, order status investigations. |
| `FINANCE` | Accounting & Payouts | Ledger inspection, vendor settlement statements, payout batch creation, maker-checker authorization, bank reconciliation. |
| `SUPPORT` | Customer Care | Ticket triage, replying to customer/vendor/rider tickets, internal staff notes, recommending cancellation/refunds. |

### Enforced Security Invariants:
1. **Server-Side Enforcement**: All administrative endpoints under `/v1/admin/*` and `/v1/ops/*` are guarded by `FirebaseAuthGuard` and `RolesGuard`. Client-side presentation gating is strictly cosmetic.
2. **Dual-Control (Maker-Checker)**: Payout batch authorization requires that the approving administrator (`checkerUserId`) cannot be the administrator who created the batch (`makerUserId`).
3. **Internal Note Redaction**: The `isInternal` flag on support thread messages is stripped server-side whenever tickets are requested by non-admin roles (customer, vendor, rider).

---

## 3. Unified Support Desk Architecture

The support desk addresses inquiries from customers, street-food vendors, and delivery partners across a single normalized domain schema:

```text
[Customer / Vendor / Rider App]
              │
              ▼ POST /v1/support/tickets
     [SupportController]
              │
              ▼
       [SupportService] ──► Persist Ticket & Initial Message (Prisma)
              │          ──► Emit Domain Event: SUPPORT_TICKET_CREATED
              ▼
   [Unified Ops Support Desk] (/ops/support)
     ├── Triage Queue (Filter by status, category, priority)
     ├── Assignment to Administrator (POST /v1/ops/support/tickets/:id/assign)
     ├── Message Thread (Internal Investigation Notes vs. Partner Communication)
     └── Resolution Workflow (POST /v1/ops/support/tickets/:id/resolve)
```

### Ticket Categorization:
- **Customer**: `FOOD_QUALITY`, `PACKAGING_DAMAGE`, `DELAYED_DELIVERY`, `WRONG_ITEMS`, `PAYMENT_DISPUTE`, `ORDER_CANCELLATION`.
- **Vendor**: `STORE_HOURS_ISSUE`, `COMMISSION_QUERY`, `SETTLEMENT_INQUIRY`, `RIDER_DISPUTE`.
- **Rider**: `PAYOUT_ISSUE`, `DISTANCE_ANOMALY`, `ACCIDENT_ASSISTANCE`, `INCORRECT_EARNINGS`.

---

## 4. Emergency Kill Switches & Feature Flags

The `FeatureFlagsService` provides server-authoritative dynamic configuration with immediate in-memory caching and PostgreSQL persistence:

1. `disable_new_checkouts`: Temporarily pauses consumer checkout gateway during extreme monsoon downpours or regional supply chain outages.
2. `disable_payout_execution`: Pauses automated disbursements during banking gateway API degradations.
3. `emergency_maintenance_mode`: Renders maintenance banners and suspends state mutations across customer and vendor interfaces.
4. `auto_refund_under_threshold`: Enables instantaneous automated refunds for low-value cancellations without manual administrative review.

Every feature flag modification is saved with an append-only `AuditLog` entry storing `previousConfiguration`, `newConfiguration`, and `actingUserId`.

---

## 5. Audit Logging Architecture

All sensitive administrative events (status modifications, refunds, feature switches, payout batch transitions, and ledger adjustments) trigger an immutable audit trail:

```prisma
model AuditLog {
  id         String   @id @default(uuid())
  action     String   // e.g. "REFUND_PROCESSED", "PAYOUT_APPROVED", "FEATURE_FLAG_UPDATED"
  entityType String   // "Order", "Refund", "PayoutBatch", "FeatureFlag"
  entityId   String
  userId     String   // Acting administrator
  metadata   Json     // Full snapshot of action payload, reason, prior state
  occurredAt DateTime @default(now())
}
```

Audit records are append-only. No administrative interface or database role allows updating or deleting audit logs.
