# HISABCHE V108 — R0 Test Environment & Disposable PostgreSQL Specification

**Run ID:** `v108-r0-2026-11-29`  
**Audit Date:** 2026-11-29  
**Host OS:** Microsoft Windows 11 Home (`10.0.26200`, 64-bit)

---

## 1. Detected Host Environment

| Component                           | Detected State                                                                                                                                   | Evidence / Notes                                                                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OS & Architecture**               | Microsoft Windows 11 Home `10.0.26200` (64-bit)                                                                                                  | `Win32_OperatingSystem`                                                                                                                                                                                    |
| **Node.js / pnpm**                  | `node v22.22.0`, `pnpm 11.9.0`                                                                                                                   | `node -v`, `pnpm -v`                                                                                                                                                                                       |
| **Python**                          | `C:\Windows\system32\python` (PATH shim only; **not executed**)                                                                                  | Per `AGENTS.md §0.6`, executables under `AppData\Local\Python\` are never executed                                                                                                                         |
| **Docker**                          | Not installed                                                                                                                                    | `docker` command absent; `C:\Program Files\Docker` absent                                                                                                                                                  |
| **WSL2**                            | Not installed                                                                                                                                    | `wsl --status` -> `The Windows Subsystem for Linux is not installed.`                                                                                                                                      |
| **Local PostgreSQL**                | Not installed / not running                                                                                                                      | `psql`, `postgres`, `initdb`, `pg_ctl` absent; `C:\Program Files\PostgreSQL` absent; TCP `127.0.0.1:5432` & `54322` closed                                                                                 |
| **Embedded PostgreSQL**             | `embedded-postgres@17.10.0-beta.17` (`@embedded-postgres/windows-x64`) binary present, fails at runtime                                          | `initdb.exe` exists; `windowsStartProbe` (`SeCreateGlobalPrivilege`) returns `ok`, but `initdb.exe --version` and `vitest run --project pg` exit with `3221225794` (`0xC0000142` `STATUS_DLL_INIT_FAILED`) |
| **PGlite (`@electric-sql/pglite`)** | Not configured / absent                                                                                                                          | `PGLITE_DIR` unset; `@electric-sql/pglite` absent from `.p/`, `node_modules/`, `backend/node_modules/`                                                                                                     |
| **Playwright + Chromium**           | Available (`1.62.1`, Chromium `151.0.7922.34`)                                                                                                   | `apps/web` `playwright --version` = `1.62.1`; `chromium.launch({ headless: true })` succeeded                                                                                                              |
| **Electron GUI**                    | Binary + `out/main/index.js` present, headless launch blocked                                                                                    | `apps/desktop`: `pnpm run e2e` (`app.e2e.ts`, 6 tests) failed at `electron.launch` (`exitCode=2147483651` / `0x80000003`)                                                                                  |
| **Android SDK / Emulator**          | `ANDROID_HOME=C:\Users\hamed\AppData\Local\Android\Sdk`, `JAVA_HOME=jdk-17.0.20.101-hotspot`, `adb.exe` runs, AVD `my` exists, 0 running devices | `adb devices` returned 0 connected devices or running emulators                                                                                                                                            |
| **CI Workflows**                    | Available in repo                                                                                                                                | `.github/workflows/ci.yml`, `desktop-build.yml`, `mobile-check.yml`, `v102-linux-pg-and-journeys.yml`                                                                                                      |

---

## 2. Environment Capability Table

| Capability        | Status      | Exact Evidence                                                                                                                                                                                                                                                                              |
| ----------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REAL_PG`         | `BLOCKED`   | `embedded-postgres` `initdb.exe` exits `3221225794` (`0xC0000142`) on Windows host; `vitest run --project pg src/__tests__/v100-hardening-migrations.pg.test.ts` failed (`5 skipped`). No Docker, no WSL2, no local PG (`5432`/`54322` closed), no `HISABCHE_TEST_PG_URL`, no `PGLITE_DIR`. |
| `BROWSER_PUBLIC`  | `AVAILABLE` | Playwright `1.62.1` + Chromium `151.0.7922.34` launched cleanly in headless mode; `apps/web` `playwright.config.ts` targets `http://localhost:3039` (or `E2E_BASE_URL`).                                                                                                                    |
| `BROWSER_AUTH`    | `BLOCKED`   | Real-PG-backed authenticated journeys (`apps/web/playwright.journey.config.ts` -> `backend/src/__tests__/helpers/journey-server.ts`) require `embedded-postgres` or `PGLITE_DIR`, both unavailable on this Windows host.                                                                    |
| `ELECTRON_GUI`    | `BLOCKED`   | `pnpm --filter @hisabche/desktop run e2e` launched `electron.exe` against `apps/desktop/out/main/index.js` and exited `2147483651` (`0x80000003`, `Process failed to launch!`).                                                                                                             |
| `NATIVE_EMULATOR` | `BLOCKED`   | AVD `my` exists under `ANDROID_HOME`, `adb.exe` runs, but 0 emulators are booted (`adb devices` empty) and no Android APK/runtime build is active in R0.                                                                                                                                    |
| `NATIVE_DEVICE`   | `BLOCKED`   | `adb devices` lists 0 attached physical devices.                                                                                                                                                                                                                                            |
| `STAGING`         | `BLOCKED`   | No staging URL, staging database target, or staging test credentials provided; `.env*` files are never read per security policy.                                                                                                                                                            |

