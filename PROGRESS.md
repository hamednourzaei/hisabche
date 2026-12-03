# Hisabche V13 — Implementation Progress

## Final Integrity Repair & Public Experience Acceptance (2026-12-03)

- **Status:** `VERIFIED_WITH_LIMITATIONS` (`84 / 100`, up from `72 / 100`)
- **Reports:** `docs/audits/HISABCHE-FINAL-INTEGRITY-BASELINE.md`, `docs/audits/HISABCHE-FINAL-INTEGRITY-REPORT.md`, `docs/audits/HISABCHE-FINAL-REMAINING-BLOCKERS.md`, `docs/audits/HISABCHE-PUBLIC-EXPERIENCE-ACCEPTANCE.md`
- **Migration:** `docs/public-experience-02-migration.sql` + `docs/VERIFY-public-experience-02.sql` (verified on Docker `postgres:17` `DOCKER_PG17_PROOF_OK`; **PENDING HUMAN CONFIRMATION** on live Supabase)
- **Ledger & Registries:** `pending-ledger.mjs --check`, `generate-registry.mjs --check`, `generate-consumer-registry.mjs --check` all `OK` (`334` migrations, `1240` endpoints)

---

| Slice                                                                            | Status                  | Notes & Evidence                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S0** Baseline, Evidence, Owner Decisions, Compatibility Matrix                 | **Done (Desk-Checked)** | `docs/audits/evidence/s0-baseline-measurements.json`, `docs/architecture/OWNER-DECISIONS.md`, `docs/architecture/SELF-UPDATING-BASELINE.md`, `docs/architecture/UPDATE-COMPATIBILITY-MATRIX.md`.                                                   |
| **S1** `packages/updater-core` Pure Package + Tests                              | **Done (Desk-Checked)** | 9 pure modules (`ports`, `semver`, `canonical-json`, `manifests`, `resolver`, `state-machine`, `cohort`, `orchestrator`, `fakes`) + `updater-core.test.ts`, `crash-points.test.ts`, `adapter-contract.ts`.                                         |
| **S2** Control Plane (Migrations, Fastify Routes, Signing CLI, PG Tests)         | **Done (Desk-Checked)** | `docs/update-control-plane-01-migration.sql`, `VERIFY-update-control-plane-01.sql`, `scripts/updates/sign-release.mjs`, `control-plane.service.ts`, `/api/updates/v2/*` routes, `update-control-plane.test.ts`, `update-control-plane.pg.test.ts`. |
| **S3** Web Adapter (Skew Detection, Chunk Retry, Financial Deferral)             | **Done (Desk-Checked)** | `apps/web/app/api/version/route.ts`, `apps/web/lib/web-updater-adapter.ts`, `apps/web/lib/__tests__/web-updater-adapter.test.ts`.                                                                                                                  |
| **S4** Electron Adapter (Ports, Slots, Protocol, AV Retry, Single-Instance)      | **Done (Desk-Checked)** | `apps/desktop/electron/main/services/updater-ports.ts`, `apps/desktop/src/__tests__/electron-updater-adapter.test.ts` + shared contract suite (`node:assert/strict`).                                                                              |
| **S5** Android Adapter (Ports, Native Fingerprint, Self-Hostable OTA, Fallback)  | **Done (Desk-Checked)** | `apps/mobile/src/host/updater-adapter.ts`, `apps/mobile/src/__tests__/android-updater-adapter.test.ts`.                                                                                                                                            |
| **S6** Shared Updater UI (`packages/ui` + `packages/app-shell` + 3-Lang i18n)    | **Done (Desk-Checked)** | `runtime-update-center.tsx`, 3-language `runtimeUpdate.*` keys (`fa`/`af`/`en`), `runtime-update-center.test.ts`.                                                                                                                                  |
| **S7** Real Module Proof (Extract Separable Module + Lifecycle/Rollback Proof)   | **Done (Desk-Checked)** | `module-contract.ts`, `module-proof.test.ts` (0 unrelated Core files changed; install, update, offline, entitlement revocation with data intact).                                                                                                  |
| **S8** Quality Gates, Bug-Class Ledger, Docs, `CLAUDE.md`/`AGENTS.md`, Gap Audit | **Done (Desk-Checked)** | 25 regression tests (`bug-class-ledger.test.ts`), seeded-violation gates (`quality-gates.test.ts`), 10 architecture/audit docs, `AGENTS.md` & `CLAUDE.md` V13 rules.                                                                               |
| **Final Verification Gate (§15)**                                                | Pending                 | Executed once after all slices.                                                                                                                                                                                                                    |

---

## V100 67-Industry QA, Workflow Verification & Autonomous Repair Ledger

- **Execution Mode:** `Full + Repair + Web First` (`hisabchev100.md`)
- **Last Verified Date:** 2026-11-28

| Stage                                                                                                       | Scope                                                                                                                                                                                                                                                                                 | Status                                                                                                      | Evidence Anchors                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage 0–1 (UI Polish + Guards)                                                                              | 66 refactored UI files, centered blurred emerald Dialog modals (`/till`, `/till?tab=exchange`, HR, billing, developers, service-delivery, cycle-count, invoice-detail), 8 pre-existing UI guard fixes                                                                                 | `PASS`                                                                                                      | `packages/ui`: eslint (0), tsc (0), `disabled-pages-door` (10/10), `pos-till-multi-currency.guard` (9/9), `i18n-keys-exist` (5/5), `guide-teaches-only-what-exists` (23/23), `industry-specs-complete` (11/11), `cloud-required` (30/30), `onboarding-bootstrap-guard` (3/3), `personal-view` (24/24) |
| Stage 2 (Reverse-Engineered Discovery)                                                                      | 67 industries, 21 engines, 54 capabilities, 7 packs, 211 features (107 local / 5 hybrid / 99 server), 750 endpoints, 30 web dashboard + 37 public + 27 admin + 130 backend + 60 local-engine routes                                                                                   | `PASS`                                                                                                      | `docs/qa/INDUSTRY-INVENTORY.md`, `docs/qa/ROUTE-NAVIGATION-INVENTORY.md`, `docs/qa/CAPABILITY-MATRIX.md`                                                                                                                                                                                              |
| Stage 3 (67-Industry Workflow Mapping)                                                                      | Workflows A–N across 67 industries + traceability + defect register                                                                                                                                                                                                                   | `PASS`                                                                                                      | `docs/qa/INDUSTRY-WORKFLOW-MATRIX.md`, `docs/qa/WORKFLOW-TRACEABILITY.md`, `docs/qa/DEFECT-REGISTER.md`                                                                                                                                                                                               |
| Stage 4–7 (Baseline Packages, Backend, Security, Financial, Web E2E, Desktop, Android)                      | Multi-package test suites, PG probe, security/financial invariants, cross-platform checks                                                                                                                                                                                             | `PASS (Unit/HTTP/Web-Public-45/Desktop-396/Mobile-222)` / `BLOCKED_EXTERNAL (PG/Auth-E2E/adb/Electron-GUI)` | `docs/qa/SECURITY-VERIFICATION.md`, `FINANCIAL-INVARIANTS.md`, `OFFLINE-SYNC-VERIFICATION.md`, `PLATFORM-COMPATIBILITY.md`, `UX-RESPONSIVE-AUDIT.md`                                                                                                                                                  |
| **V101 Stage 1–9 (Interaction Atlas + 67-Industry Ledgers & Stage 9 Gate)**                                 | 60 profile clusters across 67 industries, shared + delta Interaction Atlas (`docs/product-flow/`), P0–P3 repairs (`V101-001` webhook replay-poisoning fix), 68 machine ledgers (`docs/qa/ledger/`), 10 final `docs/qa/*.md` deliverables                                              | `PASS (Static/Unit/HTTP/Public-Web)` / `BLOCKED_EXTERNAL (Windows PG/Auth-E2E/adb/Electron-Window)`         | `docs/qa/FINAL-ACCEPTANCE-REPORT.md`, `DEFECT-REGISTER.md`, `PROFILE-CLUSTERS.md`, `TEST-STRATEGY.md`                                                                                                                                                                                                 |
| **V102 Stage A–L (Deep 35-Col Atlas, 67-Industry HTTP+SQLite Execution, P0–P3 Fixes & Production Web E2E)** | 12 V102 35-col shared modules (`32` control groups), 67 industry Sections A–H specs + 68 V102 ledgers + 67 unique `runId`s, `60/60` cluster equivalence, repaired `V101-002..004` & `V102-001..004`, full Stage L suite + Production `next build`/`next start` Web Playwright `76/76` | `PARTIAL (HTTP/SQLite 67/67 + Web Prod 76/76 + Jest PASS; PG/Electron GUI/adb BLOCKED)`                     | `docs/qa/V102-EXECUTION-SUMMARY.md`, `docs/qa/FINAL-ACCEPTANCE-REPORT.md`, `docs/qa/DEFECT-REGISTER.md`, `docs/qa/ledger/v102/_shared-core.json`                                                                                                                                                      |

