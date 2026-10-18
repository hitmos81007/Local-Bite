# LocalBite Authentication, Identity Management & Role-Based Access Control Architecture

## 1. Overview & Architectural Principles

LocalBite implements a **decoupled, server-authoritative authentication and authorization model** tailored for India's high-density street-food ecosystem.

```mermaid
flowchart TD
    subgraph Clients["Client Presentation Tier"]
        CM["Customer Mobile<br/>(Expo / React Native)"]
        RM["Rider Mobile<br/>(Expo / React Native)"]
        VW["Vendor Web<br/>(Next.js 14 App Router)"]
        AW["Admin Web<br/>(Next.js 14 App Router)"]
    end

    subgraph IdentityProvider["Identity Provider (External)"]
        FA["Firebase Authentication<br/>(Phone OTP & Email Auth)"]
    end

    subgraph Gateway["NestJS API Gateway Boundary (/v1/*)"]
        FAG["FirebaseAuthGuard<br/>(Token Verification)"]
        RG["RolesGuard<br/>(PostgreSQL Role Authority)"]
        VMG["VendorMemberGuard<br/>(Stall Ownership Check)"]
        RAG["RiderApprovedGuard<br/>(Onboarding Status Check)"]
        CTRL["Auth / Users / Ops / Rider Controllers"]
    end

    subgraph Storage["Authoritative Storage Tier"]
        PG[("PostgreSQL 16+<br/>users, role_grants,<br/>vendor_members, riders")]
        AL[("audit_logs<br/>(Immutable Audit Trail)")]
    end

    CM -->|1. Phone OTP Verification| FA
    RM -->|1. Phone OTP Verification| FA
    VW -->|1. Merchant Login| FA
    AW -->|1. Operator Login| FA

    FA -->|2. Issues ID Token (JWT)| CM
    FA -->|2. Issues ID Token (JWT)| RM
    FA -->|2. Issues ID Token (JWT)| VW
    FA -->|2. Issues ID Token (JWT)| AW

    CM -->|3. Bearer Token + Request| FAG
    RM -->|3. Bearer Token + Request| FAG
    VW -->|3. Bearer Token + Request| FAG
    AW -->|3. Bearer Token + Request| FAG

    FAG -->|4. Decodes UID & Claims| RG
    RG -->|5. Queries Authoritative Roles| PG
    RG --> VMG
    VMG --> RAG
    RAG --> CTRL
    CTRL -->|6. Logs Auth Events| AL
```

### Core Architecture Invariants

1. **Clear Split of Responsibilities**:
   - **Firebase Authentication** is responsible **solely** for external identity verification (SMS OTP delivery, phone verification, and cryptographic ID token issuance).
   - **PostgreSQL** is the **sole source of truth** for user records, authorization roles (`role_grants`), merchant stall memberships (`vendor_members`), rider onboarding statuses (`riders`), and account suspension states (`status = 'SUSPENDED'`).
   - Tokens submitted by clients are decoded to obtain `auth_provider_uid`. Roles or actor IDs submitted in request bodies or custom claims are **never trusted**.

2. **Server-Side Phone Normalization (E.164)**:
   - All Indian phone numbers are strictly validated against `/^\+91[6-9]\d{9}$/` and normalized to standard E.164 format via `@localbite/shared-types` (`normalizeIndianPhone`).

3. **Multi-Tenant Stall Isolation**:
   - Merchant users can hold memberships across multiple street-food stalls with distinct roles (`OWNER`, `MANAGER`, `STAFF`).
   - All stall operations are gated by `VendorMemberGuard`, ensuring users only access stalls where they hold an active membership.

4. **Cryptographic Single-Use Invitations**:
   - Staff members are invited via unguessable, high-entropy 32-byte cryptographic tokens (`crypto.randomBytes(32)`).
   - Only the SHA-256 hash is persisted to `vendor_invitations.token_hash`.
   - Invitations expire automatically after 7 days and become single-use upon acceptance.

5. **Immutable Audit Logging**:
   - Critical authentication and administrative actions (`USER_PROFILE_UPDATED`, `VENDOR_STAFF_INVITED`, `VENDOR_INVITE_ACCEPTED`, `RIDER_ONBOARDING_DECISION`, `USER_STATUS_CHANGED`) are immediately logged to the `audit_logs` table with automated data redaction.

---

## 2. Security Roles & Authorization Model

LocalBite defines 8 canonical role types in `@localbite/shared-types` and PostgreSQL:

