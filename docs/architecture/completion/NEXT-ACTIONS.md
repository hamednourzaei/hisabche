# Next Actions (Ordered by Release Risk & Dependency)

> **Last Verified Commit:** `5d5e5e06` | **Date:** `2026-12-03`
> Only genuine unfinished items, open defects, owner decisions, and external blockers are listed here.

## 0. Execution Plan v2.0 — Signature Required Before Any Wave

1. **Sign §8 of `docs/prompts/HISABCHE-MASTER-EXECUTION-PROMPT.md`** (`PLANNED`): no wave (C, A, B, D, E1–E7) may start until the owner ticks the block. The plan's own rule; not an agent preference.
2. **Place the 10 unclassified IDs** (105, 110, 114, 149, 155, 173, 190, 191, 224, 294) into a wave or reject them — recorded in `docs/product/IDEA-LEDGER.md` §2.
3. **Commit the batch-1 catalog (ideas 1–100).** It is not in the repository, so the ledger carries no rows for it; `HISABCHE-IDEAS-1-100-BATCH1.md` cannot be produced from evidence.
4. **Wave C decisions** (`docs/product/HISABCHE-OPS-CAL-10OF10.md` §7): approve/reject core C5; role matrix for `calendar.read`/`calendar.manage`; workspace time zone; projection vs mirror.

## 1. Critical / External Release Blockers (`BLOCKED_EXTERNAL` / `PENDING_HUMAN_CONFIRMATION`)

1. **Apply & Verify Live Supabase Migrations (`REQ-PROD-001`):** Owner executes pending `docs/*-migration.sql` and `docs/VERIFY-*.sql` in Supabase SQL Editor (`AGENTS.md` Rule 0.2).
2. **Configure & Verify Live Payment Gateway & Email/SMS (`REQ-BILLING-001`):** Complete maker-checker `GATEWAY_ENABLE` and verify live payment webhook + transactional email in staging/production.
3. **Physical Windows & Android Device E2E (`REQ-PLATFORM-001`, `REQ-SYNC-002`):** Run packaged Windows Electron installer (`package:win`) and Android APK (`android:release`) on physical devices with offline/reconnect conflict scenarios.
4. **Authenticated Playwright E2E (`REQ-UI-002`, `REQ-ONBOARD-001`):** Run Playwright `BROWSER_AUTH` crawl in Linux/CI with disposable Postgres.

## 2. High-Priority Owner Decisions (`NEEDS_OWNER_DECISION`)

5. **Owner Decision on `DUP-015` (`NEEDS_OWNER_DECISION`):** Decide whether `/marketplace` and `/market-seller` (currently hidden via `DISABLED_PAGES`) should be removed or activated.

## 3. Architectural & Coverage Debt

6. **Close Partial Capabilities & Offline Gaps (`REQ-IND-002`, `REQ-SYNC-001`):** Expand operational & offline coverage where business-critical beyond the `17/54` `available` capabilities and `233/756` `available` offline endpoints (`500/756` are `online_required` by design/scope).
7. **Align `business-capabilities.ts` Registry Metadata (`REQ-ENGINE-002`):** Routes for `contracts_recurring`, `agriculture_livestock`, `package_credits`, and `workforce_payroll` already delegate to services (`ContractsService`, `AgricultureService`, `PackageCreditsService`, `HumanResourcesService`); update `capability-claims-match-code.test.ts` + `ENGINES` if retiring the `route_owned` metadata tag.