---

## V108 Complete Product Engineering, Interaction Atlas & 67-Industry Verification (`docs/prompts/HISABCHE V103.md`)

- **Current State:** `R0`–`R7`, `R9` executed; **`R8` held at Mandatory `G1` Dashboard Owner Approval Gate** (`NOT_PRODUCTION_READY` until `REAL_PG`/`BROWSER_AUTH`/native devices + `D1`–`D15` + `G1`–`G3` are resolved)
- **Last Verified Date:** 2026-11-29
- **Mandatory Gates:** (1) `REAL_PG` `BLOCKED` on Windows (`0` fake PG greens); (2) Interaction Atlas reviewed (`2,943` bindings; all `4` `window.confirm` defects fixed post-audit with `<ConfirmDialog>` + guard); (3) Dashboard `G1` Owner Approval Gate enforced (`G2`/`G3` not bypassed)

| Run    | Scope                                                  | Status                                                                                                            | Evidence Anchors                                                                                                                                                                  |
| ------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R0** | Environment Bootstrap & Production-Target Guard        | `PASS` (`REAL_PG`/`BROWSER_AUTH`/`ELECTRON_GUI`/`NATIVE_*`/`STAGING` = `BLOCKED`, `BROWSER_PUBLIC` = `AVAILABLE`) | `docs/qa/ENVIRONMENT.md`, `disposable-pg.ts`, `pg-preflight.setup.ts`, `disposable-pg-safety.test.ts` (6/6 PASS)                                                                  |
| **R1** | Source-of-Truth Repository & Public Website Audit      | `PASS` (discrepancies & FAQ/pricing/iOS defects logged)                                                           | `docs/architecture/V108-SOURCE-OF-TRUTH.md`, `V108-OWNER-DECISIONS.md` (`D1`–`D15`), `packages/ui` landing tests (93/93 PASS)                                                     |
| **R2** | Complete Interaction Atlas                             | `PASS` (`BROWSER_AUTH` crawl `BLOCKED`; 4 `window.confirm` fixed post-audit)                                      | `docs/product-flow/INTERACTION-ATLAS-INDEX.md` (718 files, 2,943 handlers, 4 `<ConfirmDialog>` replacements), `no-native-dialogs.test.ts`, `industry-profile-registry` (3/3 PASS) |
| **R3** | Entry, Authentication & Workspace Journey              | `PASS` (`REAL_PG`/`BROWSER_AUTH` `BLOCKED`)                                                                       | `docs/product-flow/screens/ENTRY-AUTH-WORKSPACE-SPECS.md`, backend auth/tenancy (88/88 PASS), UI guards (31/31 PASS)                                                              |
| **R4** | Onboarding & Operational DNA                           | `PASS` (`REAL_PG`/`BROWSER_AUTH` `BLOCKED`)                                                                       | `docs/product-flow/screens/ONBOARDING-DNA-SPEC.md`, `@hisabche/validation` (106/106, 1,277/1,277 PASS), backend profile (42/42 PASS)                                              |
| **R5** | Shared Financial, Inventory & Operational Engines      | `PASS` (`FAKE_DB` 183/183; `REAL_PG` `BLOCKED`)                                                                   | `docs/qa/FINANCIAL-INVARIANTS.md`, `r5-financial-inventory.json` (11/11 files, 183/183 PASS)                                                                                      |
| **R6** | Offline, Sync, Tenant Isolation & Security             | `PASS` (`JEST_ONLY`/`FAKE_DB`; `REAL_PG`/live OS `BLOCKED`)                                                       | `sync` (42/42), `app-bridge` (65/65), `desktop` Jest (397/397), `mobile` Jest (222/222), `p0-remediation-sync` (3/3 PASS)                                                         |
| **R7** | 67-Industry Proof                                      | `PASS (HTTP+SQLite 67/67)` / `BLOCKED (REAL_PG & BROWSER_AUTH 0/67)`                                              | `docs/qa/V108-67-INDUSTRY-MATRIX.md`, `v102-67-industry-http-composition` (68/68 PASS), `v102-67-industry-journey` (68/68 PASS)                                                   |
| **R8** | UI/UX Reconstruction with Owner Approval Gates         | `NEEDS_OWNER_DECISION` (**Held at `G1` Dashboard Gate**)                                                          | `docs/product-flow/screens/DASHBOARD-G1-SPEC.md`, `r8-ui-ux-gates.json`, UI Dashboard/Token tests (40/40 PASS)                                                                    |
| **R9** | Billing, Lifecycle, Performance & Production Readiness | `PASS` (Verdict: **`NOT_PRODUCTION_READY`**)                                                                      | `docs/qa/WEAKNESS-REGISTER.md` (100/100 IDs reconciled), `EVIDENCE-INDEX.md`, `V108-FINAL-ACCEPTANCE-REPORT.md`, `api` (322/322), `admin` (97/97), `i18n` (29/29)                 |

---

## V108 Items 6–8 & V109 Windows QA Recovery / Full Monorepo Execution (`docs/prompts/HISABCHE V109.md`)

- **Last Verified Date:** 2026-11-29
- **Final Verdict:** `IMPLEMENTED_NOT_LIVE_VERIFIED` (`NOT_PRODUCTION_READY` until Linux CI `REAL_PG` + `BROWSER_AUTH` + host binary cleanup + Staging smoke pass)

