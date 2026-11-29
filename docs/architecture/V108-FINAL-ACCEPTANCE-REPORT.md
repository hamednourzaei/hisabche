# HISABCHE V108 — Final Acceptance Report (`R0`–`R9`)

**Mission:** `docs/prompts/HISABCHE V103.md` (`V108`)  
**Report Date:** 2026-11-29  
**Run ID Range:** `v108-r0-2026-11-29` .. `v108-r9-2026-11-29`

---

## A. Executive Verdict

**Verdict:** `NOT_PRODUCTION_READY`

Why this verdict is mandatory under `HISABCHE V103.md §17.5`:

1. **Live Database & Runtime Gates Blocked on Windows Host:** `REAL_PG` (`193` `*.pg.test.ts` files), `BROWSER_AUTH` (`journey-industries.spec.ts`), `ELECTRON_GUI` (`app.e2e.ts`), `NATIVE_EMULATOR`, `NATIVE_DEVICE`, and `STAGING` are all `BLOCKED` on this workstation (`embedded-postgres` `initdb.exe` exits `3221225794`; `electron.exe` exits `2147483651`; `adb devices` = `0`).
2. **Open Owner Decisions & Gated UI Approval:** Policy decisions `D1`–`D15` (`docs/architecture/V108-OWNER-DECISIONS.md`) and `R8` Gate `G1` Dashboard approval (`docs/product-flow/screens/DASHBOARD-G1-SPEC.md`) remain open.
3. **Verified Open Public & Owner-Gated Defects:** While unambiguous FAQ mismatches (`V108-DEF-R1-001` / `W002`, `W003`, `W005`, `faq.acc1A`) and all `4` `window.confirm` native browser dialogs (`V108-DEF-R2-001`..`004`) were fixed after the audit with passing tests, pricing/limit discrepancies (`W008`–`W011`) and the unverified `iOS` JSON-LD claim (`W007`) remain open pending `D1`, `D2`, `D5`, `D8`.

---

## B. Initial vs Final Verified State

| Domain                                  | Initial Claim / Baseline                                                              | Final V108 Verified State                                                                                                                                                                              | Evidence Quality                |
| --------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| **Environment & PG Guard (`R0`)**       | `embedded-postgres` blocked on Windows; `disposable-pg.ts` lacked URL host validation | Host capability table established; `assertDisposablePgTarget` + `assertSafeTestSupabaseUrl` added & tested (`6/6 PASS` + live `REFUSED` preflight abort); `REAL_PG` honestly `BLOCKED`                 | `FAKE_DB` + `REAL_PG` Preflight |
| **Repo & Website Truth (`R1`)**         | Historical counts (`54` caps, `32` redirects) & unverified FAQ/pricing consistency    | Exact counts verified: `67` industries, `53` caps (`4/36/13`), `21` engines, `31` web redirects, `74` app-shell (`40/34`); public FAQ/pricing/iOS defects logged                                       | `STATIC_SOURCE` + `JEST_ONLY`   |
| **Interaction Atlas (`R2`)**            | File/component lists + V102 12 shared atlases                                         | Reconciled A/B/C/D sources across `718` UI/Web files: `2,943` handlers, `0` noop handlers, `0` raw `<select>`, `4` `window.confirm` defects logged                                                     | `STATIC_SOURCE` + `JEST_ONLY`   |
| **Entry, Auth & Workspace (`R3`)**      | Auth & zero-workspace routing                                                         | Complete screen specs (`SCREEN-ENTRY-01`, `SCREEN-AUTH-01`..`05`); guard chain verified (`88/88` backend + `31/31` UI PASS); missing self-service session-revoke/account-delete noted (`W022`, `W025`) | `FAKE_DB` + `JEST_ONLY`         |
| **Onboarding & Operational DNA (`R4`)** | 6-step wizard + 15-axis DNA                                                           | Full chain documented (`ONBOARDING-DNA-SPEC.md`); `106/106` validation (`1,277/1,277`) + `42/42` backend profile tests PASS; safe non-destructive industry change verified                             | `FAKE_DB` + `JEST_ONLY`         |
| **Financial & Inventory (`R5`)**        | Double-entry, FIFO/AVCO, currency neutrality, reversals                               | `11/11` backend files (`183/183` tests) PASS under `FAKE_DB`; `REAL_PG` RPC/concurrency tests (`193` files) `BLOCKED` on Windows                                                                       | `FAKE_DB` (`REAL_PG` `BLOCKED`) |
| **Offline, Sync & Security (`R6`)**     | SQLite local-engine, outbox, `dirty=0`, DPAPI, RBAC                                   | `sync` `42/42`, `app-bridge` `65/65`, `desktop` Jest `397/397`, `mobile` Jest `222/222`, `p0-remediation-sync` `3/3` PASS; live PG RLS & device GUI `BLOCKED`                                          | `JEST_ONLY` + `FAKE_DB`         |
| **67 Industries (`R7`)**                | 67 industries claimed                                                                 | `67/67` specs reconciled; `68/68` backend HTTP + `68/68` SQLite LocalEngine PASS; `7` industries honestly flagged with `12` planned capability refs; `REAL_PG`/`BROWSER_AUTH` = `0/67` (`BLOCKED`)     | `FAKE_DB` + `SQLite`            |
| **UI/UX Gates (`R8`)**                  | Dashboard & hubs                                                                      | `G1` Dashboard inspected, specified (`DASHBOARD-G1-SPEC.md`), `40/40` Dashboard/Token tests PASS; **held at `G1` owner gate** (`G2`/`G3` not started visually)                                         | `JEST_ONLY`                     |
| **Billing & Readiness (`R9`)**          | Plans, trial, monitoring                                                              | `49/49` billing/monitoring, `322/322` `@hisabche/api`, `97/97` `@hisabche/admin`, `29/29` `@hisabche/i18n` PASS; `W001`–`W100` accounted                                                               | `FAKE_DB` + `JEST_ONLY`         |

