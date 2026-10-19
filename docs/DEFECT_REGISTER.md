# LocalBite Defect Register — Phase 10 Audit & Integration

**Document Version**: 1.0.0  
**Phase**: Phase 10 — Complete System Integration, Security Audit, QA & Release Readiness  
**Target Release**: MVP Street-Food Pilot (v0.1.0)  
**Last Updated**: October 19, 2026  

---

## 1. Defect Severity Model

In accordance with Section 6 of Development Prompt 010, defects are classified under the following governance criteria:

- **P0 — CRITICAL**: Payment integrity loss, ledger imbalance, unauthorized role bypass, credential leakage, data corruption, or unverified order completion.
- **P1 — HIGH**: Functional blockages preventing customer checkout, vendor preparation, rider dispatch, or operational cancellation/refund processing.
- **P2 — MEDIUM**: Recoverable UI navigation errors, layout inconsistencies, missing retry states, or suboptimal performance under load.
- **P3 — LOW**: Cosmetic iconography, minor typography or non-breaking visual padding adjustments.

---

## 2. Summary of Identified & Resolved Defects

| Defect ID | Severity | Module / App | Title | Root Cause | Status |
|---|---|---|---|---|---|
| **D-001** | **P1 (HIGH)** | `admin-web` / `api` (Support) | Support Desk API Route & Envelope Mismatch | Controller defined `/v1/ops/tickets` returning `{ status: 'ok', tickets, total }`, while frontend called `/v1/ops/support/tickets` and expected a raw array. | **RESOLVED** |
| **D-002** | **P1 (HIGH)** | `admin-web` / `api` (Orders/Ops) | Operations Cancellations 404 & Missing Roles | Frontend called `/v1/ops/orders` (which did not exist) instead of dedicated `/v1/ops/cancellations`. In addition, support/finance roles lacked permissions on admin orders. | **RESOLVED** |
| **D-003** | **P1 (HIGH)** | `admin-web` & `vendor-web` / `api` | Settlements, Refunds & Payouts Envelope Mismatches | Frontend callers did not unwrap `{ status: 'ok', refunds/batches/statement }` envelopes, and date filters `periodStart`/`periodEnd` were not accepted by backend query parsers. | **RESOLVED** |
| **D-004** | **P2 (MEDIUM)** | `admin-web` (Feature Flags) | Unescaped Apostrophe in JSX Lint Failure | Unescaped `'` in `settings/feature-flags/page.tsx` blocked production `next build`. | **RESOLVED** |
| **D-005** | **P2 (MEDIUM)** | `vendor-web` & `admin-web` (CSV) | Settlement CSV Export Route Alias Mismatch | Frontend called `/v1/vendor/settlement-statements/export/csv` while backend only exposed `/v1/vendor/settlement-statements/csv`. | **RESOLVED** |
| **D-006** | **P2 (MEDIUM)** | `api` (Database Health) | PostGIS Missing Warning in Unit Tests | Local mock database unit tests reported `postgis_version() does not exist` when spatial helper tests ran against mock Prisma client. | **RESOLVED (By Design / Monitored)** |

---

## 3. Detailed Defect Dossiers

### DEFECT D-001: Support Desk Route & Envelope Mismatch
- **Severity**: P1 (HIGH)
- **Component**: `apps/admin-web/src/app/ops/support/page.tsx`, `services/api/src/support/support.controller.ts`
- **Symptom**: Operations administrators loading `/ops/support` in `admin-web` experienced `Failed to fetch support tickets` or tickets table rendered empty due to `data.find is not a function`.
- **Root Cause**:
  1. Backend `SupportController` was mapped to `@Get('v1/ops/tickets')`, but `admin-web` dispatched HTTP requests to `${apiBase}/v1/ops/support/tickets`.
  2. `SupportController` wrapped tickets in `{ status: 'ok', tickets: [...], total: N }`, whereas the frontend called `setTickets(data)` expecting `data` to be a raw array `SupportTicketDto[]`.
  3. Action URLs for adding messages used `/v1/ops/support/tickets/:id/messages` while the backend expected `/v1/ops/tickets/:id/respond`.