| Track                                          | Scope & Changes                                                                                                                                                                                                                                                                                                                                                                                                            | Status                                                                                                                                                                                    | Exact Verification Evidence                                                                                                                                                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **V108 Items 6–8**                             | Onboarding-anchored 7-day Pro trial (`BillingService.startTrialOnOnboardingComplete`), Free-vs-Pro copy alignment (`pricing-scene`, `faq-scene`, `common.json`), metadata `Web, Windows, Android`, self-service sessions & account deletion (`W022`/`W025`), `R8` `G1`–`G3` approval, single-core `vertical_ops` engine covering all 13 planned capabilities (`V43` SQLite + `/api/vertical-ops` + `<VerticalOpsPanel />`) | `PASS (Unit/HTTP/SQLite/UI)` / `BLOCKED (REAL_PG)`                                                                                                                                        | `@hisabche/backend` (`519/519`, `6,220/6,220`), `validation` (`106/106`, `1,277/1,277`), `local-engine` (`111/111`, `764/764`), `api` (`322/322`), `i18n` (`29/29`), `app-bridge` (`65/65`)                           |
| **V109 Settings & `'other'` Onboarding Fixes** | Fixed `<Dialog>` horizontal clipping & overlapping Persian buttons in `dialog.tsx` & `role-onboarding-panel.tsx` (`V109-DEF-001`), plus `setStoreSize` Step-2 skip bug on `'other'` trade in `onboarding.slice.ts` (`V109-DEF-006`)                                                                                                                                                                                        | `PASS`                                                                                                                                                                                    | `extended-capabilities-ui.test.tsx` (`2/2`), `@hisabche/store` (`25/25`, `onboarding-owner` `5/5`), `@hisabche/ui` (`247/248` passed, `1` gated skip), live `/fa/settings` modal `0` overflow (`1366x768`, `360x800`) |
| **V109 Windows Recovery & Chrome Proof**       | Provisioned clean `@electric-sql/pglite@0.6.1` (`PostgreSQL 19.0`), fixed 3 migration SQL compat issues (`V109-DEF-007`) + `pg-mirror` perf (`signup` `10.4s -> 66ms`, `328` migrations loaded), restored `initdb.exe` PE (`0x20b`, still `0xC0000142`), and recorded WSL2 Ubuntu + Docker Desktop `4.100.1` + `platform-tools` lock awaiting reboot                                                                       | `BROWSER_PUBLIC PASS (98/98)` · `BROWSER_AUTH PASS (business-day 2/2 + 66/67 batch + other 1/1)` · `Desktop/Mobile Jest PASS (397+222)` · `REAL_PG/ELECTRON_GUI/NATIVE_*/STAGING BLOCKED` | `docs/qa/V109-WINDOWS-ENVIRONMENT-INVENTORY.md`, `V109-WINDOWS-EXECUTION-REPORT.md`, `V109-REMAINING-BLOCKERS.md`                                                                                                     |

---

## 67-Industry Experience, Route, UI & Core Isolation Audit (`docs/prompts/HISABCHE-67-INDUSTRY-ISOLATION-AUDIT.md`)

- **Last Verified Date:** 2026-11-30
- **Verdict:** `IMPLEMENTED_NOT_LIVE_VERIFIED` (Unit/Contract/HTTP-Inject/SQLite/DOM Isolation Suites **PASS 67/67**; Live Browser Playwright E2E & Live Postgres `REAL_PG` not run in this session)

| Track                                                                                | Scope & Changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Status                                                      | Exact Verification Evidence                                                                                                                                                           |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Single-Core Profile Enforcement (`@hisabche/validation` + `backend`)**             | Added `requestedCapabilitiesForTypes` + `profileAllowsCapability` in `industry-profiles.ts`; removed `isGeneric` bypass in `profile-capability.middleware.ts`; fixed `clinic`/`optician`/`photography` DNA `archetypeHint` (`APPOINTMENT_SERVICE`) in `operational-dna.ts`; attached `requireProfileCapability`/`requireAnyProfileCapability` across `exchange`, `vertical-ops`, `agriculture`, `roll-cutting`, `metal-rates`, `manufacturing`, `transport`, `package-credits`, `appointment`, and `service-delivery` routes                                                                                                                                                                                                       | `PASS (Unit + HTTP Inject 67/67)`                           | `@hisabche/validation` (`107/107`, `1348/1348`), `@hisabche/backend` (`industry-isolation-http.test.ts` `69/69`, `workspace-profile.test.ts` `23/23`, `--pool=forks` `4/4` `170/170`) |
| **Offline SQLite Profile Enforcement (`@hisabche/local-engine`)**                    | Added `requireLocalProfileCapability` in `packages/local-engine/src/auth.ts`, `LOCAL_ROUTE_PROFILE_GUARDS` in `index.ts`, and dynamic per-capability checks in `vertical-ops.ts` returning `403 CAPABILITY_NOT_ENABLED` offline parity                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `PASS (SQLite 67/67)`                                       | `packages/local-engine/src/__tests__/industry-isolation-offline.test.ts` (`68/68` PASS)                                                                                               |
| **UI Hubs, Panels, Routes & Dashboard Isolation (`@hisabche/ui` + `@hisabche/api`)** | Exposed `declared` + `businessTypes` in `useBusinessProfile`; blocked cross-workspace `deviceDna` fallback in `useOperationalDna`; gated `TillContainer` (`exchange` tab), `CustomersHubContainer` (`sessions`, `repairs`, `salonSetup`, `commission`, `contracts`), `ManufacturingContainer` (`/manufacturing` direct URL -> `<NoAccessNotice />`), `DashboardContainer` (`ManufacturingDashboardCard`, `SalonOperationsCard`, `useServiceDeliverySessions(..., { enabled })`), `WarehouseDetailContainer`, and extended-ops panels (`VerticalOpsPanel`, `WarehouseDiagnosticsPanel`, `FinanceCompliancePanel`, `OrdersExpressPanel`, `AgriculturePanel`); synced `docs/industries/*` & `docs/architecture/capability-matrix.csv` | `PASS (DOM & Guard Suites 67/67)` / `NOT_RUN (Browser E2E)` | `@hisabche/ui` (`248/249` active passed, `3027/3029` passed including `industry-isolation-ui.test.tsx` `70/70` & `industry-specs-complete.test.ts` `11/11`), `docs/industry-audit/*`  |

---

## Final Verification — Industry Isolation Gate Resolved (2026-11-30)

- **Status:** `VERIFIED_WITH_LIMITATIONS`
- **Commit SHA:** `85ab0338d3137657837ffe33cbe859b9bfb95807` (pushed to `origin/main`; Vercel deployment `success`)
- **Production URL:** `https://hisabche.com` — `/api/version` returns `buildId=85ab0338d3137657837ffe33cbe859b9bfb95807` (exact SHA match)
- **Isolation test fix:** `apps/web/e2e/journey-isolation-locales.spec.ts` — added 50-req/min pacer (same convention as `journey-industries.spec.ts`; signed-in budget 300/min, anonymous 100/min untouched), strict 403 classification via the canonical `profileAllowsCapability` gate judged against the workspace phase active at request start, 428 accepted only pre-onboarding-completion with `ONBOARDING_REQUIRED`. **429 is never tolerated; no assertion was skipped, suppressed, or weakened.** Rate limiting was NOT disabled. Fix is uncommitted in the working tree (owner commits).

### Executed commands & results (all local, exit codes verified)

| Command                                                                                                   | Result                                                                                                 | Exit |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---- |
| `pnpm install --frozen-lockfile`                                                                          | Already up to date                                                                                     | 0    |
| `npx next build` (`apps/web`)                                                                             | Compiled 20.5s, TypeScript 51s                                                                         | 0    |
| `npx playwright test -c playwright.journey.config.ts` (real Chrome, clean PGlite backend, 328 migrations) | **67 passed (37.6m)** — expected=67, unexpected=0, skipped=0, retries=0                                | 0    |
| `npx playwright test` isolation spec, run 2                                                               | 1 failed — test-harness bug `res.timing()` (not a product defect)                                      | 1    |
| `npx playwright test` isolation spec, run 3 (after harness fix, clean backend)                            | **1 passed (7.9m)** — unexpected=0, expectedCapabilityDenials=15, expectedOnboardingGates=1, retries=0 | 0    |
| `npx vitest run` disposable-PG suite vs Docker `postgres:17` (17.12)                                      | **7 passed** (row locks, RLS w/ real roles, constraints, idempotency)                                  | 0    |
| `npx tsx verify-migrations-pg17.mts` vs same real PG                                                      | **328 migrations**, 400 tables, 378 RLS-enabled, 405 FKs, 208 policies, 0 errors                       | 0    |
| `npx vitest run src/__tests__/industry-isolation-67.test.ts` (`packages/validation`)                      | **71 passed (2.27s)**                                                                                  | 0    |