---

## C. Repository Changes (V108 Session)

| File                                                                                              | Reason                                         | Exact Change                                                                                                                                             | Verification                                                                         |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `backend/src/__tests__/helpers/disposable-pg.ts`                                                  | `R0 §8.3` production-target protection         | Added fail-closed `assertDisposablePgTarget` & `assertSafeTestSupabaseUrl` rejecting Supabase/cloud/non-local/unknown hosts without printing credentials | `disposable-pg-safety.test.ts` (6/6 PASS), `tsc`, `eslint`                           |
| `backend/src/__tests__/pg-preflight.setup.ts`                                                     | Enforce target guard before any `pg` test runs | Added `assertSafeTestSupabaseUrl` + conditional `assertDisposablePgTarget(HISABCHE_TEST_PG_URL)`                                                         | Live abort confirmed in 279ms on `db.prod.supabase.co`                               |
| `backend/src/__tests__/disposable-pg-safety.test.ts`                                              | Regression proof for `R0 §8.3`                 | Added 6 unit tests covering Supabase URLs, non-local IPs, malformed URLs, loopback allowance, credential redaction                                       | `vitest run` (`6/6 PASS`)                                                            |
| `docs/qa/ENVIRONMENT.md`                                                                          | `R0 §8.2/8.4`                                  | Created host environment & capability spec                                                                                                               | Verified in R0                                                                       |
| `docs/architecture/V108-OWNER-DECISIONS.md`                                                       | `V108 §4`                                      | Created `D1`–`D15` register grounded in source                                                                                                           | Verified in R1–R9                                                                    |
| `docs/architecture/V108-SOURCE-OF-TRUTH.md`                                                       | `R1`                                           | Created reconciled baseline, route, and website claims audit                                                                                             | Verified in R1                                                                       |
| `docs/product-flow/INTERACTION-ATLAS-INDEX.md`                                                    | `R2`                                           | Created 3-source + AST reconciliation & shared atlas index                                                                                               | Verified in R2                                                                       |
| `docs/product-flow/screens/{ENTRY-AUTH-WORKSPACE-SPECS,ONBOARDING-DNA-SPEC,DASHBOARD-G1-SPEC}.md` | `R3`, `R4`, `R8`                               | Created screen specifications & G1 Dashboard hold                                                                                                        | Verified in R3/R4/R8                                                                 |
| `docs/qa/{V108-67-INDUSTRY-MATRIX,WEAKNESS-REGISTER,EVIDENCE-INDEX,DEFECT-REGISTER}.md`           | `R7`, `R9`                                     | Created 67-industry matrix, 100-weakness register, evidence index, extended defect register                                                              | Verified in R7/R9                                                                    |
| `docs/qa/ledger/v108/*.json` & `PROGRESS.md`                                                      | `V108 §3`                                      | Created machine-readable `r0`–`r9` ledgers + `mission-index.json` + updated `PROGRESS.md`                                                                | Validated                                                                            |
| `.github/workflows/v102-linux-pg-and-journeys.yml`                                                | GitHub CI `REAL_PG` coverage                   | Added `push: branches: [main]` trigger + expanded monorepo dependency `paths` filters                                                                    | YAML trigger & path audit                                                            |
| `packages/i18n/messages/{fa,af,en}/common.json` & `faq-scene.tsx`                                 | `V108-DEF-R1-001` (`W002`/`W003`/`W005`)       | Fixed `faq.pay2A`, `faq.offline2A`, `faq.acc1A`, `faq.dev1A` + 3 stale fallbacks without inventing policy                                                | `@hisabche/i18n` `29/29`, `landing-claims` `48/48`, `landing-i18n-keys` `34/34` PASS |
| `packages/ui/src/components/ui/confirm-dialog.tsx` + 4 UI callers + `no-native-dialogs.test.ts`   | `V108-DEF-R2-001`..`004`                       | Replaced all 4 `window.confirm(...)` calls with shared `<ConfirmDialog>` and added regression guard                                                      | `@hisabche/ui` `5/5` files (`115/115 PASS`), `tsc`, `eslint` (0)                     |

