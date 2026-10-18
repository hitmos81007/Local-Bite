# AGENTS.md — LocalBite Persistent Development Rules & Agent Guidelines

You are developing **LocalBite**, a production-grade, hyper-local food delivery platform built for India's high-density urban street-food ecosystem. Every AI agent working on this codebase MUST strictly abide by the following persistent operational rules.

---

## 1. Core Operating Principles

1. **Source of Truth Primacy**:
   - Always read and consult the relevant source-of-truth documents in `LocalFood_Delivery_Blueprint/` (`01_PRD.md` through `09_API_Contracts.md` and `schema_starter.sql`) before designing or implementing any feature.
   - The files inside `LocalFood_Delivery_Blueprint/` are immutable architectural references. Never alter, move, or overwrite them.
   - If specifications conflict, log the conflict in `docs/DECISIONS.md` and follow the approved TRD (`02_TRD_Architecture.md`) for technical stack decisions.

2. **Strict Phase & Ticket Scoping**:
   - Work ONLY on the feature, ticket, or phase explicitly requested by the user prompt.
   - Do NOT implement future phase features prematurely (e.g., do not build payment gateways or dispatch logic during monorepo foundation tickets).

3. **Preserve Existing Functionality**:
   - Never break working features or delete existing tests unless a refactor is explicitly requested and approved.
   - Actively run regression suites after every change.

4. **No Hard-Coded Business Logic Mocks**:
   - Never replace functional backend logic, database queries, or domain validation with static hard-coded mocks.
   - Strive for clean interface abstractions with testable adapter implementations.

5. **No Fabricated Data or Synthetic Results**:
   - Never fabricate test execution outputs, benchmark metrics, real-time GPS tracking signals, payment webhooks, or integration responses.
   - If a test or external integration check cannot be executed in the current environment, state that truthfully.

6. **Server-Authoritative Integer Currency**:
   - NEVER use floating-point math for money.
   - All financial amounts (item prices, delivery fees, platform fees, GST taxes, vendor payouts, tips, and rider earnings) MUST be calculated and stored as **integer paise** (1 INR = 100 paise).
   - Display formatting to INR (₹) belongs solely in the UI presentation layer via `@localbite/shared-types` utilities (`formatPaiseToInr`).

7. **Strict Server-Side Validation & Permissions**:
   - Never trust input from clients (mobile apps or web browsers).
   - Validate all external inputs at the gateway boundary using Zod / class-validator schemas from `@localbite/shared-validation`.
   - Enforce authorization roles (`CUSTOMER`, `VENDOR`, `RIDER`, `ADMIN`, `SUPER_ADMIN`) server-side via Guards and row-level ownership checks.

8. **Transactional Integrity & Idempotency**:
   - Critical transactional operations (checkout, payment captures, webhook processing, status transitions, wallet deductions) MUST be idempotent using unique idempotency keys.
   - State transitions MUST obey the approved finite state machines (e.g. `canTransitionOrder` in `@localbite/shared-types`).

9. **Auditable Outbox Pattern**:
   - Domain events (e.g., `ORDER_PLACED`, `ORDER_CONFIRMED`, `RIDER_ASSIGNED`) must be persisted to the transactional outbox table within the same database transaction as the state change, then published asynchronously via BullMQ workers.

10. **Clean Separation of Concerns**:
    - Strictly maintain layered architecture: Presentation / UI -> Application / Controller -> Domain Business Logic -> Data Access / Repositories -> Infrastructure.
    - Keep shared definitions in `packages/shared-types` and `packages/shared-validation`.

11. **Consistent TypeScript & Code Quality**:
    - Use strict TypeScript conventions throughout (`noImplicitAny`, `strictNullChecks`).
    - Adhere to the shared ESLint and Prettier configurations.
    - Shared workspace packages must resolve via `workspace:*` in `pnpm`.

12. **Zero Secrets in Source Control**:
    - Never commit real API keys, passwords, database credentials, or Firebase private keys to version control.
    - Use `.env.example` templates and load configuration via validated environment variables.

13. **Verification Before Completion**:
    - Never claim a task or ticket is completed without executing verification checks (`pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm lint`).
    - Record exact test output logs and exit codes.

14. **No Destructive Commands Without Authorization**:
    - Never drop production/shared databases, delete files indiscriminately, or trigger unapproved external cloud deployments.

15. **Continuous Documentation Updates**:
    - Update `docs/BUILD_PROGRESS.md` after EVERY development task, detailing completed items, test outputs, known limitations, and next tickets.
    - Record all architectural decisions and spec reconciliations in `docs/DECISIONS.md`.

---

## 2. Monorepo Structure

```text
localbite-app/
├── apps/
│   ├── customer-mobile/       # Expo / React Native customer ordering application
│   ├── rider-mobile/          # Expo / React Native delivery partner dispatch app
│   ├── vendor-web/            # Next.js 14 vendor portal & kitchen order display
│   └── admin-web/             # Next.js 14 operations, finance, & catalog console
├── services/
│   ├── api/                   # NestJS modular monolith HTTP / WebSocket gateway
│   └── worker/                # BullMQ background queue consumer
├── packages/
│   ├── shared-types/          # Canonical domain enums, interfaces & paise utilities
│   ├── shared-validation/     # Shared Zod validation schemas
│   ├── design-tokens/         # Brand colors, typography, spacing tokens
│   └── tooling/               # Shared TypeScript & code quality configs
├── infrastructure/
│   └── docker/                # Local Postgres (PostGIS) & Redis compose stacks
├── docs/
│   ├── BUILD_PROGRESS.md      # Live implementation & verification ledger
│   └── DECISIONS.md           # Architecture Decision Records (ADRs)
├── LocalFood_Delivery_Blueprint/  # IMMUTABLE Source of truth blueprint
└── AGENTS.md                  # This file: agent rules and architectural standards
```

---

## 3. Communication Style

- Deliver concise, technical, and grounded summaries.
- Link to exact file paths using markdown links with the `file://` scheme.
- Maintain a proactive, high-craft engineering mindset.