### Final isolation failure breakdown

Original 201 recorded failures = 1×428 (correct `ONBOARDING_REQUIRED` gate) + 13×403 (correct `CAPABILITY_NOT_ENABLED` probes) + ~187×429 (spec had no pacer). After fix: **0 unexpected errors**; 15 denials each verified against the canonical profile gate (recipe_bom / currency_exchange / resource_capacity / room_nights vs mechanic / currencyExchange / clinic), 1 onboarding gate verified pre-completion; complete-onboarding transition verified (200). Zero 429s under pacing.

### Environment separation (never conflated)

- **PGlite (WASM):** journey backend for both browser E2E runs — labeled PGlite, NOT real PostgreSQL.
- **Real PostgreSQL 17.12 (Docker `hisabche-qa-pg17`, disposable):** 7 integration tests + full 328-migration schema verification. Embedded-postgres native binaries remain blocked on this machine (error 1314 / 0xC0000142); project's external-PG path (`HISABCHE_TEST_PG_URL`) used instead. Bundled target is 17.10; verified on 17.12 (same major).
- **Local E2E:** web `next dev` :3039 + Fastify journey backend :4100.
- **Production smoke (non-destructive, unauthenticated only):** `/` 307, `/fa/signup` `/fa/login` `/en/signup` `/fa/dashboard` `/api/version` 200; `api.hisabche.com` login with invalid credentials → 401 `Invalid email or password`; protected routes (`/api/analytics/dashboard`, `/api/governance/my-capabilities`, `/api/workspaces`) → 401 without token. No data created/modified, no migrations run against Production.

### 67-industry matrix

`e2e-evidence/INDUSTRY-VERIFICATION-MATRIX.md` — 67 rows with source evidence (profiles/capabilities from `packages/validation/src/schemas/industry-profiles.ts`, 17 capability-gated route files mapped). Generic journey VERIFIED for all 67; specialized workflows: **3 VERIFIED (isolation E2E: mechanic, currencyExchange, clinic — gating level), 12 PARTIAL (denial proven, positive flow not browser-tested), 48 NOT E2E-VERIFIED (unit/source only), 4 GENERIC ONLY**. Screenshots: `e2e-evidence/*.png` (fa RTL, af RTL mobile 375px, en LTR, fx till).

### Remaining limitations / defects (by impact)

1. **Medium — coverage:** positive specialized workflows for 64 industries not browser-verified (unit/HTTP/SQLite suites cover isolation logic; generic sale ≠ specialized workflow proof).
2. **Medium — Production auth flows NOT VERIFIED:** no Production credentials available; authenticated signup/onboarding/workspace smoke could not run against Production (local E2E covers these flows).
3. **Low — registry:** `room_nights` capability owned by no industry; `table_service` offline-only (no backend route) — per matrix source audit.
4. **Low — environment:** embedded-postgres Windows binaries still blocked; real-PG verification requires Docker/external PG on this machine.
5. **Housekeeping:** uncommitted `journey-isolation-locales.spec.ts` fix, auto-generated `next-env.d.ts`, untracked `e2e-evidence/` — owner to commit.

---

## V8 â€” Unified Single-Core, 67-Industry & Production-Grade Execution (`docs/prompts/HISABCHE-V8-UNIFIED-SINGLE-CORE.md`)

- **Execution mode:** source-first, wave-ordered (`docs/prompts/HISABCHE-V8-EXECUTION-STEPS.md`)
- **Last verified date:** 2026-11-30
- **Overall status:** `IMPLEMENTED_NOT_LIVE_VERIFIED` (Wave 0 complete; Wave 1 UI-query-leak slice complete; remaining Wave 1 gates pending)

| Wave      | Scope                                                                                               | Status           | Evidence                                                                                                                                                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0**     | Baseline, registry counts, real PG17 harness, deterministic matrix                                  | `PASS (machine)` | `backend/src/__tests__/v8-wave0-contract.test.ts` 9/9; `disposable-pg-safety.test.ts` 7/7; `v8-wave0-real-pg.pg.test.ts` 2/2 against external disposable PostgreSQL **17.12** (`engine=external server_version=17.12 (Debian 17.12-1.pgdg13+1)`); `packages/validation` registry 78/78; `tsc --noEmit` 0 in backend + validation                               |
| **1**     | Security, capability gates, UI query isolation                                                      | `PARTIAL`        | 3 confirmed UI query leaks fixed: `use-business-profile.ts` explicit lifecycle + `settled`; `useVerticalOps` / `useFxSettings` `enabled` gates; `vertical-ops-panel.tsx` and `gold-rate-board-panel.tsx` gated. `tsc --noEmit` 0 in api + ui; UI tests 72/72; eslint 0. `REQUESTED` split, all-route profile gates and `vertical-ops` RBAC/PATCH still pending |
| **2â€“7** | Accounting core, 12-axis contract, 11 verticals, 56 industries, scale/offline/locale, release gates | `NOT_STARTED`    | â€”                                                                                                                                                                                                                                                                                                                                                            |

### Wave 0 harness facts

- External opt-in is now `HISABCHE_TEST_PG_URL` + `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1` (legacy `HISABCHE_TEST_PG_DISPOSABLE=yes` kept).
- Production/Supabase/pooler and non-local hosts are hard-refused before any connection; credentials are never logged; the external database is never dropped â€” only the per-run `qa_m5_<random>` database is created and dropped.
- `SHOW server_version` is executed and printed as `[real-postgres] engine=<engine> server_version=<version>`; PGlite is reported as `pglite`, never as PostgreSQL 17.
- `pg-preflight.setup.ts` skips the embedded-binary guards only when a declared-disposable external server is configured, so the external path can actually run on this machine.
- The canonical registry is exactly 67 `INDUSTRY_KEYS`, 11 `OPERATOR_KEYS`, 7 `PACK_IDS`; the prompt's illustrative `hotel` / `freight` / `goldSeller` / `ironSeller` names are **not** added (they map to existing canonical keys).

### Wave 1 UI query leak facts

- `useBusinessProfile()` now exposes `status` (`auth_loading | workspace_unresolved | profile_loading | loaded_declared | loaded_undeclared | migration_fallback | error`) and `settled`.
- `useVerticalOps(capability, { enabled })` and `useFxSettings({ enabled })` default to enabled, so existing callers are unchanged.
- A jewellery workspace (no `currency_exchange`) fires **0** `/api/fx/settings` requests once the profile is settled; unknown/empty trades keep the old behaviour instead of hiding a needed setting.

### Remaining Wave 1 work (next checkpoint)

1. `requestedCapabilities` must not authorize unless activated by workspace entitlement; needs a full 67-profile impact audit and a `403 CAPABILITY_NOT_ENABLED` with `state: 'REQUESTED'`.
2. Add the missing profile gates in `operations.routes.ts`, `project.routes.ts`, `quality.routes.ts`, `order-deposit.routes.ts`, warranty claims (`budgets*` stays shared-core).
3. `vertical-ops` domain RBAC + per-record `PATCH` (`(id, workspace_id)` first, then capability + permission + transition + `accessReason`).
4. Run the HTTP security/isolation suites on real PG.

### Wave 1 item 1.2 — `requestedCapabilities` impact audit (2026-11-30)