---

## D. Route & Interaction Atlas Summary

- **Routes:** Web `30` `(dashboard)` + `37` public/auth/token + `2` Next API (`31` `next.config.js` redirects); App-Shell `74` (`40` active + `34` redirects); Admin `27`; Backend `131` route files.
- **Interactive Bindings (`R2` Scan of `718` files):** `2,943` total (`1,242` `onClick`, `58` `onSubmit`, `961` `onChange`, `25` `onKeyDown`, `106` `href`, `122` router navigations, `429` mutations).
- **Working/Restricted/Broken/Planned:** `0` empty `() => {}` dead handlers; `0` raw `<select>` tags; `4` `window.confirm` defects (`V108-DEF-R2-001..004`, now replaced with `<ConfirmDialog>` + `no-native-dialogs.test.ts` guard); `13` `planned` capabilities excluded from production UI; live `BROWSER_AUTH` crawl `BLOCKED`.

---

## E. Entry & Onboarding Summary

- Covered screens: Landing (`SCREEN-ENTRY-01`), Login (`SCREEN-AUTH-01`), Signup (`SCREEN-AUTH-02`), Recovery/MFA (`SCREEN-AUTH-03`), Accept Invite (`SCREEN-AUTH-04`), Zero-Workspace/Onboarding Gate (`SCREEN-AUTH-05`), Onboarding Wizard Steps 0–5 (`SCREEN-ONBOARDING-01`).
- Locale preservation (`fa`, `af`, `en`) verified in unit/component tests; server `onboarding.middleware.ts` enforces `428`/`503` fail-closed.
- `BROWSER_AUTH` live execution `BLOCKED` on Windows.

---

## F. 67-Industry Matrix Summary

- See [docs/qa/V108-67-INDUSTRY-MATRIX.md](../qa/V108-67-INDUSTRY-MATRIX.md).
- Registry: **67/67** · Source-mapped specs: **67/67** · Workflow-executed (`FAKE_DB` HTTP + SQLite): **67/67** · `REAL_PG`-verified: **0/67 (`BLOCKED`)** · `BROWSER_AUTH`-rendered: **0/67 (`BLOCKED`)** · Cross-platform live OS GUI: **0/67 (`BLOCKED`)**.

---

## G. Capability Reconciliation (`54` Total Across `22` Engines — Updated V108 Item 8 / V109)

