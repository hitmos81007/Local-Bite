# LocalBite — Observability, Operational Alerts & Incident Response Runbook

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Monitoring Stack**: AWS CloudWatch, Sentry, OpenTelemetry  
**Classification**: SRE & Operations Guide  

---

## 1. Observability Stack Architecture

```
                  ┌──────────────────────┐
                  │ NestJS API & Workers │
                  └──────────┬───────────┘
                             │
            ┌────────────────┼────────────────┐
            ▼                ▼                ▼
     [ CloudWatch Logs ]  [ Sentry ]    [ OpenTelemetry ]
     Structured JSON      Exception      Distributed
     Application Logs     Tracking       Traces & Latency
            │                │                │
            └────────────────┼────────────────┘
                             │
                             ▼
                  [ Alerting Policies ]
               PagerDuty / Slack Webhooks
```

- **Structured Logs**: Winston logger outputs JSON with correlation IDs (`requestId`, `orderId`, `vendorId`). Sensitive fields (passwords, tokens, OTPs, raw coordinates) are automatically redacted before disk emission.
- **Error Tracking (Sentry)**: Captures unhandled backend exceptions, database query timeouts, mobile crashes (React Native Sentry SDK), and Next.js client-side errors.
- **Metrics**: Real-time metrics tracking HTTP request durations, Redis queue depth, and WebSocket active connections.

---

## 2. Alert Priority Matrix & Routing

| Severity | Definition & Trigger Criteria | Notification Channel | Target Response Time (SLA) | Primary Owner |
| :--- | :--- | :--- | :--- | :--- |
| **P0 — CRITICAL** | Unbalanced financial journal entry detected; Database unavailable; Webhook capture failing while Razorpay captures payment; Live financial safety gate unauthorized modification. | PagerDuty On-Call Phone Call + Slack `#incidents-p0` | < 15 Minutes | Principal SRE & Head of Engineering |
| **P1 — HIGH** | Dispatch matchmaking stalled (> 5 minutes without offer broadcast); Database connection pool exhaustion (> 85%); Redis queue backlog > 100 jobs for > 5 minutes. | PagerDuty SMS + Slack `#alerts-ops` | < 30 Minutes | Backend Tech Lead & DevOps Lead |
| **P2 — MEDIUM** | Elevated API 5xx error rate (> 2% over 10m); Mapbox/Google Maps rate limit approaching 80%; Push notification delivery failure spike. | Slack `#alerts-monitoring` | < 2 Hours | Application Engineering Team |
| **P3 — LOW** | Non-critical UI rendering anomaly in Admin dashboard; Background report generation retry. | Slack `#monitoring-daily` | Next Business Day | Engineering Support |

---

## 3. Incident Response Playbook

### Step 1: Triage & Severity Classification
Upon receiving an alert, the incident commander verifies whether customer funds or active orders are impacted. If customer money or order placement is at risk, classify as P0 immediately.

### Step 2: Containment & Circuit Breakers
If external payment or third-party mapping providers experience an outage:
1. **Disable Paid Checkout**: Switch `CHECKOUT_ENABLED=false` via Admin Feature Flags to prevent customer charges during provider failures.
2. **Halt Dispatch Automation**: Switch dispatch mode to manual assignment if geospatial routing services fail.
3. **DO NOT Drop Tables or Overwrite Data**: Data destruction during an active incident is strictly prohibited.

### Step 3: Mitigation & Rollback
- If an issue was triggered by a recent deployment, execute the **Automated Rollback Procedure** (`docs/RELEASE_RUNBOOK.md`) to return to the previous known good Docker image tag.
- If worker processes are crashing due to a poison-pill job, move the affected job to the dead-letter queue (DLQ) using the BullMQ management console.

### Step 4: Post-Mortem & Incident Review
Within 24 hours of resolving a P0 or P1 incident:
1. Construct timeline of events.
2. Identify root cause (5 Whys methodology).
3. Document financial reconciliation status (confirm zero discrepancies in ledger).
4. File preventive work tickets in the defect register.