- **Status:** audit recorded, enforcement `PENDING OWNER DECISION` — no registry, gate or route changed.
- **Evidence file:** `docs/industry-audit/CAPABILITY-REQUESTED-IMPACT-AUDIT.md` (67-row measured table).
- **Measured:** 110 enabled capability attachments, **78 requested-only attachments**, **all 78 usable**, spread over **49 of 67 trades** — so `requestedCapabilities` is not a wish list today; it is the live authorization path behind visible screens (mechanic repair board, roll cutting, table service, resource capacity, warranty claims, project costing, `installments`).
- **Blocking question for the owner:** approve Option A (move those 78 from `requested` to `capabilities`, then make the gate authorize enabled-only) or accept Option B (tighten now and deny 49 trades).
- **Also pending:** `table_service` has no backend route (local engine only), `installments` ownership for travelAgency/education.
- **Checks run:** `node scripts/code-intel.mjs prepare` → FRESH; registry probe `npx vitest run` (temporary file, deleted) → totals above; `git diff --check` → see report.

### Wave 1 item 1.2 — REQUESTED gate closed with evidence-based classification (2026-11-30)

- **Decision (owner):** no global Option A/B; classify each requested-only attachment as
  `VERIFIED_IMPLEMENTED` / `SHARED_CORE` / `PARTIAL_IMPLEMENTATION` / `REQUESTED_ONLY`, then enable only
  the proven chains and keep the rest limited and explicit.
- **Registry result:** 78 requested-only attachments → **45 enabled** (work_queue_sla, resource_capacity,
  contracts_recurring, roll_cutting, serialized_items, warranty_claims, the four manufacturing
  capabilities, crop_cycle, livestock_register, fleet_dispatch/delivery_pod, the three gold capabilities),
  **33 stay requested** (batch_expiry, table_service, project_costing, timesheet_billing, area/length/
  tiered/volume pricing, asset_rental, trade-level recipe_bom/production_batch for bakery/restaurant/
  cafe/printing, installments + deposits_liability as shared core).
- **Gate:** `profileAllowsCapability(..., { surface: 'server' })` authorizes enabled only; backend is the
  single server call site and now returns `state: REQUESTED | DISABLED`. Presentation surface (default)
  is unchanged, so no UI/offline workflow regressed.
- **Security fix beside it:** `/api/warranty-claims` (GET/POST) had a permission check but no profile
  gate — closed.
- **Evidence file:** `docs/industry-audit/CAPABILITY-REQUESTED-IMPACT-AUDIT.md` (per-capability table +
  before/after matrix for all 67 trades: 188 → 155 server-authorized attachments, 33 denied).
- **Regenerated guards:** capability-matrix.csv, INDUSTRY-COVERAGE-TABLE (.md/.csv),
  industry-diff.generated.md, INDUSTRY-REGISTRY.md, sellable-industries.json, SELLABLE-INDUSTRIES.md.
- **Checks:** validation `tsc --noEmit` 0; validation `vitest run` 1415/1417 (the 2 red are
  `migrations-ledger`, pre-existing from the untracked `docs/zz-accounts-role-union-01-migration.sql`
  left by an earlier session); backend `tsc --noEmit` 0; backend targeted 100/100; eslint 0 on all
  eight touched files.

### Wave 1 CLOSED (machine gates) — route-family gates + record-scoped vertical ops (2026-11-30)

- **Status:** `IMPLEMENTED_NOT_LIVE_VERIFIED` (no live DB; PG17 path `BLOCKED_EXTERNAL` on this machine).
- **Gates added:** batches/expiry/lot-trail → `batch_expiry`; every serial transition → `serialized_items`;
  `/operations/timesheets*` → `project_costing` / `timesheet_billing`; warranty claims → `warranty_claims`;
  `PATCH /api/vertical-ops/:id` → the record's own capability with a workspace-scoped 404 first.
  Budgets, order deposits and installments stay ungated (shared core).
- **Registry follow-up:** `batch_expiry` on for grocery/fruitVegetable/spices/flowers; `project_costing` +
  `timesheet_billing` on for construction/consulting; `bakery` deliberately left `REQUESTED`.
- **Tests (new):** `backend/src/__tests__/wave1-route-gates.test.ts` — 7 HTTP tests (positive, negative with
  exact `state`, cross-tenant 404, any-of bypass refusal, shared-core budgets).
- **Checks:** backend `tsc --noEmit` 0; validation `tsc --noEmit` 0; validation suite 107/108 files
  (only the pre-existing `migrations-ledger` red, caused by the untracked
  `docs/zz-accounts-role-union-01-migration.sql` from an earlier session); backend `wave1-route-gates` +
  `industry-isolation-http` green; eslint 0 on every touched file.
- **Not done in Wave 1:** vertical-ops domain permission split (`clinical.*`, `pharmacy.*`) — needs RBAC
  registry + role UI + 3 locales; `project.routes.ts` billing preview gate pending the project-capability
  decision. Both recorded in `docs/industry-audit/CAPABILITY-REQUESTED-IMPACT-AUDIT.md`.
- **Waves 2–7:** `NOT_STARTED` — no code, no claim.

### V8 run-to-completion directive

- Canonical supplement written to `docs/prompts/HISABCHE-V8-RUN-TO-COMPLETION.md`.

### Wave 2 slice — journal FX currency scale (2026-11-30)

- **Defect (proven in source):** `docs/journal-lines-currency-memorandum-01-migration.sql:123` divided the
  foreign minor amount by a constant `/ 100.0`. For 0-decimal currencies (AFN/IRT/IRR/PKR/JPY) the FX
  product was 100× too small and for 3-decimal (IQD/XAU/XAG/XPT/XPD) 10× too big, so
  `JOURNAL_LINE_FX_MISMATCH` fired on correct entries and missed wrong ones.
- **Fix (files only, not applied):** `docs/journal-line-currency-scale-01-migration.sql` adds
  `public.currency_minor_scale(text)` (SQL twin of `packages/formatting` `FRACTION_DIGITS`, revoked from
  anon/authenticated) and recreates `accounting_post_journal_entry` with the same signature/body except the
  FX line. `docs/VERIFY-journal-line-currency-scale-01.sql` is read-only; every query labelled
  `PENDING HUMAN CONFIRMATION`.
- **Test:** `backend/src/__tests__/journal-line-currency-scale-01.pg.test.ts` — runs the migration twice on a
  real Postgres and asserts toman/dollar/dinar accept, wrong rate/absent rate refused, balance rules
  unchanged, stored foreign fields written, helper not executable by anon/authenticated.
- **Gate status:** the PG run on this machine is `BLOCKED_EXTERNAL` (embedded-postgres fails to start —
  `Unknown Error: undefined`, hook timeout). The file compiles (`tsc` 0) and lints (eslint 0); the assertions
  are unexecuted here and must run on Docker/CI.
- **Ledger:** `docs/MIGRATIONS-PENDING.md` regenerated with the canonical script → 328 migrations, 198 with
  VERIFY, 214 with a PG test (also records the pre-existing untracked `zz-accounts-role-union-01` file; it
  does not claim anything is applied).
- **Waves 2 (remaining), 3, 4, 5, 6, 7:** `NOT_STARTED`.

### Wave 2 — real PostgreSQL 17 gate (2026-11-30, Docker)

Docker is available on this machine (`hisabche-qa-pg17`, image `postgres:17`, `127.0.0.1:5433`), so the
gate that was `BLOCKED_EXTERNAL` now runs for real through the repository's own opt-in path
(`HISABCHE_TEST_PG_URL` + `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1`, a throwaway `qa_m5_<random>` database
created and dropped by `helpers/disposable-pg.ts`).