- **Available (`17`):** `sales_invoice`, `weight_pricing`, `length_pricing`, `multi_unit`, plus all `13` previously planned capabilities (`room_nights`, `pharmacy_prescription`, `pharmacy_dispensing`, `insurance_claims`, `optical_prescription`, `lens_order`, `laundry_item_tracking`, `fuel_tank_reconciliation`, `print_job`, `travel_booking`, `supplier_settlement`, `clinical_record`, `health_data_access`) implemented on single core `vertical_ops` (`docs/specialized-vertical-ops-01-migration.sql`, `V43_VERTICAL_OPS` SQLite, `/api/vertical-ops`, `<VerticalOpsPanel />`).
- **Partial (`37`):** Including `batch_expiry`, `recipe_bom`, `variants`, `table_service`, `serialized_items`, `gold_purity`, `making_charges`, `currency_exchange`, `installments`, `payroll_runs`, etc.
- **Planned (`0`):** All `13` previously planned capabilities promoted onto `vertical_ops` per Owner Decision `A4` (`@hisabche/validation` `106/106`, `1,277/1,277 PASS`; `REAL_PG` test awaiting Linux CI).

---

## H. Financial Integrity Summary

- Double-entry (`debit === credit`), integer minor-unit rounding, FIFO/AVCO costing (`costing.domain.ts`), `null !== 0` unknown cost handling, reversal immutability, currency separation, and idempotency keys passed across `183/183` executed backend `unit` / `FAKE_DB` tests.
- `REAL_PG` transactional RPC & concurrent row-lock tests (`193` `*.pg.test.ts` files) remain **`BLOCKED`** on Windows host.

---

## I. Offline & Synchronization Summary

- `packages/sync` (`42/42`), `packages/app-bridge` (`65/65`), `apps/desktop` (`397/397` on `node:sqlite`), `apps/mobile` (`222/222`), and `packages/local-engine` (`68/68` 67-industry SQLite journey) passed.
- `dirty = 0` conflict guard verified on both Electron and Android SQLite upserts; OS DPAPI `safeStorage` fail-closed verified in Jest; live Electron window (`2147483651`) & live Android device (`0` `adb devices`) `BLOCKED`.

---

## J. Security Summary

- Fastify API enforces `authenticate -> requireWorkspaceContext -> requireCapability` (`tenancy-isolation` `22/22`, `authorization-explain` `57/57`, `apps/admin` `97/97` PASS).
- `backend/src/db.ts` uses `service_role` (bypasses RLS), so PostgreSQL RLS protects direct Supabase client/PostgREST access while Fastify relies on `TenancyContext`; live PostgreSQL RLS verification is **`BLOCKED`** on Windows.

---

## K. UI/UX Gates (`R8` — Updated with Owner Approval + V109 Fix)

- **Gate `G1` — Dashboard:** Approved by owner (`A3`, `docs/product-flow/screens/DASHBOARD-G1-SPEC.md`); `V108-DEF-R2-001` fixed (`<ConfirmDialog>`).
- **Gate `G2` — Entry/Auth/Onboarding & `G3` — Hubs/Settings:** `workspace.redirecting` added across `fa`/`af`/`en`; Settings modal (`dialog.tsx` & `role-onboarding-panel.tsx`) RTL/responsive overflow defect fixed and guard-tested (`V109-DEF-001`); live authenticated `BROWSER_AUTH` hub screenshots remain `BLOCKED` on Windows `REAL_PG`.

---

## L. Weakness Register Totals (`W001`–`W100` — Updated Post-V108/V109)

- Total IDs accounted for: **100 / 100** (`docs/qa/WEAKNESS-REGISTER.md`, `0` invalid statuses)
- `FIXED_WITH_EVIDENCE`: **17** (`W002`, `W003`, `W005`, `W007`, `W009`, `W010`, `W022`, `W025`, `W036`, `W039`, `W040`, `W052`, `W055`, `W085`, `W095`, `W099`, `W100`)
- `NOT_A_DEFECT_WITH_PROOF`: **25**
- `NEEDS_OWNER_DECISION`: **23**
- `BLOCKED`: **35**
- `NOT_APPLICABLE_WITH_PROOF`: **0**
- Still open (awaiting remaining owner decisions or `REAL_PG`/`NATIVE`/CI proof): **58** (`23` `NEEDS_OWNER_DECISION` + `35` `BLOCKED`)

