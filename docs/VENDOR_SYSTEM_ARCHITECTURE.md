# LocalBite Vendor System Architecture (Phase 04)

## 1. Executive Summary

Phase 04 implements the complete end-to-end merchant ecosystem for **LocalBite**, an India-first food delivery platform optimized for high-density street-food vendors and food truck operations.

This includes:
1. **Multi-Step Self-Serve Vendor Onboarding Flow**: Business profile, outlet geolocation and service zone, FSSAI 14-digit license and tax documentation, and electronic acceptance of 12% standard commercial terms.
2. **Operations Console Review Workflow**: Admin review drawer in `apps/admin-web`, FSSAI verification, outlet inspection, custom commission assignment, and status transitions (`SUBMITTED` -> `UNDER_REVIEW` -> `APPROVED` / `REJECTED` / `INFO_REQUIRED`).
3. **Menu Catalog Engine**: Category hierarchies, dishes with dietary tagging (`VEG`, `NON_VEG`, `VEGAN`, `EGG`), signature dishes, spice indicators, packaging fees, and variant/add-on option groups (`minSelections`/`maxSelections` constraints).
4. **Fast Operational Center**: Sub-second stall pause/resume toggling with structured rush/monsoon reasons, and a real-time dish sold-out switchboard.
5. **Media Storage**: Validated food image and brand logo uploads (JPEG/PNG/WebP, 5MB limit, UUID keys, anti-traversal paths).
6. **Public Geolocation Discovery**: PostGIS & Haversine distance-filtered catalog queries for consumer apps (`/v1/public/outlets`, `/v1/public/outlets/:id`, `/v1/public/outlets/:id/menu`).
7. **Strict Financial Invariants**: All monetary amounts stored and computed in integer paise (`1 INR = 100 paise`). Server-authoritative commission plans.

---

## 2. System Architecture & Component Diagram

```mermaid
graph TD
    subgraph Client Applications
        VW["apps/vendor-web<br/>(Next.js 14)"]
        AW["apps/admin-web<br/>(Next.js 14)"]
        CM["apps/customer-mobile<br/>(Expo / RN)"]
    end

    subgraph Backend Gateway ("services/api (NestJS)")
        VOC["VendorOnboardingController<br/>/v1/vendor-onboarding"]
        VOCtrl["VendorOutletController<br/>/v1/vendor/outlets"]
        CC["CatalogController<br/>/v1/vendor/catalog"]
        MC["MediaController<br/>/v1/media"]
        AC["AdminVendorController<br/>/v1/ops/vendors"]
        PC["PublicCatalogController<br/>/v1/public/outlets"]
    end

    subgraph Domain Services & Storage
        VS["VendorService"]
        CS["CatalogService"]
        MS["MediaService"]
        PCS["PublicCatalogService"]
        PS["PrismaService & PostgreSQL"]
        FS["Local Media Disk Storage"]
    end

    VW -->|Onboard / Manage Stall| VOC
    VW -->|Outlets & Pause| VOCtrl
    VW -->|Menu & Variants| CC
    VW -->|Upload Food Photo| MC

    AW -->|Review & Commission| AC
    CM -->|Hyperlocal Search| PC

    VOC --> VS
    VOCtrl --> VS
    CC --> CS
    MC --> MS
    AC --> VS
    PC --> PCS

    VS --> PS
    CS --> PS
    MS --> FS
    PCS --> PS
```

---

## 3. Finite State Machine: Vendor Onboarding

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Merchant creates draft profile
    DRAFT --> SUBMITTED: Merchant submits application
    SUBMITTED --> UNDER_REVIEW: Admin starts inspection
    UNDER_REVIEW --> APPROVED: Approved (Commission Plan assigned)
    UNDER_REVIEW --> INFO_REQUIRED: Missing FSSAI/GST details
    INFO_REQUIRED --> SUBMITTED: Merchant resubmits corrections
    UNDER_REVIEW --> REJECTED: Ineligible (Mandatory reason)
    APPROVED --> SUSPENDED: Compliance breach (Outlets deactivated)
    SUSPENDED --> APPROVED: Reinstated by Super Admin
```

---

## 4. Database Schema Extensions

### 4.1 Vendor Table Extensions
- `onboardingStatus`: `VendorOnboardingStatus` enum (`DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `INFO_REQUIRED`, `APPROVED`, `REJECTED`, `SUSPENDED`).
- `fssaiNumber`: 14-digit numeric string verified on FOSCOS.
- `fssaiDocKey`: Reference to uploaded PDF/image document.
- `gstin`: 15-character Indian Goods & Services Tax Identification Number.
- `bankAccountNumber`, `bankIfsc`, `bankBeneficiaryName`, `bankName`: Direct settlement account.
- `agreedTermsVersion`, `agreedTermsAt`: Electronic click-wrap agreement audit record.
- `reviewedBy`, `reviewedAt`, `reviewNotes`, `rejectionReason`: Administrative review trail.

### 4.2 Outlet Table Extensions
- `verificationState`: `OutletVerificationState` (`PENDING`, `VERIFIED`, `REJECTED`).
- `capacityOrdersPerHour`: Concurrency rate limiter for stall kitchen throughput (default 20).
- `deliveryRadiusMeters`: Hyperlocal service radius in meters (default 3000m = 3.0km).
- `isPaused`: Fast operational pause flag.
- `pauseReason`: Structured reason (`RUSH`, `RAIN`, `CLOSING_EARLY`, `INVENTORY_OUT`).
- `resumesAt`: Optional ISO timestamp for automatic resumption.

### 4.3 Menu Item & Option Group Extensions
- `basePricePaise`: `BigInt` storing price strictly in integer paise.
- `packagingFeePaise`: Container or eco-friendly parcel charge in paise.
- `isSignature`: Highlighting stall specialties.
- `spicyLevel`: 0 (Mild) to 3 (Extra Hot).
- `isArchived`: Soft-delete flag preserving historical orders.
- `minSelections` & `maxSelections`: Enforced on `menu_option_groups` for single radio variant vs multi-select add-ons.

---

## 5. Security & Access Control

1. **Multi-Tenant Ownership Enforcement**:
   - `canAccessVendor(user, vendorId)` server-side predicate checks if `user.roles` contains `SUPER_ADMIN` or if `user.vendorMemberships` contains an active assignment to `vendorId`.
   - Access to `/v1/vendor/outlets`, `/v1/vendor/catalog/*`, and `/v1/vendor-onboarding/*` strictly verifies ownership before reading or modifying data.
2. **Admin Operations Clearances**:
   - `/v1/ops/vendors/*` is gated behind `FirebaseAuthGuard` and `RolesGuard` with required roles: `ADMIN_OPS` or `SUPER_ADMIN`.
3. **Media Upload Hardening**:
   - MIME magic header verification restricts files to `image/jpeg`, `image/png`, and `image/webp`.
   - File size strictly capped at 5MB.
   - Object keys generated using random UUID v4 with sanitized extensions, preventing path traversal vulnerabilities (`../`).

---

## 6. Financial Determinism & Commission Model

- **Paise Currency Invariant**: All item prices, variant deltas, packaging fees, and platform commissions are stored and computed in integer paise.
- **Server-Authoritative Commission Plans**:
  - Street food vendors cannot configure their own commission rate.
  - The default introductory commission rate is set by platform policy to **1,200 basis points (12.0%)**.
  - During application review, platform administrators can assign custom basis points (between 500 bps = 5.0% and 3000 bps = 30.0%) which creates an immutable `CommissionPlan` record linked via `VendorCommissionAgreement`.
