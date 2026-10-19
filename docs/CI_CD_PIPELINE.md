# LocalBite — CI/CD Pipeline Architecture & Release Workflows

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**CI/CD Engine**: GitHub Actions  
**Classification**: Engineering & DevOps Reference  

---

## 1. Overview of Automated Pipeline Stages

The LocalBite CI/CD system enforces continuous validation and safe deployment across the monorepo. No code reaches staging or production without satisfying strict static analysis, unit test suites, integration invariants, and security checks.

```
 [ Pull Request / Push ]
           │
           ▼
 [ Stage 1: Quality ] ────────► Prettier Format Check
           │                  ► ESLint Monorepo Lint
           │                  ► TypeScript Strict TypeCheck
           ▼
 [ Stage 2: Test Suite ] ─────► Ephemeral PostGIS & Redis Containers
           │                  ► Prisma Client Generation
           │                  ► Unit & Financial Invariant Tests
           ▼
 [ Stage 3: Build Validation ] ► Monorepo Turbo Build (Web, API, Packages)
           │
           ▼
 [ Stage 4: Docker Dry-Run ] ─► Multi-Stage Dockerfile Verification (API, Worker)
           │
           ▼
 [ Stage 5: Staging Deploy ] ─► Triggered on Merge to `main`
           │                  ► Pre-Deploy Guardrail: Financial Gates Confirmed False
           │                  ► Staging Container Push to AWS ECR
           │                  ► Safe Database Migration Execution
           ▼
 [ Stage 6: Smoke Verify ] ───► Automated Staging Smoke Test Suite
                                (Liveness, Readiness, Currency Invariant, Auth Guards)
```

---

## 2. Pipeline Stage Breakdown

### Stage A: Dependency Installation & Lockfile Verification
- Uses `pnpm/action-setup@v4` with pnpm version `10.15.1`.
- Enforces strict peer dependency validation and caching via GitHub Actions cache.

### Stage B: Code Formatting & Linting
- **Command**: `pnpm run format:check && pnpm turbo run lint`
- Fails immediately on any code style violation or lint error across all workspaces (`apps/*`, `services/*`, `packages/*`).

### Stage C: Strict TypeScript Compilation
- **Command**: `pnpm turbo run typecheck`
- Evaluates full project TypeScript compilation under `noImplicitAny: true` and `strictNullChecks: true`.

### Stage D: Automated Test Suites with Ephemeral Infrastructure
- Launches dedicated service containers in GitHub Actions runner:
  - `postgis/postgis:16-3.4-alpine` on port 5432
  - `redis:7-alpine` on port 6379
- Runs NestJS test suites, Prisma client queries, outbox publisher tests, and financial safety gate unit tests.
- **Critical Safety Guard**: All test runners execute with `PAYMENTS_LIVE_ENABLED=false`.

### Stage E: Build Verification
- **Command**: `pnpm turbo run build`
- Builds all shared packages (`@localbite/shared-types`, `@localbite/shared-validation`, `@localbite/design-tokens`), the NestJS API (`services/api`), and Next.js standalone web dashboards (`apps/vendor-web`, `apps/admin-web`).

### Stage F: Docker Multi-Stage Image Validation
- Runs Docker Buildx dry-run builds against:
  - `services/api/Dockerfile`
  - `services/worker/Dockerfile`
- Confirms that image layers build cleanly, non-root users are assigned, and no build secrets leak into final container layers.

---

## 3. Staging Deployment Workflow (`.github/workflows/staging-deploy.yml`)

1. **Trigger**: Push to branch `main` or manual `workflow_dispatch`.
2. **Pre-Deployment Guardrail**:
   - Executes automated script verifying that `PAYMENTS_LIVE_ENABLED`, `REFUNDS_LIVE_ENABLED`, and `PAYOUTS_LIVE_ENABLED` are explicitly set to `false` in `.env.staging.example`.
3. **Container Registry Push**:
   - Authenticates to AWS ECR via GitHub OIDC role (no long-lived AWS secret keys in GitHub).
   - Tags container images with git commit SHA and `staging-latest`.
4. **Database Migration Step**:
   - Executes database migration runner task against staging RDS database prior to updating container tasks.
5. **ECS Service Rolling Update**:
   - Updates ECS Fargate tasks with a minimum healthy percent of 100% and maximum percent of 200%.
6. **Post-Deployment Smoke Verification**:
   - Executes `pnpm run smoke-test` against the staging API endpoint.
   - Verifies `/v1/health/live`, `/v1/health/ready`, and zero live financial gate activation.

---

## 4. Production Promotion & Approval Gate

- Direct pushes to `production` branches are strictly prohibited by GitHub branch protection rules.
- Production deployment requires:
  1. Successful Staging Smoke Test verification.
  2. Pull Request approval from at least two senior engineering leads.
  3. Formal sign-off on the **Phase 11 Release Approval Checklist** (`docs/FINAL_LAUNCH_READINESS_REPORT.md`).
  4. Manual trigger of the Production Deployment workflow with two-person confirmation.