| Gate                           | Command                                                                               | Engine                                        | Result                               |
| ------------------------------ | ------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------ |
| Journal FX currency scale      | `npx vitest run src/__tests__/journal-line-currency-scale-01.pg.test.ts --project pg` | PostgreSQL 17.12 (Debian) — `engine=external` | **10 passed / 10**                   |
| Largest-remainder conservation | `npx vitest run src/__tests__/overhead-allocation.test.ts` (packages/validation)      | Node                                          | **6 passed / 6**                     |
| Whole `pg` project             | `npx vitest run --project pg`                                                         | PostgreSQL 17.12 — `engine=external`          | recorded in the Wave 7 section below |

- The currency-scale test was rewritten to the canonical `openRealDatabase()` helper (external disposable /
  embedded / PGlite), so it runs unchanged in CI and here; it reports the engine and `server_version` it
  actually opened and never relabels PGlite as PostgreSQL.
- Largest-remainder proofs added to the existing file (not a second implementation): exact pool conservation
  for pools 0…999 across four weight vectors, determinism with index tie-break (`[34, 33, 33]`), a negative
  pool (credit) that keeps its sign, and a zero-weight target that receives nothing.
- **Still open in Wave 2 (no code exists, and inventing it would be a policy decision):** IAS 21
  non-monetary obligations (`NEEDS_OWNER_DECISION`: which account pairs, remeasurement recurrence), IAS 2
  normal-vs-abnormal wastage split (`NEEDS_OWNER_DECISION`: the policy threshold/account), and a dedicated
  IFRS 15 owned-vs-consigned proof beyond `bundles-consignment-commission.service.ts`.

### Wave 7 (partial) — four workers, real PostgreSQL 17 (2026-11-30)

The owner asked for ≥4 workers. `--maxWorkers=4` overrides the `maxWorkers: 2` in `backend/vitest.config.mts`
for the run only (the config is not edited).

| Suite                                  | Command                                                | Result                                                     |
| -------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------- |
| backend unit                           | `npx vitest run --project unit --maxWorkers=4`         | see the Wave 7 table in the final report                   |
| packages/validation                    | `npx vitest run --maxWorkers=4`                        | **108 files / 108 passed**                                 |
| pg files that use `openRealDatabase()` | `npx vitest run --project pg --maxWorkers=4 <4 files>` | **4 files / 25 tests, PostgreSQL 17.12 `engine=external`** |

**Two guard tests were blind to a spread, and Wave 1 tripped them.** `operations.routes.ts` now hoists the
gates as `const batchRead = [...stockRead, batchesGate]`. `helpers/route-source.ts` resolved a shared const
one level deep and neither guard followed `...stockRead`, so 18 endpoints that _do_ declare
`requireWorkspaceContext` and `requireCapability` were reported as declaring neither.
`workspace-guard-order.test.ts`, `vertical-slice-integration.test.ts` and the route reader now follow spreads
(transitively, depth-capped) — the guards got stronger, no test was loosened.

**Generated artifacts regenerated with their canonical scripts:** `docs/MIGRATIONS-REGISTRY.json`
(328 migrations) and `docs/architecture/capability-matrix.csv` (its `server_route` citations had drifted by
the Wave 1 edits; `capability-matrix-csv.test.ts` proves every citation again).

**Coverage limit measured, not assumed:** 4 of 196 `*.pg.test.ts` files use the canonical
`openRealDatabase()` helper and therefore run on the Docker PostgreSQL; the other 192 still boot
`embedded-postgres` directly, which cannot start on this machine (60 s hook timeout each). Running the whole
`pg` project here is therefore neither fast nor meaningful until those files move to the helper — that is a
separate, large refactor and was not done.

### Wave 7 (partial) — numbers measured with 4 workers

| Suite                                        | Command                                                | Files            | Tests                  | Duration                  |
| -------------------------------------------- | ------------------------------------------------------ | ---------------- | ---------------------- | ------------------------- |
| backend unit                                 | `npx vitest run --project unit --maxWorkers=4`         | 522 / 522 passed | **6314 / 6314 passed** | 175.5 s                   |
| packages/validation                          | `npx vitest run --maxWorkers=4`                        | 108 / 108 passed | —                      | —                         |
| Docker PostgreSQL files (`openRealDatabase`) | `npx vitest run --project pg --maxWorkers=4 <4 files>` | 4 / 4 passed     | 25 / 25                | PostgreSQL 17.12 external |

The first 4-worker run was red on three guards: two did not follow a spread in the hoisted gate list, and one
required the ledger line for the two `vertical-ops` writes whose authorization moved into the handler
(`requireRecordPermission` → `holds()`). All three were repaired by making the proof stronger — the route
reader and the write-route guard now follow spreads and local authorization helpers instead of name-matching —
and `docs/MIGRATIONS-REGISTRY.json` plus `docs/architecture/capability-matrix.csv` were regenerated with their
canonical scripts because the Wave 1 edits had moved the cited lines.

### Wave 4 — restaurant / cafe table service, server side (2026-11-30)

`table_service` used to exist only in `packages/local-engine` (a device-local `table_orders` table): the online
product had no floor at all, so a restaurant workspace could not seat a table from the web app. That is now a
real backend capability, on the same boundary the local engine states.

| Piece                                | Path                                                                  |
| ------------------------------------ | --------------------------------------------------------------------- |
| Migration (+ Rollback, idempotent)   | `docs/restaurant-tables-01-migration.sql`                             |
| Read-only verification               | `docs/VERIFY-restaurant-tables-01.sql` — `PENDING HUMAN CONFIRMATION` |
| Real-Postgres test (migration twice) | `backend/src/__tests__/restaurant-tables-01.pg.test.ts`               |
| Service (RPC authority)              | `backend/src/services/table-service.service.ts`                       |
| Routes + two gates                   | `backend/src/routes/table-service.routes.ts`                          |
| Registration                         | `backend/src/index.ts`                                                |
| Concurrency evidence (4 entries)     | `backend/src/utils/concurrency-safety-map.ts`                         |

**Invariants enforced by the database, not by Node:** one open session per `(workspace, table)` through a partial
UNIQUE index; `table_session_open` locks the table row `FOR UPDATE` before it decides; the caller's idempotency
key is unique per workspace, so a retry returns the first seating; the kitchen stage only moves forward
(`seated → ordered → served`); closing twice is the same state; a cross-tenant id is `TABLE_NOT_FOUND` /
`TABLE_SESSION_NOT_FOUND`, never a leak.

**Gates:** `requireProfileCapability('table_service')` (is table service ON for this business) plus
`requireCapability('invoice.read' | 'invoice.create')` (may this person read the floor or seat a table). Seating
is the start of a sale; there is no separate POS permission and inventing one is a permission-policy decision.

**Measured:** `restaurant-tables-01.pg.test.ts` → **10/10 passed**, PostgreSQL 17.12 (`engine=external`), after
the migration installed twice. The migration was also installed through `psql -v ON_ERROR_STOP=1` on a scratch
database (created and dropped for the check) to catch syntax the test harness would have hidden.

**Not done for this capability (honest):** the web/desktop UI, the `@hisabche/api` hook, the three i18n
languages, the local-engine to server sync of a session, and an HTTP authorization test (403 for a workspace
without the profile capability, 201 for a restaurant). No money or stock is posted by any of this, so the
accounting boundary is unchanged.

### Wave 2 — service-level money paths no longer assume two decimals (2026-11-30)

The route-level guard (`currency-scale-route-guards.test.ts`) covered two HTTP edges. Five service-level
money paths still rounded with `Math.round(x * 100) / 100`, which is correct only for a 2-decimal book:
AFN/IRT/IRR/PKR/JPY keep a fraction they cannot have, and IQD/XAU/XAG/XPT/XPD lose the third decimal.

