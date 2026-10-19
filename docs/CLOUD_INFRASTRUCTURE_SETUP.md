# LocalBite — Cloud Infrastructure Setup & Provisioning Guide

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Target Cloud**: Amazon Web Services (AWS) — Mumbai Region (`ap-south-1`)  
**IaC Tooling**: Terraform / OpenTofu (v1.6+)  
**Classification**: DevOps & Infrastructure Runbook  

---

## 1. Prerequisites & Account Setup

Before executing any Terraform commands, verify the following prerequisites:

1. **AWS Organization & Accounts**:
   - Separate AWS Accounts recommended for `staging` and `production`.
   - Primary Region: `ap-south-1` (Mumbai) to ensure low latency across Indian networks and adhere to data locality preferences.
2. **IAM Deployment Identity (Least Privilege)**:
   - Create an IAM role `LocalBiteTerraformDeployer` with permissions limited to:
     - `AmazonVPCFullAccess`
     - `AmazonRDSFullAccess`
     - `AmazonElastiCacheFullAccess`
     - `AmazonECS_FullAccess`
     - `AmazonEC2ContainerRegistryFullAccess`
     - `CloudWatchLogsFullAccess`
     - `AmazonS3FullAccess`
3. **Terraform S3 Remote State & DynamoDB Locking**:
   - Create state bucket: `localbite-terraform-state-ap-south-1` (Server-Side Encryption enabled).
   - Create DynamoDB lock table: `localbite-terraform-locks` (`LockID` primary key).

---

## 2. Directory Layout & Environments

The repository defines modular Terraform manifests under `infrastructure/terraform/environments/`:

```text
infrastructure/terraform/
└── environments/
    ├── staging/
    │   ├── main.tf                 # Staging VPC, RDS db.t4g.micro, Redis, ECS, S3
    │   ├── variables.tf            # Staging variable declarations
    │   └── terraform.tfvars.example# Staging variable values
    └── production/
        ├── main.tf                 # Multi-AZ VPC, Multi-AZ RDS db.r6g.large, Redis, ECS
        ├── variables.tf            # Production variable declarations
        └── terraform.tfvars.example# Production variable values
```

---

## 3. Staging Infrastructure Provisioning Steps

> [!WARNING]
> Do NOT execute `terraform apply` against external AWS resources without explicit user approval.
> Initial state is marked `BLOCKED_PENDING_CREDENTIALS` until cloud account provisioning is authorized.

### Step 1: Initialize Terraform
```bash
cd infrastructure/terraform/environments/staging
cp terraform.tfvars.example terraform.tfvars
# Update db_password and other non-secret identifiers in terraform.tfvars
terraform init
```

### Step 2: Plan and Inspect Changes
```bash
terraform plan -out=staging.tfplan
```
*Review the execution plan carefully to confirm zero unintended resource demolitions.*

### Step 3: Apply Changes (Requires Authorization)
```bash
terraform apply staging.tfplan
```

### Step 4: Extract Outputs
```bash
terraform output -json > staging-outputs.json
```
Required output values:
- `rds_endpoint`: PostgreSQL connection host.
- `elasticache_endpoint`: Redis cluster host.
- `ecr_repository_api_url`: ECR URL for NestJS API.
- `ecr_repository_worker_url`: ECR URL for Worker.
- `s3_media_bucket`: Staging media bucket identifier.

---

## 4. Production Infrastructure Provisioning Steps

The production environment implements Multi-AZ redundancy and enterprise security controls:

1. **RDS PostgreSQL 16.3 + PostGIS**:
   - Multi-AZ deployment across `ap-south-1a` and `ap-south-1b`.
   - Instance class: `db.r6g.large` (2 vCPU, 16 GB RAM).
   - Storage: 100 GB gp3 with auto-scaling up to 500 GB.
   - Deletion protection: `true`.
   - Automated backups: 30-day retention with Point-In-Time-Recovery (PITR).
2. **ElastiCache Redis 7**:
   - Replication Group with 2 nodes (1 Primary + 1 Read Replica).
   - Node type: `cache.m6g.large`.
   - Multi-AZ with Automatic Failover: `enabled`.
   - In-Transit & At-Rest Encryption (TLS): `enabled`.
3. **Application Containers (AWS ECS Fargate)**:
   - Dedicated ECS Cluster: `localbite-production-cluster`.
   - API Service: 2 minimum tasks, scaling up to 10 based on CPU/memory utilization.
   - Worker Service: 2 minimum tasks, scaling based on BullMQ queue latency.

---

## 5. Secret Ingestion & Zero-Secret Policy

All runtime application secrets are stored in **AWS Secrets Manager**:
- Secret Name: `/localbite/production/api-secrets`
- Secret Keys:
  - `DATABASE_URL`
  - `REDIS_PASSWORD`
  - `FIREBASE_PRIVATE_KEY`
  - `RAZORPAY_KEY_ID`
  - `RAZORPAY_KEY_SECRET`
  - `RAZORPAY_WEBHOOK_SECRET`
  - `GOOGLE_MAPS_API_KEY`

Secrets are injected into ECS Fargate container tasks at launch via the `secrets` stanza in ECS Task Definitions referencing Secrets Manager ARNs. Plaintext secret strings are **never** committed to version control, embedded in Docker images, or printed in logs.
