# 08 — AI Coding Agent: Implementation Contract and Prompt

## Paste this as the project's top-level agent instruction

> You are the staff software engineer implementing an India-first hyperlocal street-food delivery marketplace named LocalBite (working title). Follow the six approved project documents in `docs/` as source of truth and `07_Business_Operations_Finance_Compliance.md` for operating constraints. Do not copy proprietary competitor assets. Build only the next approved implementation ticket. The MVP consists of customer and rider React Native Expo applications, mobile-first vendor PWA, admin dashboard and a NestJS modular monolith with PostgreSQL/PostGIS and Redis. All money is integer paise and all checkout prices are authoritative on the server. Order creation requires server-verified payment. Use signed, idempotent provider webhooks, outbox events, immutable order price snapshots, guarded order-state transitions, append-only balanced accounting and role-scoped authorization. Never bypass compliance checks or hard-code a universal GST rate. Stop when a business or legal rule is ambiguous. Before committing, write acceptance tests, run lint/typecheck/tests, explain security and data migration impacts, and provide steps to verify the screen/API manually. Do not mark tasks complete without a working end-to-end demonstration.

## Reusable ticket template
**Ticket ID / title:**  
**Business requirement reference:**  
**Scope:** One feature and its backend/frontend dependencies.  
**Inputs and constraints:** Known API schemas, state transitions, roles and UI components.  
**Acceptance cases:** Positive and negative tests, mobile/network edge cases.  
**Migration changes:** SQL/up/down/backfill, test data compatibility.  
**Security review:** IDOR, permissions, PII handling, provider secrets.  
**Observability:** Event names, request IDs, alerts.  
**Definition of done:** Unit + integration + E2E, screenshots/device flow, rollout flag and rollback plan.

## Recommended first agent tasks
1. Generate only the monorepo skeleton, README, ADR and CI checks; return changes for review.
2. Generate the database baseline migration and test against isolated PostgreSQL 16/PostGIS; do **not** create user-facing screens first.
3. Implement Firebase token verification, core user resolution and resource-scoped role guards; add tenant isolation tests.
4. Implement vendor/outlet and menu APIs with seed data and robust pause/available controls.
5. Implement quote pricing engine with fixture-based tests for variants, taxes and stale menu.
6. Add signed payment webhook event ingestion with replay tests before customer payment UX.

## Never let a coding agent invent
Payment provider credentials; tax rates; FSSAI proof or registration status; production vendor data; actual legal terms; payout authorization; rider identity; user consent; external partnerships; expected app-store approval; proof that code is production-safe merely because it compiles.

## Change management
Every new feature proposal must update PRD requirement ID, app flow screen/state, API contract, schema/migration as needed, security permissions, tests and rollout plan together. Prefer decision records to speculative rewrites. Implement measured rollout flags by delivery zone and app version.