| Path                                      | Before                                             | Now                                                                                        |
| ----------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `AccountingService.postedOnAccount`       | `Math.round(total * 100) / 100`                    | `roundMajor(total, currency ?? baseCurrencyOf(ws))`; the port takes an optional `currency` |
| `InvoiceService.deferredRevenueOfInvoice` | same literal                                       | `roundMajor(total, baseCurrencyOf(ws))`                                                    |
| `InvoiceService.applyCosting` (COGS)      | same literal                                       | `roundMajor(costOfGoodsSold, baseCurrencyOf(ws))`                                          |
| `InvoiceService.costUncostedSale`         | `Math.round((cost - held) * 100) / 100`            | `roundMajor(cost - held, invoice currency)`; `held` is read at the same scale              |
| `ProductService.bookOpeningStock`         | `Math.round(value * 100) / 100`                    | `roundMajor(value, baseCurrencyOf(ws))`                                                    |
| `ProjectService` time-entry rates         | `Math.round(hourlyRate * 100)` / `rateMinor / 100` | `majorToMinor(rate, project currency)` / `minorToMajor(rateMinor, project currency)`       |
| `priceOf` (subscription plans)            | `Math.round(major * 100)`                          | `majorToMinor(major, price.currency)`                                                      |

- `roundMajor(value, currency)` was added to `backend/src/utils/money-units.ts` as the one way to round a
  major amount at a currency's own scale; it is `minorToMajor(majorToMinor(...))` and throws on a non-number.
- **Deliberately NOT changed:** the credit-limit comparison unit. `credit-concurrency-03-credit-units-migration.sql`
  documents that `p_amount_minor` and the figures `assert_customer_credit` returns are a shared **1/100
  comparison unit** (`minor()` in `packages/validation`), not a currency minor unit. Converting it to AFN's
  0-decimal scale broke `invoice-credit-limit.test.ts` (expected `limit: 1000`, got `100000`), so the original
  arithmetic and its comment were restored. The comparison is internally consistent and the screen divides by
  100 as documented.
- **Also deliberately NOT changed:** the read-only aggregate rounding in `analytics.service.ts`
  (`Math.round(x * 100) / 100` on dashboard/sales/inventory/financial totals). Those are display figures built
  from a `byCurrency` breakdown; changing them alters KPI values the UI tests pin and is a separate product
  decision. Recorded here as a known limitation, not a silent omission.
- **Guard:** `backend/src/__tests__/money-scale-service-paths.test.ts` (10 tests) proves `roundMajor` for 0/2/3
  decimals, cross-checks it against `majorToMinor`/`minorToMajor`, and asserts the source of all six services no
  longer contains the literal. Undoing `roundMajor` back to `Math.round(x * 100) / 100` was tried once and the
  guard went red on 3 tests; it was restored and is green again.
- **Measured:** `npx tsc --noEmit` in `backend` → 0 errors. Targeted unit run (invoice credit limit, derived
  money, currency route guards, money primitive guard, KPI currency aggregation, profit by currency) → **82/82
  passed**. New guard → **10/10 passed**. `product-stock-edit.test.ts` failed once under a 6-file parallel run
  with a 5000 ms timeout and passed alone **6/6**; that is the known parallel-load flake, not a code failure.

### Wave 3 — 12-axis coverage contract on the existing matrix (2026-11-30)

No second resolver and no second matrix were created. The canonical `docs/industry-audit/INDUSTRY-67-MASTER-MATRIX.md`
was verified against the live registry and extended with a **12-axis table for all 67 keys** in the same file.

- **Key parity (measured with a script, not by eye):** registry `INDUSTRY_KEYS` = **67**, matrix rows = **67**,
  duplicates = **0**, missing in matrix = **0**, extra in matrix = **0**.
- **Axis ownership** is recorded in the new section: terminology → `packages/i18n` + `ui-contract`; onboarding →
  onboarding containers + `operational-dna.ts`; navigation → `packages/app-shell`/`NAV_CONTRACT`; dashboard KPIs →
  `analytics.service.ts` + aggregates; catalog → `operational-dna.ts` inventory + `product_units`; POS columns →
  shared `DataTable`/invoice grid; modules → `enabledCapabilitiesForTypes()`; accounting → `services/accounting` +
  `inventory-costing`; print → shared profiles; RBAC → `authorization.domain.ts` + `vertical-ops.routes.ts`;
  offline → `OFFLINE_ENDPOINT_MATRIX`; isolation → `requireProfileCapability`/`profileAllowsCapability`.
- **Derived counts:** 63 keys declare at least one specialized capability (axis 7 `VERIFIED_CONFIGURED`); 26 keys
  have `UNRESOLVED` DNA inventory (axis 5 `PARTIAL`, because naming an archetype would be a policy decision); 9
  keys are explicitly `NONE` (axis 5 `NOT_APPLICABLE_WITH_REASON`).
- **Statuses use only the contract vocabulary** (`VERIFIED_CONFIGURED | VERIFIED_SHARED_BY_DESIGN |
NOT_APPLICABLE_WITH_REASON | PARTIAL | NOT_IMPLEMENTED | NEEDS_OWNER_DECISION`); no cell claims a per-industry
  custom screen that does not exist.
- **Honest limitation:** the table proves the axis is _configured or shared by design_ and names the test that
  owns it; it is not a Playwright screenshot of 67 industries × 12 axes. The browser journey remains
  `NOT_RUN_IN_THIS_SESSION`.

### Wave 4 — real PostgreSQL 17 evidence and flagship suites (2026-11-30)

Docker Desktop was started for this run; the disposable container `hisabche-qa-pg17` (PostgreSQL **17.12**,
`127.0.0.1:5433`) was used through the repository's own opt-in path. Every file below printed
`[real-postgres] engine=external server_version=17.12 (Debian 17.12-1.pgdg13+1)`.

| File                                                                   |  Tests | Result                                                    |
| ---------------------------------------------------------------------- | -----: | --------------------------------------------------------- |
| `journal-line-currency-scale-01.pg.test.ts`                            |     10 | **10/10 passed**                                          |
| `credit-concurrency-02.pg.test.ts`, `credit-concurrency-03.pg.test.ts` |      — | passed                                                    |
| `restaurant-tables-01.pg.test.ts`                                      |      — | passed                                                    |
| `v8-wave0-real-pg.pg.test.ts`                                          |      — | passed                                                    |
| **The five `openRealDatabase()` files together**                       | **35** | **35/35 passed** (4 files = 25 in one run + the 10 above) |

- **Why only five files run here (measured, not assumed):** the other **192 of 196** `*.pg.test.ts` files still
  boot `embedded-postgres` directly. `gold-01.pg.test.ts` was tried on this machine and failed with
  `Unknown Error: undefined` plus a 60 s `afterAll` hook timeout — the same environment limit recorded in the
  earlier Wave 7 note. Moving those files to `openRealDatabase()` is a separate refactor and was not done.
- **Flagship unit/HTTP evidence** is recorded in the final report; the suites that exercise gold, FX, variants,
  serials, repair, warranty, consignment, table service, batch recall and MRP were run together and are listed
  there with their exact counts.
- **Environment note:** the first test of `invoice-exchange-rate.test.ts` pays a ~7 s "Redis unavailable" fallback
  on import, so it times out under the default 5000 ms and passes with `--testTimeout=20000`. That is the
  environment (no Redis), not a product regression.

### Wave 5 — all 67 industries on the existing registries (2026-11-30)

No per-industry screen was invented and no second resolver was added. Wave 5 is the same canonical matrix the
contract names (`docs/industry-audit/INDUSTRY-67-MASTER-MATRIX.md`, now carrying the 12-axis table from Wave 3) plus
the cross-industry defect register (`docs/industry-audit/INDUSTRY-DEFECT-REGISTER.md`, DEF-01…DEF-07).

