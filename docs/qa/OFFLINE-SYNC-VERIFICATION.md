# HISABCHE V101 — OFFLINE SYNC & DESKTOP VERIFICATION

<!-- V102-UPDATE:START -->

> **V102.1 Final Verification Update (2026-11-28):** All 67 industries executed independently via Backend HTTP (`v102-67-industry-http-composition.test.ts` 68/68) and Offline SQLite LocalEngine (`v102-67-industry-journey.test.ts` 68/68), plus **60/60** cluster equivalence proof (`docs/qa/PROFILE-CLUSTERS.md`). Fixed `V101-002..004` & `V102-001..004`. Stage L suites passed cleanly post-edits including Production Web Playwright **76/76** (`next build NEXT_STANDALONE=0` + `next start`); Windows live PostgreSQL (`193` `*.pg.test.ts`), Electron GUI, and Android `adb` remain `BLOCKED_EXTERNAL` — see [`V102-EXECUTION-SUMMARY.md`](./V102-EXECUTION-SUMMARY.md) and [`FINAL-ACCEPTANCE-REPORT.md`](./FINAL-ACCEPTANCE-REPORT.md).

<!-- V102-UPDATE:END -->

**Verification Date:** 2026-11-28  
**Packages Verified:** `@hisabche/sync`, `@hisabche/local-engine`, `@hisabche/app-shell`, `@hisabche/desktop` (`Electron 31.7.7` + `better-sqlite3` / `node:sqlite`)  
**Overall Classification:** `PASS (Typecheck, Lint, Sync/Local-Engine/Desktop/App-Shell Suites)` / `BLOCKED_RUNTIME_HOST (Live Electron Window Launch Exited 2147483651 Under Restricted Host & No Sandbox Bypass Allowed)`

---

## 1. Package Compilation, Lint & Automated Verification Results

| Package                  | Command(s)                                                                                           | Result                                       | Exact Scope & Notes                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@hisabche/sync`         | `tsc --noEmit`; `vitest run`                                                                         | `PASS` (exit `0`)                            | **3 test files passed (3), 42 tests passed (42)**: `durable-outbox.test.ts` (2), `stream-client.test.ts` (8), `wire-codec.test.ts` (32, HSB 500-row benchmark: `69%` raw byte savings, `12%` gzip/brotli savings).                                                                                                                                                                                                           |
| `@hisabche/local-engine` | `tsc --noEmit`; `vitest run` (`task-12798`) + isolated `--no-file-parallelism` re-run (`task-12810`) | `PASS_SEQUENTIAL` / `FLAKY_TIMEOUT_PARALLEL` | `type-check` exit `0`. Parallel default `vitest run`: **106 passed \| 3 failed** (`690/694` tests; 4 `5000ms` timeouts during heavy concurrent disk SQLite opens). Re-running those exact 3 files (`offline-batch-identity.test.ts`, `offline-vertical-e2e.test.ts`, `order-deposit-restart.test.ts`) with `--no-file-parallelism`: **3 passed (3), 20 passed (20), exit `0`** (Stage 9 full sequential check queued).       |
| `@hisabche/app-shell`    | `tsc --noEmit`; `eslint .`; executed via `@hisabche/desktop` Jest                                    | `PASS` (exit `0`)                            | `type-check` & `lint` exit `0`; `app-shell` defines no local `vitest` CLI (`ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL` if invoked standalone) — all `app-shell` Jest suites (`route-parity`, `auth-gate`, `bundle-budgets`, `outbox-*`, `sync-*`, `persisted-query-cache`, etc.) execute inside `@hisabche/desktop` Jest.                                                                                                           |
| `@hisabche/desktop`      | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json`; `eslint .`; `jest`            | `PASS` (exit `0`)                            | `type-check` & `eslint .` exit `0`. Jest: **48 test suites passed (48/48), 396 tests passed (396/396), time `20.161 s`**, covering real SQLite migrations (`migrations.test.ts`), `safeStorage` encryption fail-closed policy (`encryption-init.test.ts`), crash recovery matrix (`offline-sync-crash-matrix.test.ts`), Gate-5 local IPC transport (`gate-5-transport.test.ts`), and `app-shell` shared offline sync suites. |