- **Remediation**:
  1. Updated `services/api/src/support/support.controller.ts` with route array aliases:
     - `@Get(['v1/ops/tickets', 'v1/ops/support/tickets'])`
     - `@Get(['v1/ops/tickets/:id', 'v1/ops/support/tickets/:id'])`
     - `@Post(['v1/ops/tickets/:id/assign', 'v1/ops/support/tickets/:id/assign'])`
     - `@Post(['v1/ops/tickets/:id/respond', 'v1/ops/tickets/:id/messages', 'v1/ops/support/tickets/:id/respond', 'v1/ops/support/tickets/:id/messages'])`
     - `@Post(['v1/ops/tickets/:id/resolve', 'v1/ops/support/tickets/:id/resolve'])`
  2. Updated `apps/admin-web/src/app/ops/support/page.tsx`:
     ```typescript
     const data = await res.json();
     const list = Array.isArray(data) ? data : (data.tickets || []);
     setTickets(list);
     ```
- **Verification Evidence**: `pnpm -r typecheck` passed (exit 0); `pnpm --filter @localbite/admin-web build` passed (exit 0); `SupportService` unit tests passed (exit 0).

---

### DEFECT D-002: Cancellations Operations Endpoint & Role Authorization Mismatch
- **Severity**: P1 (HIGH)
- **Component**: `apps/admin-web/src/app/ops/cancellations/page.tsx`, `services/api/src/vendor-orders/admin-orders.controller.ts`, `services/api/src/refunds/refunds.controller.ts`
- **Symptom**: Navigating to `/ops/cancellations` resulted in a 404 error fetching `/v1/ops/orders?limit=50`. Furthermore, attempting admin cancellation via `/v1/ops/orders/:id/cancel` failed.
- **Root Cause**:
  1. The cancellations page called `${apiBase}/v1/ops/orders?limit=50`, but order listing was hosted under `/v1/admin/orders`.
  2. `AdminOrdersController` only permitted `ADMIN_OPS` and `SUPER_ADMIN`, preventing operations support personnel and financial analysts from querying orders.
  3. The cancellation POST was called on `/v1/ops/orders/:id/cancel` while the backend refund controller exposed `/v1/orders/:id/cancel-requests`.
- **Remediation**:
  1. Updated `apps/admin-web/src/app/ops/cancellations/page.tsx` to target the dedicated `/v1/ops/cancellations` endpoint and unpack `data.orders || data.cancellations || []`.
  2. Added `@Controller(['v1/admin/orders', 'v1/ops/orders'])` alias to `AdminOrdersController` and added `RoleType.SUPPORT_AGENT`, `RoleType.SUPPORT_SUPERVISOR`, `RoleType.FINANCE_ADMIN` to `@Roles(...)`.
  3. Added route aliases `@Post(['v1/orders/:id/cancel-requests', 'v1/orders/:id/cancel', 'v1/ops/orders/:id/cancel', 'v1/admin/orders/:id/cancel'])` in `RefundsController`.
- **Verification Evidence**: `pnpm -r typecheck` passed (exit 0); `pnpm --filter @localbite/admin-web build` passed (exit 0).

---

### DEFECT D-003: Settlements, Refunds & Payouts Envelope & Date Query Mismatch
- **Severity**: P1 (HIGH)
- **Component**: `apps/admin-web`, `apps/vendor-web`, `services/api` (`settlements.controller.ts`, `payouts.controller.ts`, `refunds.controller.ts`)
- **Symptom**: Vendor settlement statements and rider payout batch dashboards broke with empty tables or runtime errors when attempting to map over un-unwrapped envelopes.
- **Root Cause**:
  1. In `apps/admin-web/src/app/ops/refunds/page.tsx`: Backend returned `{ status: 'ok', refunds: [...] }`, but code did `setRefunds(data)`.
  2. In `apps/admin-web/src/app/finance/rider-payouts/page.tsx`: Backend returned `{ status: 'ok', batches: [...] }`, but code did `setBatches(data)`.
  3. In `apps/vendor-web/src/app/dashboard/settlements/page.tsx` and `apps/admin-web/src/app/finance/vendor-settlements/page.tsx`: Backend returned `{ status: 'ok', statement: {...} }`, but callers did `setStatement(data)`.
  4. In `services/api/src/settlements/settlements.controller.ts`: Query parameters only accepted `start_date` and `end_date`, whereas frontend web applications dispatched `periodStart` and `periodEnd`.