- **Key parity measured with a script, not by eye:** `INDUSTRY_KEYS` = **67**, matrix rows = **67**, duplicates = 0,
  missing = 0, extra = 0.
- **Per-key isolation proof:** `packages/validation/src/__tests__/industry-isolation-67.test.ts` (67/67) and
  `packages/ui/src/__tests__/industry-isolation-ui.test.tsx` (one case per industry; green in the full UI run).
- **The seven defects are cross-cutting, not per-trade:** DEF-01…DEF-03 (P0 authz/offline) and DEF-04…DEF-07
  (P1 UI leakage) each list the trades they touched. Inventing a per-trade defect for a trade with none would be
  fake data, which the rules forbid; the matrix says `VERIFIED_SHARED_BY_DESIGN` for the axes that are shared.
- **Generated docs refreshed:** changing capability ownership means `docs/industries/**` (147 files) are rebuilt by
  `scripts/industry/generate-industry-docs.mjs`; `industry-specs-complete.test.ts` proves they are byte-for-byte what
  the builder produces.

### Wave 6 — scale, offline/sync, multi-locale and responsive (2026-11-30)

**Offline / outbox / poison pill.** The directive asks for a proof that one bad payload cannot block the queue.
The state machine already separates a transient failure (`retryable_error` → `local_pending` with backoff) from a
permanent one (`rejected`, a terminal state), and `getDispatchablePending()` only returns `local_pending`. What was
missing was the test. Added `packages/local-engine/src/__tests__/sync-poison-pill.test.ts` (**4/4 passed**):

1. a batch containing one rejected payload still commits the healthy ones in the same cycle;
2. a quarantined payload is never re-dispatched, and a mutation queued _after_ it still syncs;
3. a transient error is retried (backoff honoured) and then commits — not quarantined;
4. the observability summary counts the quarantined item as `rejected`, never as pending work.

The existing sync suite (`offline-sync`, `sync-chaos`, `offline-invoice-outbox`, `offline-outbox-sync-wiring`,
`offline-matrix-consistency`, `offline-table-service`, `industry-isolation-offline`, `route-guards`,
`vertical-ops`) was re-run together: **124/124 passed**.

**Scale guardrails (code evidence, not new code).**

- Tenant-first indexes: the new `restaurant_tables`/`table_sessions` tables carry `(workspace_id, …)` composites
  and partial `WHERE deleted_at IS NULL` / `WHERE closed_at IS NULL` uniques
  (`docs/restaurant-tables-01-migration.sql`).
- Keyset pagination already exists and is guarded: `backend/src/utils/keyset-cursor.ts`,
  `backend/src/utils/pagination.ts`, `keyset-cursor.test.ts`, `sync-cursor-concurrency.test.ts`,
  `sync-cursor-concurrency.pg.test.ts`.
- Row locking for the money/stock flows is in SQL (`FOR UPDATE` in `sales-orders-02`, `invoice-return-05-core`,
  `stock-reservations-01`, `shelf-capacity-01`, `restaurant-tables-01`, …) with the matching pg tests
  (`credit-concurrency-01..03`, `roll-cutting-01`, `shelf-capacity-01`, `stock-reservations-01`,
  `package-credit-concurrency`).
- Client code-splitting is real, not planned: heavy vertical panels are `lazy(() => import(...))` in
  `packages/ui` (`AccountingPage`, `billing-hub-container`, `customers-hub-container`, `data-hub-container`, …).

**Float-in-SQL audit (`/100.0`).** Every `double precision` / `::float` in `docs/*.sql` is a type-detection regex or
HA lag/TTL seconds (`ha-replica-lag-01`, `ha-writer-fencing-01`); no money column or money expression is float. The
only `/100.0` is the deliberate exact-`numeric` division in `journal-line-currency-scale-01-migration.sql`.

**Localization & responsive.** The browser journey (`apps/web/e2e/journey-industries.spec.ts`, 67 generic journeys;
`journey-isolation-locales.spec.ts`, fa/af/en RTL/LTR + workspace switch; `responsive-overflow.spec.ts`, 375–1366
widths) is run through Playwright — see the Wave 7 evidence block for the measured result.

---

## OMEGA 500 Core Engines Completion & 67-Industry Gap Elimination (2026-12-02)

- **Status:** `OMEGA_IMPLEMENTED_NOT_FULLY_VERIFIED`
- **Artifacts:** `docs/architecture/OMEGA-50-CORE-DOMAINS.md` (`50/50` domains, `500/500` capabilities), `OMEGA-500-CAPABILITY-REGISTRY.md`, `OMEGA-67-INDUSTRY-APPLICABILITY.md` (`67 x 50 = 3,350` assessments), `OMEGA-GAP-ANALYSIS.md`, `OMEGA-IMPLEMENTATION-TRACEABILITY.md`, `OMEGA-ONLINE-OFFLINE-MATRIX.md`, `OMEGA-ACCEPTANCE-REPORT.md`, `OMEGA-OWNER-DECISIONS.md`.
- **Implementation:** Added `omega-core-engines.domain.ts` (Fraud Detection, IFRS 16 Lease Accounting, Customs Landed Cost, ASC 606 SSP, Dropshipping Routing/Margin, Minority Interest & Transfer Pricing, Utility Validation, Allergen Propagation, Scope 1/2/3 Carbon), `backend/src/routes/omega-core-engines.routes.ts` (8 `/api/ops/omega/*` routes + concurrency map), `@hisabche/api` hooks, `@hisabche/local-engine` offline parity, and `fa/af/en` i18n keys.
- **Verification:** `validation` (`143/143`), `backend` (`70/70`), `local-engine` (`69/69`), `i18n` (`29/29`), `tsc --noEmit` (`0` errors across all 4 TS packages), `eslint` (`0` errors).

## OMEGA V2 — Reconciliation & Remaining Core Gaps Implementation (2026-12-02)

- **Status:** `OMEGA_IMPLEMENTED_NOT_FULLY_VERIFIED`
- **Reconciliation Fixes:** Added `docs/omega-core-engines-01-migration.sql` + `docs/VERIFY-omega-core-engines-01.sql` (`PENDING HUMAN CONFIRMATION`), replaced `.limit(500)` in `runFraudScan` with `selectAllPages` + real `workspace_members` SoD lookup, added `persist` support + `GET /api/ops/omega/records` + `POST /api/ops/omega/minority-interest` + `POST /api/ops/omega/allergens-propagate`, and resolved lint warning in `omega-core-engines.domain.ts`.
- **New Gap Implementations (`omega-v2-core-gaps.domain.ts`, `workflow.service.ts`, `omega-core-engines.routes.ts`, `@hisabche/api`, `@hisabche/local-engine`):**
  - Batch 1: `CORE-01-005` (approval delay penalty), `CORE-01-007` (workflow rollback), `CORE-01-009` (workflow archival), `CORE-07-003` (reverse-charge VAT), `CORE-07-006` (tax jurisdiction), `CORE-02-002/008/009/010` (asset revaluation, maintenance & ROA).
  - Batch 2: `CORE-09-002/006/008/009` (project PoC, EVM, retainage, inter-project billing), `CORE-05-004/005/007` (regional pricing, inter-company loan, branch stock rebalance), `CORE-10-002/003` (wave picking, cross-docking).
  - Batch 3: `CORE-04-008/009/010` (what-if simulation, workforce demand, balanced scorecard), `CORE-45-001..005` (ESG scorecard), `CORE-47-001/002/005` (HSE TRIR/LTIFR & PPE compliance).