> For Windows 11 full monorepo test results, PGlite `PostgreSQL 19.0` recovery (`BROWSER_PUBLIC` **`98/98 PASS`**, `BROWSER_AUTH` `business-day` **`2/2`** + `journey-industries` **`66/67` batch + `other` `1/1`** + Settings dialog `0` overflow), and Windows reboot / Docker / Android forensics, see [`docs/qa/V109-WINDOWS-EXECUTION-REPORT.md`](../qa/V109-WINDOWS-EXECUTION-REPORT.md) and [`docs/qa/V109-REMAINING-BLOCKERS.md`](../qa/V109-REMAINING-BLOCKERS.md).

---

## M. Test Execution Ledger

See [docs/qa/EVIDENCE-INDEX.md](../qa/EVIDENCE-INDEX.md) for exact commands, environments, pass/fail/skip/blocked counts, and artifact references.

---

## N. Outstanding Owner Decisions (`D1`–`D15`)

All 15 owner policy decisions (`D1`–`D15`) are documented in [docs/architecture/V108-OWNER-DECISIONS.md](./V108-OWNER-DECISIONS.md) along with Gate `G1` Dashboard visual approval (`R8`).

---

## O. Production-Readiness Gates (`V108 §17.5`)

| Gate                   | Required Proof                                                           | V108 Status                 | Blocker / Notes                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A — Architecture**   | Single core, package boundaries                                          | `PASS`                      | Verified in R1/R4 (`106/106` validation suites)                                                                                                                    |
| **B — Financial**      | `REAL_PG` financial invariants & concurrency                             | `BLOCKED`                   | `183/183` `FAKE_DB` PASS; `193` `*.pg.test.ts` `BLOCKED` on Windows (`3221225794`)                                                                                 |
| **C — Data Integrity** | Tenant isolation, constraints, backup/restore on `REAL_PG`               | `BLOCKED`                   | `REAL_PG` restore & constraints `BLOCKED`                                                                                                                          |
| **D — Offline / Sync** | Atomicity, idempotency, conflict safety, no overwrite                    | `PASS_WITH_HOST_LIMITATION` | `794` sync/local-engine/desktop/mobile Jest/SQLite tests PASS; live GUI/device runtime `BLOCKED`                                                                   |
| **E — Product**        | Entry -> onboarding -> operational workflows (`BROWSER_AUTH`)            | `BLOCKED`                   | `BROWSER_AUTH` requires `REAL_PG` / `PGLITE_DIR`; FAQ fixes (`V108-DEF-R1-001`) closed, pricing/iOS policy discrepancies (`W007`–`W011`) await `D1`/`D2`/`D5`/`D8` |
| **F — Industry**       | Individual `REAL_PG` + `BROWSER_AUTH` + platform proof for 67 industries | `BLOCKED`                   | `67/67` HTTP+SQLite PASS; `0/67` `REAL_PG` & `BROWSER_AUTH`                                                                                                        |
| **G — UX**             | Approved screens (`G1`–`G3`), WCAG AA, RTL/LTR, responsive               | `BLOCKED`                   | Held at `G1` Dashboard owner approval; all `4` `window.confirm` defects replaced with `<ConfirmDialog>`; `BROWSER_AUTH` screenshots `BLOCKED`                      |
| **H — Security**       | Auth, RBAC, `REAL_PG` RLS, cross-tenant                                  | `BLOCKED`                   | App-layer `FAKE_DB` PASS (`88/88`); `REAL_PG` RLS `BLOCKED`; self-service session revoke/delete `NEEDS_OWNER_DECISION`                                             |
| **I — Platform**       | Live Web, Windows Electron GUI, Android runtime                          | `BLOCKED`                   | `BROWSER_PUBLIC` `AVAILABLE`; `ELECTRON_GUI` (`2147483651`), `NATIVE_EMULATOR`, `NATIVE_DEVICE` `BLOCKED`                                                          |
| **J — Operations**     | Monitoring, recovery, support & human approvals (`D1`–`D15`)             | `NEEDS_OWNER_DECISION`      | Monitoring registry `PASS`; `D1`–`D15` & staging verification open                                                                                                 |