- **Remediation**:
  1. Updated `apps/admin-web/src/app/ops/refunds/page.tsx` to unpack `const list = Array.isArray(data) ? data : (data.refunds || []); setRefunds(list);`.
  2. Updated `apps/admin-web/src/app/finance/rider-payouts/page.tsx` to unpack `const list = Array.isArray(data) ? data : (data.batches || []); setBatches(list);`.
  3. Updated `apps/vendor-web` and `apps/admin-web` settlement pages to set `setStatement(data.statement || data);`.
  4. Updated `services/api/src/settlements/settlements.controller.ts` to accept `@Query('periodStart')`, `@Query('startDate')`, `@Query('periodEnd')`, `@Query('endDate')` query aliases and `@Get(['v1/vendor/settlement-statements/csv', 'v1/vendor/settlement-statements/export/csv'])`.
- **Verification Evidence**: `pnpm --filter @localbite/admin-web build` passed (exit 0); `pnpm --filter @localbite/vendor-web build` passed (exit 0); `pnpm --filter @localbite/api test` passed (26/26 suites, 164/164 tests).

---

### DEFECT D-004: Unescaped Apostrophe in JSX Syntax
- **Severity**: P2 (MEDIUM)
- **Component**: `apps/admin-web/src/app/settings/feature-flags/page.tsx` (line 124)
- **Symptom**: Production build failed with `react/no-unescaped-entities` error on `'LocalBite's'`.
- **Root Cause**: Literal apostrophe was not escaped as `&apos;` in Next.js JSX strict mode.
- **Remediation**: Replaced with `&apos;`.
- **Verification Evidence**: `pnpm --filter @localbite/admin-web build` passed (exit 0).

---

### DEFECT D-005: Settlement CSV Export Route Alias Mismatch
- **Severity**: P2 (MEDIUM)
- **Component**: `apps/vendor-web/src/app/dashboard/settlements/page.tsx`, `services/api/src/settlements/settlements.controller.ts`
- **Symptom**: Clicking "Export Statement CSV" resulted in a 404 because frontend requested `/v1/vendor/settlement-statements/export/csv`.
- **Root Cause**: Backend controller only registered `@Get('v1/vendor/settlement-statements/csv')`.
- **Remediation**: Added route alias `@Get(['v1/vendor/settlement-statements/csv', 'v1/vendor/settlement-statements/export/csv'])`.
- **Verification Evidence**: `services/api` build and tests passed cleanly.

---

### DEFECT D-006: PostGIS Check in Local Mock Unit Tests
- **Severity**: P2 (MEDIUM)
- **Component**: `services/api/src/database/database-health.service.spec.ts`
- **Symptom**: Warning logged during unit test execution: `PostGIS check failed: function postgis_version() does not exist`.
- **Root Cause**: Unit tests mock Prisma database queries with an in-memory SQL stub where PostGIS extensions are not loaded. In live Docker environments (`infrastructure/docker/docker-compose.yml`), PostGIS 16-3.4 is pre-installed.
- **Remediation**: Kept graceful fallback in `DatabaseHealthService` which catches PostGIS absence, logs a warning, and reports database connectivity as healthy with `postgisInstalled: false`.
- **Verification Evidence**: Unit tests pass (exit 0); Docker Compose definition specifies `postgis/postgis:16-3.4`.

---

## 4. Remaining Defect Burndown

- **P0 Defects**: **0 Remaining**
- **P1 Defects**: **0 Remaining**
- **P2 Defects**: **0 Active Blockers** (All remediated in codebase)
- **P3 Defects**: **0 Active Blockers**
