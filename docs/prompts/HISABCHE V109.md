# HISABCHE V109 — WINDOWS QA ENVIRONMENT RECOVERY & FULL EXECUTION

You are operating inside the existing Hisabche repository on Windows 11.

## Mission

Eliminate every technically resolvable environment-related BLOCKED status from V108 by provisioning and executing the required test infrastructure directly on Windows.

Do not merely document missing dependencies. Diagnose, install, configure, execute, and verify wherever safe and technically possible.

## 1. Non-negotiable safety constraints

- Never connect test suites to Production databases.
- Never run migrations against Production or real customer data.
- Never inspect, print, copy, or expose `.env` secrets.
- Never weaken Windows security, antivirus, Defender, firewall, or execution policies.
- Never disable test safety guards.
- Never claim a test passed if it was skipped, mocked, or not executed.
- Never use Production credentials for test automation.
- Do not commit, push, deploy, or modify production infrastructure.
- Preserve existing architecture and test suites. Do not create parallel test frameworks.

## 2. Windows environment inventory

Inspect:

- Windows build and architecture.
- Node.js, pnpm and package manager versions.
- Python availability if required by existing tooling.
- PostgreSQL binaries and services.
- Docker Desktop and Docker Engine.
- WSL2 distributions and kernel status.
- Playwright browser installations.
- Electron runtime and packaged binaries.
- Android SDK, Java, ADB and available AVDs.
- Existing CI workflows and test commands.

Create:

`docs/qa/V109-WINDOWS-ENVIRONMENT-INVENTORY.md`

Include exact versions, executable paths, availability and diagnostic evidence.

## 3. PostgreSQL REAL_PG recovery

Investigate why the existing embedded PostgreSQL binary fails with `0xC0000142`.

Try solutions in this order:

1. Existing compatible local PostgreSQL installation.
2. Docker Desktop with an isolated PostgreSQL container.
3. WSL2 Ubuntu with PostgreSQL.
4. Existing embedded PostgreSQL Windows support, if safely recoverable.

Do not change the 193 existing PostgreSQL test files merely to bypass the environment failure.

Requirements:

- Bind database services to localhost only.
- Use disposable databases and isolated test credentials.
- Verify database identity before migrations and test execution.
- Preserve existing fail-closed production protection.
- Execute the complete 193-file `*.pg.test.ts` suite.
- Record actual passed, failed, skipped and blocked counts.
- Capture migration, constraint, transaction, concurrency and RLS test evidence.

If a test fails, investigate the actual failure instead of relabeling it as an environment issue.

## 4. Authenticated browser journeys

Provision the existing Playwright browser dependencies.

Inspect and execute:

- `journey-industries.spec.ts`
- `business-day.spec.ts`
- `admin-customers-hub.spec.ts`

Use isolated test users, workspaces, sessions and database state.

Start the actual required API and web servers using existing scripts.

Do not skip authentication requirements or replace real HTTP journeys with component mocks.

If a test requires an owner/admin account, provision a disposable test account through the existing supported setup path.

## 5. Electron GUI recovery

Investigate the exact Electron failure:

`0x80000003`

Collect:

- Electron executable version and architecture.
- Crash logs and stderr.
- Playwright launch arguments.
- GPU and rendering diagnostics.
- Native dependency availability.
- Windows-specific runtime requirements.

Try safe, reversible compatibility fixes.

Run the existing Electron GUI E2E suite after recovery.

Do not permanently disable GPU, sandboxing, security checks or other protections merely to obtain a passing test.

## 6. Android emulator recovery

Inspect existing Android SDK and emulator installations.

If missing, install the compatible Android SDK components and system image required by the existing Expo/RN project.

Important:

- Do NOT upgrade Expo SDK 51.
- Do NOT upgrade React Native 0.74.
- Do NOT enable the New Architecture.
- Do NOT change the mobile architecture to make the emulator work.

Create and boot a compatible AVD.

Verify:

- `adb devices`
- Metro connectivity.
- Application installation.
- App startup.
- Authentication journey.
- Invoice journey.
- SQLite persistence.
- Native bridge functionality.

Run the existing mobile E2E tests.

A simulator result must be labeled `NATIVE_EMULATOR`, never `NATIVE_DEVICE`.

## 7. Staging readiness

Determine which existing staging services are missing.

Prepare a safe staging-readiness specification.

Do not deploy or modify production.

Use staging only when a genuinely isolated environment, test database and test credentials are available.

Never substitute a local test for staging evidence.

## 8. Automated execution and recovery

Execute the existing test commands in dependency order.

For each failure:

1. Capture the complete error.
2. Identify whether it is environment, dependency, configuration, application or test-code related.
3. Apply the smallest safe fix.
4. Re-run the affected test.
5. Re-run relevant regression suites.
6. Record evidence.

Do not stop after the first environment failure. Continue independent test categories.

## 9. Required evidence artifacts

Update:

- `docs/qa/ENVIRONMENT.md`
- `docs/qa/EVIDENCE-INDEX.md`
- `docs/qa/DEFECT-REGISTER.md`
- `docs/qa/WEAKNESS-REGISTER.md`
- `docs/architecture/V108-FINAL-ACCEPTANCE-REPORT.md`
- `PROGRESS.md`

Create:

- `docs/qa/V109-WINDOWS-ENVIRONMENT-INVENTORY.md`
- `docs/qa/V109-WINDOWS-EXECUTION-REPORT.md`
- `docs/qa/V109-REMAINING-BLOCKERS.md`

Record exact commands, exit codes, versions, test counts and evidence locations.

## 10. Final verification

Report separately:

- REAL_PG
- BROWSER_PUBLIC
- BROWSER_AUTH
- ELECTRON_GUI
- NATIVE_EMULATOR
- NATIVE_DEVICE
- STAGING

Allowed statuses:

`PASS`, `FAIL`, `BLOCKED`, `NOT_RUN`, `NOT_APPLICABLE`.

A category is PASS only when its required tests actually execute successfully.

Do not change `NOT_PRODUCTION_READY` to `PRODUCTION_READY` merely because local tests pass.

Production readiness still requires the previously defined independent staging and release evidence.

## Final objective

Recover every Windows-compatible test environment, execute all safely executable tests, fix genuine defects discovered during execution, and reduce BLOCKED statuses to the smallest technically justified remainder.

Do the work, not just the report.

Finish with an evidence-based V109 report and exact remaining owner actions.