| Role Name | Scope | Description |
| :--- | :--- | :--- |
| `CUSTOMER` | Platform | Regular consumer placing orders, managing delivery addresses. |
| `VENDOR_OWNER` | Vendor Stall | Street-food stall owner; full operational and staff invite rights. |
| `VENDOR_MANAGER` | Vendor Stall | Kitchen manager; order management, staff invite rights. |
| `VENDOR_STAFF` | Vendor Stall | Line cook / cashier; order preparation and terminal access only. |
| `RIDER` | Platform | Delivery partner subject to onboarding approval. |
| `ADMIN_OPS` | Platform | Operations personnel; rider document review, dispatch moderation. |
| `FINANCE_ADMIN` | Platform | Finance and accounting personnel; ledger tie-outs, payouts. |
| `SUPER_ADMIN` | Platform | Root administrator; full bypass and system configuration access. |

### Role Hierarchy & Evaluation Rule

Roles are evaluated server-side in `RolesGuard`:
1. If user status is `SUSPENDED` or `CLOSED`, all non-public requests are rejected with `403 Forbidden` (`ACCOUNT_SUSPENDED`).
2. If the user holds `SUPER_ADMIN`, platform-wide permissions are granted.
3. Otherwise, active grants in `role_grants` are checked against the endpoint's `@Roles(...)` metadata.
4. For vendor endpoints with `@RequireVendorAccess()`, `VendorMemberGuard` verifies that `vendor_members` contains an active entry matching the target `vendorId`.
5. For rider dispatch endpoints, `RiderApprovedGuard` verifies that `rider.onboarding_status === 'APPROVED'`.

---

## 3. API Contract Specifications (Phase 03)

### Identity Synchronization (`POST /v1/auth/sync`)
- **Headers**: `Authorization: Bearer <idToken>`
- **Body**: `{ phone_e164?: string, email?: string, display_name?: string, role_hint?: 'customer' | 'rider' }`
- **Behavior**: Verifies Firebase ID token, upserts internal `users` row, provisions default role grant, and returns hydrated `AuthenticatedUser`.

### Current User Profile (`GET /v1/auth/me` & `GET /v1/users/me`)
- **Headers**: `Authorization: Bearer <idToken>`
- **Response**: `{ status: 'ok', user: AuthenticatedUser }`

### UI Permissions Query (`GET /v1/auth/permissions`)
- **Headers**: `Authorization: Bearer <idToken>`
- **Response**: List of capability strings, e.g. `['role:customer', 'vendor:uuid:owner']`.

### Staff Invitation Generation (`POST /v1/auth/vendor/invite`)
- **Guards**: `@Roles(RoleType.VENDOR_OWNER, RoleType.VENDOR_MANAGER, RoleType.SUPER_ADMIN)`
- **Body**: `{ vendor_id: string, email: string, role: 'manager' | 'staff' }`
- **Response**: `{ status: 'ok', invite: { invite_id: string, raw_token: string, expires_at: string } }`

### Staff Invitation Acceptance (`POST /v1/auth/vendor/accept-invite`)
- **Guards**: `FirebaseAuthGuard`
- **Body**: `{ token: string }`
- **Behavior**: Verifies token hash, expiration, and single-use status; adds user to `vendor_members`; returns updated membership.

### Rider Application Review (`POST /v1/ops/riders/:id/review`)
- **Guards**: `@Roles(RoleType.ADMIN_OPS, RoleType.SUPER_ADMIN)`
- **Body**: `{ status: 'approved' | 'suspended' | 'rejected', reason: string }`
- **Behavior**: Updates rider onboarding status, writes audit log.

### User Account Moderation (`POST /v1/ops/users/:id/status`)
- **Guards**: `@Roles(RoleType.ADMIN_OPS, RoleType.SUPER_ADMIN)`
- **Body**: `{ status: 'active' | 'suspended' | 'closed', reason: string }`
- **Behavior**: Modifies user state in PostgreSQL, invalidates session capabilities.

---

## 4. Frontend Application Integration Matrix

| Application | Entry Screen | Auth Provider | State & Gating Logic |
| :--- | :--- | :--- | :--- |
| **`apps/customer-mobile`** | `WelcomeScreen` | `AuthContext` | Phone OTP flow, 30s resend cooldown, guest browsing mode, mandatory profile setup on first login. Suspended users routed to `SuspendedScreen`. |
| **`apps/rider-mobile`** | `RiderWelcomeScreen` | `RiderAuthContext` | Phone OTP flow, onboarding status polling (`PENDING`, `APPROVED`, `SUSPENDED`, `REJECTED`). Unapproved riders gated from dispatch terminal. |
| **`apps/vendor-web`** | `VendorLoginPage` (`/login`) | `VendorAuthContext` | Email login / test accounts, multi-vendor switching dropdown, single-use invite generator modal, `/accept-invite` token input, 403 gating to `/unauthorized`. |
| **`apps/admin-web`** | `AdminLoginPage` (`/login`) | `AdminAuthContext` | Operator credentials login, operational dashboard, rider review queue, user moderation form, audit log viewer (`/audit-logs`). 403 gating to `/unauthorized`. |