---

## 3. Required Environment Variable Names (No Secret Values)

| Variable                      | Purpose                                                                                      | Safe Localhost Example                                         |
| ----------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `HISABCHE_TEST_PG_URL`        | Connection string to a **disposable local** PostgreSQL admin DB (used by `disposable-pg.ts`) | `postgresql://postgres:throwaway-test@127.0.0.1:5432/postgres` |
| `HISABCHE_TEST_PG_DISPOSABLE` | Explicit opt-in declaration that the target server is throwaway                              | `yes`                                                          |
| `PGLITE_DIR`                  | Directory containing `@electric-sql/pglite` for `real-postgres.ts` / `journey-server.ts`     | `<local-pglite-dir>`                                           |
| `JOURNEY_API_PORT`            | Localhost port for `journey-server.ts`                                                       | `4100`                                                         |
| `E2E_BASE_URL`                | Localhost URL for `apps/web/playwright.config.ts`                                            | `http://127.0.0.1:3039`                                        |

Never commit `.env*` test credentials or pass production/staging Supabase connection strings into any test variable.

---

## 4. Setup, Database Creation, and Teardown Commands

### Option A — Linux CI (Already Configured)

```bash
pnpm install --frozen-lockfile
pnpm --filter @hisabche/backend exec vitest run --project pg
pnpm --filter @hisabche/web exec playwright test --config=playwright.journey.config.ts
```

Workflow definition: `.github/workflows/v102-linux-pg-and-journeys.yml` (`ubuntu-latest`).

### Option B — Local Throwaway PostgreSQL (Docker / WSL2 / Local Service)

Once Docker Desktop, WSL2, or a local PostgreSQL service is installed on `127.0.0.1:5432`:

```powershell
# Example throwaway local container (run only if Docker is installed)
docker run --name hisabche-test-pg -e POSTGRES_PASSWORD=throwaway-test -p 127.0.0.1:5432:5432 -d postgres:17

# Opt-in environment for disposable-pg tests (current shell only)
$env:HISABCHE_TEST_PG_URL = "postgresql://postgres:throwaway-test@127.0.0.1:5432/postgres"
$env:HISABCHE_TEST_PG_DISPOSABLE = "yes"
pnpm --filter @hisabche/backend exec vitest run --project pg src/__tests__/m5-real-postgres.pg.test.ts

# Teardown
Remove-Item Env:HISABCHE_TEST_PG_URL, Env:HISABCHE_TEST_PG_DISPOSABLE -ErrorAction SilentlyContinue
docker rm -f hisabche-test-pg
```

### Automatic Per-Run Database Isolation & Teardown (`disposable-pg.ts`)

- Each run of `createDisposableDatabase()` creates a fresh database named `qa_m5_<12-hex-chars>`.
- Before creating the database, it verifies that `public.workspaces` either does not exist or has `0` rows.
- In `afterAll`, `database.drop()` closes all pooled connections and executes:
  ```sql
  DROP DATABASE IF EXISTS qa_m5_<random> WITH (FORCE);
  ```

---

## 5. Production-Target Protection & Test Preflight Behavior

1. **Test Setup Isolation (`backend/src/__tests__/setup.ts`):**
   - Sets `SUPABASE_URL` to `https://test.supabase.example.com` (IANA-reserved documentation host) and uses unsigned test placeholder JWTs (`role: service_role`).
   - `journey-server.ts` sets `DOTENV_CONFIG_PATH` to an empty temp `.env` file and `SUPABASE_URL=http://127.0.0.1:9` so `backend/.env` is never loaded.