---

## 2. Offline Sync Architecture & Failure-Mode Guarantees Verified

1. **Durable Outbox, Single Pusher & 6-State FSM (`packages/sync` + `packages/app-shell` + `packages/local-engine`):**
   - Verified via `durable-outbox.test.ts`, `outbox-single-pusher.test.ts`, `outbox-stages.test.ts`, `outbox-owner.test.ts`, `sync-scenarios.test.ts`, `sync-outcome.test.ts`, and `order-deposit-restart.test.ts` (2/2 PASS under `--no-file-parallelism`).
   - Pending offline invoices/refunds retain idempotency intent keys across full restart (`tempDatabasePath()` reopen) and keep rejected conflict states visible until explicit resolution.
2. **Offline Batch/Serial Inventory & Low-Resource Latency (`packages/local-engine`):**
   - `offline-batch-identity.test.ts` (16/16) & `offline-vertical-e2e.test.ts` (2/2): batch allocations survive SQLite close/reopen restart cleanly.
   - `device-invoice-latency.test.ts`: two-line offline device sale benchmark measured **median `2.92 ms`, p95 `6.65 ms`** across 20 runs on Node `node:sqlite`.
3. **Electron Main/Renderer Security Boundary & Local Persistence (`apps/desktop`):**
   - Verified in `apps/desktop/electron/main/window.ts:65-73`: `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `webviewTag: false`, external URLs deflected via `shell.openExternal`, navigation restricted in `will-navigate`.
   - Verified in `apps/desktop/electron/main/ipc/register.ts:47-140`: all IPC handlers validate inputs via Zod schemas (`handle()` wrapper); sensitive DB/print/export/window/update handlers enforce `authenticateAndAuthorize(capability)` via `sessionCan()`.
   - Verified in `apps/desktop/electron/main/db/database.ts:18-48` & `index.ts:42`: `userData` pinned to `%APPDATA%/@hisabche/desktop`; missing `safeStorage` keyring fails closed with `PartitionSecurityError` (`ERR_PARTITION_SECURITY`, tested in `encryption-init.test.ts`).

---

## 3. Live Electron 31 E2E Probe & Config Findings

1. **Playwright Config Mismatch (`apps/desktop/playwright.config.ts`):**
   - `pnpm --filter @hisabche/desktop run e2e` exited `1` (`Error: No tests found`) because `apps/desktop/playwright.config.ts` declares `testDir: './e2e'` without `testMatch: /.*\.e2e\.ts/` matching `apps/desktop/e2e/app.e2e.ts` (and `@hisabche/desktop` lacks `@playwright/test` in its own package manifest). Logged as `V101-004` in `DEFECT-REGISTER.md`.
2. **Playwright `_electron.launch` & CDP Live Launch Probe (`Electron 31.7.7`):**
   - Direct `_electron.launch({ executablePath: electron.exe, args: ['out/main/index.js'] })` failed with `Error: Process failed to launch!` (`exit 1`).
   - Direct spawn of `electron.exe out/main/index.js --remote-debugging-port=9231` (preserving `sandbox: true` per V101 §8 "Do not bypass security settings") terminated cleanly with Windows code `2147483651` (`0x80000003`) before CDP bound (`CDP_UNREACHABLE`).
   - **Classification:** Live interactive desktop GUI runtime (`app.e2e.ts`) is classified **`BLOCKED(Windows host sandbox/desktop-session restriction exits 2147483651 on Electron 31.7.7 without bypassing security settings)`**, while desktop Electron main/preload/SQLite/IPC verification passes via the real `node:sqlite` + Vitest/Jest suites above (`48/48` suites, `396/396` tests).
