# HISABCHE V101 — SECURITY, TENANCY & RLS VERIFICATION

<!-- V102-UPDATE:START -->

> **V102.1 Final Verification Update (2026-11-28):** All 67 industries executed independently via Backend HTTP (`v102-67-industry-http-composition.test.ts` 68/68) and Offline SQLite LocalEngine (`v102-67-industry-journey.test.ts` 68/68), plus **60/60** cluster equivalence proof (`docs/qa/PROFILE-CLUSTERS.md`). Fixed `V101-002..004` & `V102-001..004`. Stage L suites passed cleanly post-edits including Production Web Playwright **76/76** (`next build NEXT_STANDALONE=0` + `next start`); Windows live PostgreSQL (`193` `*.pg.test.ts`), Electron GUI, and Android `adb` remain `BLOCKED_EXTERNAL` — see [`V102-EXECUTION-SUMMARY.md`](./V102-EXECUTION-SUMMARY.md) and [`FINAL-ACCEPTANCE-REPORT.md`](./FINAL-ACCEPTANCE-REPORT.md).

<!-- V102-UPDATE:END -->

**Verification Date:** 2026-11-28  
**Two-Gate Tenancy Model:** Gate 1 (Application `TenancyContext` + Capability RBAC + Static & HTTP Guards) + Gate 2 (PostgreSQL Row-Level Security + `REVOKE ALL` Function/Table Lockdown)  
**Overall Classification:** `PASS (Gate 1 App/HTTP & Static Gate 2 Migration Lockdown)` / `BLOCKED_EXTERNAL (Live PG & Live Supabase RLS Execution — embedded-postgres initdb exit 3221225794 & no production credentials)`

---

## 1. Gate 1: Application Tenancy Boundary & DB Role Architecture

1. **Workspace Boundary (`TenancyContext`, never `user_id`):**
   - Verified across `backend/src/__tests__/tenancy-static-guard.test.ts` (66/66 PASS), `tenancy-isolation.test.ts`, `tenancy-idor.test.ts`, `tenant-isolation-http.test.ts` (22/22 PASS), `platform-admin-isolation.test.ts` (10/10 PASS), `workflow-tenancy-isolation.test.ts` (6/6 PASS), and `project-members-tenancy.test.ts` (8/8 PASS).
   - Step 6 P0–P3 repairs verified cleanly:
     - `AdminControlPlaneService` (`backend/src/services/admin/admin-control-plane.service.ts:10-20,74-140,275-315`) enforces fail-closed `requireRowWorkspaceId` and centralized `parseTargetWorkspaceInput` / `parseOptionalTargetWorkspaceInput`, called by `admin-ops.routes.ts:296-352`.
     - `escalation.routes.ts` (`53-55,125,364`) requires `customer.write` / `workflow.manage` capabilities on write endpoints.
     - `updates-v2.routes.ts` (`/api/updates/v2/*`) split from public `updates.routes.ts` and requires `license.manage` on `POST /api/updates/v2/telemetry`.
     - `payment-webhook.routes.ts` delegates signature verification, secrets, and `supabase` queries into `GatewayWebhookService` (`backend/src/services/payments/gateway-webhook.service.ts`).
     - `admin.routes.ts` mutations mapped in `backend/src/utils/concurrency-safety-map.ts:508-535`.
     - `'hisabche-publishable-key'` registered in `APP_CORS.allowedHeaders` (`backend/src/index.ts:835`).
2. **Backend Supabase Role / RLS Posture (`backend/src/db.ts`):**
   - Shared backend service client `supabase` (`backend/src/db.ts:96`, `:117`) connects using `SUPABASE_SERVICE_KEY` (service role, bypasses RLS — protected unconditionally by Gate 1 `requireWorkspaceContext` + `.eq('workspace_id', ...)` static & HTTP guards).
   - User-scoped client helper `createUserScopedClient(accessToken)` (`backend/src/db.ts:203-219`) uses `SUPABASE_ANON_KEY` + caller Bearer token so PostgreSQL enforces user-session RLS (`auth.uid()` / `auth_workspace_ids()`) on cross-workspace views (`reporting.*` used by `ai-chat.service.ts`). It throws explicitly if `SUPABASE_ANON_KEY` is missing and refuses to fall back to `SUPABASE_SERVICE_KEY`.
3. **RBAC Capability Elevation & Storage / Sync Security:**
   - `write-routes-have-a-capability.test.ts` (7/7 PASS)
   - `capability-elevation-guards.test.ts` (4/4 PASS)
   - `constitution-guards.test.ts` (17/17 PASS)
   - `cross-tenant-rls-financial-write.test.ts`, `infra-and-storage-security.test.ts`, `sync-security.test.ts`, `v90-security-isolation.test.ts` (4/4 PASS) — all PASS in `task-12768` (36/36 test files, 682/682 tests, exit `0`).

---

## 2. Gate 2: PostgreSQL RLS & Migration Privilege Lockdown

1. **Authoritative Static Migration Verification (`backend/src/__tests__/rls-coverage.test.ts` + `migration-client-lockdown.test.ts`):**
   - `rls-coverage.test.ts` (**222/222 tests PASS**, `task-12768`): proves every declared table in `TENANT_TABLES` enables RLS, scopes policies through workspace membership (`auth_workspace_ids()` / `is_workspace_member()`), excludes revoked/suspended members (`has_access = true` & `suspended_at IS NULL`), has zero `42P17` mutual subqueries between `workspaces` and `workspace_members`, has zero creator-only `user_id = auth.uid()` tenant bypasses, and grants nothing to `anon`.
   - `migration-client-lockdown.test.ts` (**22/22 tests PASS**, `task-12768`): verifies all 7 updated V100 migrations (`docs/{payment-gateway-events-01,payment-gateway-events-02-rpc,payment-processor-states-01,project-change-orders-01,support-tickets-01,support-tickets-02-lifecycle,update-control-plane-01}-migration.sql`) lock write access and `SECURITY DEFINER` RPC `EXECUTE` privileges away from `PUBLIC`, `anon`, and `authenticated`.
   - Static inventory scan across `325` `docs/*-migration.sql` files observed `337` tables with explicit direct `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` statements and `181` tables with explicit `REVOKE ALL`, while remaining tenant tables receive RLS/lockdown inside `DO` loops / hardened follow-up migrations covered by `rls-coverage.test.ts`, and internal fencing tables (e.g., `writer_fencing_leases`) use strict `REVOKE ALL FROM PUBLIC, anon, authenticated`.
2. **Payment Webhook Replay-Poisoning Patch Verified:**
   - Patched `docs/payment-gateway-events-02-rpc-migration.sql:179-203` + `fake-supabase.ts:181-190` so `apply_payment_gateway_event` replay deduplication matches only `signature_verified = true AND processing_status = 'processed'`.
3. **Live Database Verification Blockers:**
   - **Local Real Postgres (`*.pg.test.ts`):** `v100-hardening-migrations.pg.test.ts` exited `1` on Windows host (`embedded-postgres@17.10.0-beta.17` `initdb` code `3221225794`; 5 tests skipped). All `193` `*.pg.test.ts` files require Linux/CI Postgres or `PGLITE_DIR`.
   - **Live Supabase RLS Session Check (`scripts/verify-rls.mjs`):** Confirmed present (`rls-coverage.test.ts:513`), `NOT_RUN` against production/live Supabase per repository no-prod-DB / no-`.env` rule.