2. **PG Preflight (`backend/src/__tests__/pg-preflight.setup.ts` + `helpers/pg-binaries.ts`):**
   - Runs before every file in the Vitest `pg` project (`193` `*.pg.test.ts` files).
   - Verifies `assertSafeTestSupabaseUrl(process.env.SUPABASE_URL)` — aborts if `SUPABASE_URL` points to any non-local, non-placeholder host.
   - If `HISABCHE_TEST_PG_URL` is set, calls `assertDisposablePgTarget(process.env.HISABCHE_TEST_PG_URL)` — aborts before any test executes if the host is unsafe.
   - Verifies `initdb.exe`, `postgres.exe`, `pg_ctl.exe` presence and runs `windowsStartProbe()` (`SeCreateGlobalPrivilege` check).

3. **Fail-Closed Disposable Target Guard (`backend/src/__tests__/helpers/disposable-pg.ts`):**
   - `assertDisposablePgTarget(rawUrl)` inspects the parsed URL before any socket is opened:
     - Rejects unparseable URLs or non-`postgres:`/`postgresql:` protocols.
     - Explicitly rejects production-looking cloud suffixes (`.supabase.co`, `.supabase.com`, `.supabase.in`, `.supabase.net`, `.neon.tech`, `.rds.amazonaws.com`, `.render.com`, `.elephantsql.com`, `.cockroachlabs.cloud`).
     - Enforces a strict loopback allowlist (`localhost`, `127.0.0.1`, `::1`): any unknown or remote host fails closed with `REFUSED:`.
     - Never includes credentials or the raw connection string in thrown errors or logs.
   - Verified by `backend/src/__tests__/disposable-pg-safety.test.ts` (`6/6 PASS`) and live `pg-preflight.setup.ts` abort test against a synthetic `db.prod.supabase.co` URL.

---

## 6. R0 PG Suite Inventory & Status

- Discovered `*.pg.test.ts` files in `backend/src/`: **193**
- Breakdown by database helper:
  - `embedded-postgres` direct: `165`
  - `pg-test-harness.ts` (`embedded-postgres`): `24`
  - `real-postgres.ts` (`embedded-postgres` or `PGLITE_DIR`): `5` (note: overlaps count if a file imports both or one)
  - `disposable-pg.ts`: `1` (`m5-real-postgres.pg.test.ts`)
- **R0 Execution Result on Windows Host:** `BLOCKED` (`initdb.exe` exit `3221225794` / `0xC0000142`; `0` PG tests passed, `0` false greens).

---

## 7. V109 Windows Recovery & Forensic Addendum (2026-11-29)

- **Binary Integrity Finding (`PE Magic 0x10b`):** Read-only PE header inspection established that `embedded-postgres` binaries (`initdb.exe`, `postgres.exe`, `pg_ctl.exe`) and `Android\Sdk\platform-tools\adb.exe` on this workstation share an anomalous `0x10b` / `entry 0x80e4` (`CODE,DATA,BSS,.idata,.tls`) signature (preventing safe local PG/ADB execution under `AGENTS.md §0 #6`).
- **Clean Playwright Chrome (`BROWSER_PUBLIC`):** `C:\Program Files\Google\Chrome\Application\chrome.exe` (`Valid` signature, `0x20b`) and Playwright `1.62.1` executed `98` E2E specs against `http://127.0.0.1:3039`: **`91/98` PASS**, with the remaining `7` (`sitemap.xml` + `/fa/market` × 6 viewports) strictly throwing fail-closed `MarketUnavailableError` because local Fastify `:4100` (`REAL_PG`) is absent.
- **Cross-Platform Headless Coverage:** Desktop Jest (`48/48` suites, `397/397`), Mobile Jest (`21/21` suites, `222/222`), Backend `unit` (`519/519` files, `6,220/6,220`), `local-engine` (`111/111`, `764/764`), `validation` (`106/106`, `1,277/1,277`), and `ui` (`247/248`, `2,957/2,959` + `2` gated skips) all verified cleanly. See [V109-WINDOWS-EXECUTION-REPORT.md](./V109-WINDOWS-EXECUTION-REPORT.md) and [V109-REMAINING-BLOCKERS.md](./V109-REMAINING-BLOCKERS.md).
