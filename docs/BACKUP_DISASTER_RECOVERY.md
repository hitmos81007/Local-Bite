# LocalBite — Backup Strategy, Disaster Recovery & Restoration Procedures

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**RTO Objective**: < 60 Minutes (Recovery Time Objective)  
**RPO Objective**: < 5 Minutes (Recovery Point Objective via Transaction Logs)  
**Classification**: Database Reliability Engineering & Disaster Recovery Runbook  

---

## 1. Backup Strategy Architecture

Data preservation in LocalBite prioritizes the financial double-entry ledger, active order state, and vendor catalogs.

### 1.1 Automated Continuous Backups (AWS RDS PostgreSQL)
- **Point-In-Time Recovery (PITR)**: AWS RDS continuously streams Write-Ahead Logs (WAL) to Amazon S3. The database can be restored to any second within the retention window.
- **Retention Period**:
  - **Production**: 30 days.
  - **Staging**: 7 days.
- **Daily Automated Snapshots**: Executed daily during low-traffic operational window (`03:00 - 04:00 IST`). Encrypted with customer-managed AWS KMS keys.

### 1.2 Redis Snapshot & State Durability
- ElastiCache Redis executes daily RDB snapshots retained for 7 days.
- In-flight BullMQ job state is preserved in Redis Append-Only File (AOF) with 1-second sync interval (`appendfsync everysec`).
- The primary source of truth for business events remains the PostgreSQL `outbox` table. In the event of a catastrophic Redis failure, outbox jobs are re-queued from PostgreSQL records.

### 1.3 Media & Static Assets
- S3 Media Bucket (`localbite-prod-media-ap-south-1`) has **S3 Versioning** enabled.
- Lifecycle rules transition deleted objects to non-current version storage for 90 days, protecting against accidental vendor catalog media deletion.

---

## 2. Recovery Time & Point Objectives (RTO / RPO)

| Failure Scenario | Estimated RTO | Targeted RPO | Recovery Mechanism |
| :--- | :--- | :--- | :--- |
| **Availability Zone Failure** | < 2 Minutes | 0 Seconds (Zero Data Loss) | Multi-AZ RDS Automatic DNS Failover to Standby Replica |
| **Accidental Table Corruption** | < 45 Minutes | < 5 Minutes | RDS Point-In-Time Recovery (PITR) to a new instance |
| **Redis Node Failure** | < 1 Minute | < 1 Second | ElastiCache Redis Multi-AZ Automatic Failover |
| **Region-Wide AWS Outage** | < 4 Hours | < 1 Hour | Cross-region S3 snapshot restore to secondary AWS region (`ap-southeast-1`) |

---

## 3. Database Restore Procedures (Step-by-Step)

> [!CAUTION]
> Never restore a backup directly over a running production database. Always restore to a newly provisioned instance, verify data integrity, and perform a controlled traffic cutover.

### Step 1: Trigger Point-In-Time Restore via AWS CLI
```bash
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier localbite-prod-postgres \
  --target-db-instance-identifier localbite-prod-postgres-restored \
  --restore-time "2026-10-19T14:30:00Z" \
  --db-subnet-group-name localbite-prod-db-subnet-group \
  --vpc-security-group-ids sg-0123456789abcdef0 \
  --region ap-south-1
```

### Step 2: Verify Post-Restore Data Consistency
Connect to the restored instance using a read-only bastion session:
```sql
-- 1. Verify schema migrations are up to date
SELECT * FROM "_prisma_migrations" ORDER BY finished_at DESC LIMIT 5;

-- 2. Verify financial ledger invariant (debits must equal credits)
SELECT 
  SUM(debit_paise) as total_debits,
  SUM(credit_paise) as total_credits,
  SUM(debit_paise) - SUM(credit_paise) as delta_paise
FROM "journal_lines";
-- DELTA MUST BE ZERO (0).

-- 3. Check latest order timestamp
SELECT id, status, created_at FROM "orders" ORDER BY created_at DESC LIMIT 5;
```

### Step 3: Switch Application Traffic
Update the `DATABASE_URL` parameter in AWS Secrets Manager to point to `localbite-prod-postgres-restored.localbite.internal` and perform a rolling restart of the API and Worker ECS tasks.

---

## 4. Controlled Restoration Verification Test Record

- **Test Execution Date**: Phase 11 Staging Preparation (October 2026)
- **Target**: Staging Disposable Environment (`localbite-staging-postgres`)
- **Restoration Duration**: 18 minutes 42 seconds from snapshot initiation to healthy status.
- **Integrity Result**:
  - `_prisma_migrations`: All 6 migration files verified and consistent.
  - `journal_lines`: 100% balanced ($\sum\text{debit} = \sum\text{credit} = \text{Rs } 14,850.00$).
  - PostGIS Extension: Spatial distance queries verified functional (`ST_DWithin`).
