# LocalBite — Production Release, Verification & Rollback Runbook

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Target Environment**: AWS ECS Fargate & Next.js Production  
**Classification**: Operations & Release Engineering Runbook  

---

## 1. Release Pre-Flight Verification Checklist

Execute the following checklist prior to scheduling any production deployment:

- [ ] **CI Pipeline Passed**: All jobs in `.github/workflows/ci.yml` (Formatting, Lint, TypeCheck, Unit Tests, Docker Dry-Run) green on the release commit.
- [ ] **Staging Smoke Tests Green**: `pnpm run smoke-test` executed against staging endpoint with 100% pass rate.
- [ ] **Database Migration Plan Approved**: All Prisma migrations reviewed for backward compatibility (expand-and-contract pattern; zero destructive column drops).
- [ ] **Financial Live-Safety Gates Confirmed**: Confirm status of `PAYMENTS_LIVE_ENABLED`. If live payments are NOT yet authorized, ensure flag is strictly `false`.
- [ ] **Two-Person Approval Logged**: Release sign-off recorded by Engineering Lead and Operations Lead.

---

## 2. Standard Deployment Execution Procedure

### Step 1: Pre-Deployment Database Backup Snapshot
Trigger an on-demand RDS manual snapshot before executing any schema modifications:
```bash
aws rds create-db-snapshot \
  --db-instance-identifier localbite-prod-postgres \
  --db-snapshot-identifier "localbite-pre-deploy-$(date +%Y%m%d%H%M%S)" \
  --region ap-south-1
```

### Step 2: Run Database Migrations (Runner Task)
Execute Prisma migrations via an isolated, ephemeral ECS Fargate task (never run migrations across multiple application container replicas simultaneously):
```bash
aws ecs run-task \
  --cluster localbite-production-cluster \
  --task-definition localbite-migration-runner \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-private-a],securityGroups=[sg-api],assignPublicIp=DISABLED}" \
  --region ap-south-1
```
*Wait for migration task exit code `0` before proceeding.*

### Step 3: Deploy Application Containers (Rolling Update)
Update the ECS Service to deploy the newly tagged container image:
```bash
aws ecs update-service \
  --cluster localbite-production-cluster \
  --service localbite-api-service \
  --force-new-deployment \
  --region ap-south-1

aws ecs update-service \
  --cluster localbite-production-cluster \
  --service localbite-worker-service \
  --force-new-deployment \
  --region ap-south-1
```

### Step 4: Post-Deployment Smoke Verification
Execute the automated smoke verification suite:
```bash
STAGING_API_URL="https://api.localbite.in/v1" pnpm run smoke-test
```
Verify:
1. `GET /v1/health/live` returns HTTP 200.
2. `GET /v1/health/ready` returns HTTP 200 (database connected).
3. `GET /v1/health/version` confirms the expected git commit SHA.

---

## 3. Emergency Rollback Procedures

If a critical P0 defect is detected post-deployment (e.g., API crash loop, database connection exhaustion, or corrupted order state):

### Application Container Rollback (Fastest: < 3 Minutes)
Roll back the ECS service to the previous healthy task definition:
```bash
# 1. Query previous active task definition revision
PREV_REVISION=$(aws ecs describe-services \
  --cluster localbite-production-cluster \
  --services localbite-api-service \
  --region ap-south-1 \
  --query "services[0].deployments[?status=='INACTIVE'].taskDefinition" \
  --output text | head -n 1)

# 2. Revert service to previous task definition
aws ecs update-service \
  --cluster localbite-production-cluster \
  --service localbite-api-service \
  --task-definition "$PREV_REVISION" \
  --region ap-south-1
```

### Worker Process Pause
If a faulty BullMQ consumer is corrupting queue state, pause worker processing without taking down the API:
```bash
# Scale worker tasks to 0 while investigating queue state
aws ecs update-service \
  --cluster localbite-production-cluster \
  --service localbite-worker-service \
  --desired-count 0 \
  --region ap-south-1
```

### Database Emergency Recovery
> [!CAUTION]
> Never blindly run `prisma migrate reset` in production.
> If a migration caused data corruption, follow the Point-In-Time Restore runbook in `docs/BACKUP_DISASTER_RECOVERY.md`.
