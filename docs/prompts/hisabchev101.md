# HISABCHE — V101

# PRODUCT INTERACTION ATLAS + 67-INDUSTRY VERIFICATION & EVIDENCE-BASED REPAIR

## 0. MISSION

Work inside the existing Hisabche monorepo. Produce, from real source code and real execution,
a click-level map of the product for every real industry (expected 67), from the first
signup button to the first dashboard and every tab, route, subtab, dialog, drawer and button
after that: what is shown, to whom, what happens on click, which API/DB/ledger/outbox effect
follows, and whether it actually works on Web, Android (WebView) and Windows (Electron).
Then verify it by execution and repair defects.

Source code is the only truth. Old reports (e.g. "53 capabilities, 4 Available",
"0/67 journeys") are hypotheses to re-check, never facts.

## 1. HARD RULES

- FEATURE FREEZE: do not build new features. Missing capability = record NOT_IMPLEMENTED
  or PLANNED. Only repair defects of existing behavior. Ambiguous product/financial
  decision = NEEDS_OWNER_DECISION, continue independent work.
- No parallel architecture, no second sync/financial engine, no duplicate business logic.
- No production DB/env/data. No .env shortcuts. No deploy, commit or push. Preserve
  uncommitted user changes (check git status first).
- No any / @ts-ignore / eslint-disable. No hardcoded strings or colors (tokens + i18n:
  fa-IR, fa-AF, en). RTL and logical CSS preserved.
- Do not upgrade Expo SDK 51 / RN 0.74; no New Architecture.
- No fake success, no mocks standing in for required integration tests, no weakened
  assertions, no skipped test counted as PASS.
- Evidence first: before claiming a function, route, flag or table exists, open it and
  cite file:line. Never invent names. If information is missing, search the repo, then
  the web, then record UNKNOWN. Do not implement on a guess.
- Status vocabulary: PASS / FAIL / BLOCKED(reason) / NOT_IMPLEMENTED / NOT_APPLICABLE /
  NOT_RUN. Only executed checks can be PASS.

## 2. EXECUTION MODEL (resumable, sharded)

Keep a machine-readable ledger under docs/qa/ledger/ (one JSON per industry + one for
shared core) and PROGRESS.md. At the start of every session re-read ledger and PROGRESS.md
and continue from the first unfinished item. Process ONE industry (or one profile cluster)
at a time, write its files, update the ledger, then move on. Never hold more than one
industry in working context.

Verification policy: NO full test-suite runs between slices. Run only targeted tests for
code you changed. Run the complete affected suites ONCE at the very end (Stage 9).

## 3. STAGE 1 — BASELINE & DISCOVERY (read-only)

1. git status, workspace/package manifests, CI, test configs, existing *.test.ts,
   *.pg.test.ts, existing E2E.
2. Find the authoritative industry registry. List every industry ID/name/category/profile.
   If count != 67, report the discrepancy; never pad or invent.
3. Extract capability registry, permission registry, route/navigation registries (app-shell
   AND workspace routes — reconcile their counts), guards, dynamic/hidden routes.
4. Group industries into profile clusters by hash of (enabled capabilities, nav items,
   onboarding questions, dashboard/invoice/product defaults, terminology).
   Outputs: docs/qa/INDUSTRY-INVENTORY.md, ROUTE-NAVIGATION-INVENTORY.md,
   CAPABILITY-MATRIX.md (Available / Partial / Planned / Missing / Broken / Unverified).

## 4. STAGE 2 — INTERACTION ATLAS (read-only, source-based)

Write docs/product-flow/ as:

- shared/ : every shared page documented ONCE
- industries/<industry-id>.md : only the DELTA versus shared (extra/hidden items, different
  fields, terminology, defaults, required steps)

Journey order to document, with every control:
A. Landing/entry -> signup (each field, validation rule, button, error, loading, success
redirect), email verification/login, session creation, logout, expired session,
password recovery.
B. Zero-workspace routing: a signed-in user with no workspace or incomplete onboarding
must never reach an operational dashboard. Trace server and client independently.
C. Onboarding (all steps as implemented): per control — options, validation, what each
answer changes in Operational DNA -> capability resolution -> navigation -> dashboard ->
terminology -> invoice/product defaults -> required first-run setup. Back/next/skip/
resume/refresh behavior, persistence failures, trial activation.
D. First dashboard: every KPI/chart/button, data source (real query vs hardcoded),
permission and capability gating.
E. Every main tab -> subtab -> child/dynamic route -> dialog/drawer -> menu/contextual action.

For EVERY interactive element write one row:
ID | route | platform surfaces | i18n label key | type | visible-when (industry/capability/
role/state) | enabled-when | handler file:line | action chain (local DB/outbox vs remote API)
| API endpoint + schema | DB tables / journal / stock effects | UI result (navigation, toast,
dialog, state, refetch) | error & empty/loading states | offline behavior | test id/locator |
existing tests | verification status.

## 5. STAGE 3 — RUNTIME VERIFICATION (Web first)

Use the existing test infrastructure (Playwright for web if compatible). Role/testid
locators, isolated context and isolated workspace per test, fixtures for auth/workspace/
industry setup, no shared mutable data between industries, parallel only when isolated.
Data-driven: discover industries/routes from the real registries at runtime.

For each atlas row actually execute the interaction and record: URL change, DOM/a11y
snapshot diff, console errors, failed/slow network calls, screenshot, resulting API/DB
state. Classify: WORKING / DISABLED_BY_VALIDATION / ROLE_RESTRICTED / ENV_RESTRICTED /
DEAD_HANDLER / BROKEN / PLANNED. Do not confuse correctly disabled with broken.
Viewports: 360x800, 390x844, 768x1024, 1366x768, 1920x1080. Locales: fa-IR, fa-AF, en
(missing keys, fallback, RTL/LTR, numerals, dates, currency). Destructive actions only
in disposable isolated workspaces.

## 6. STAGE 4 — CORE & INDUSTRY COMPOSITION

Level A shared core (once): auth, workspace isolation, customers, products, invoice
lifecycle, payments (full/partial/multiple), returns, purchases, inventory movements,
till/cash, accounting, payroll where present, permissions, sync, backup.
Level B industry-specific, only what source actually implements.
Level C per industry/cluster: real config -> isolated workspace -> real onboarding ->
navigation vs enabled/disabled capabilities -> applicable workflow -> financial consequences
-> persistence after refresh -> permissions -> platform. Do not force inventory workflows
on service-only industries or vice versa.

## 7. STAGE 5 — DATABASE, FINANCE, SECURITY, SYNC (real PostgreSQL, isolated)

- Follow existing *.pg.test.ts conventions; disposable test DB only. Abort any mutating
  test if a production connection is detected.
- Invariants: debits = credits; assets = liabilities + equity; no invoice without its
  journal/stock/receivable effects (atomic); retries never double-post; history never
  silently overwritten; rounding/currency; keep the existing costing method.
- Tenant isolation as two independent gates: (1) application guards, (2) RLS. Check that
  the API's DB role/connection does not bypass RLS where it is assumed to apply; test
  cross-tenant IDs for records, files, reports, sync, jobs; role escalation; permission
  change during live session. Optionally run pgTAP/RLS helpers as an extra static report
  (RLS-off tables), not as a replacement.
- Offline/sync via existing packages only: offline create invoice/payment, app restart,
  reconnect, idempotent push/pull, cursor/version, conflicts, outbox ack, two devices,
  temporary vs final invoice numbering. No new sync engine, no polling replacement.
- Billing/trial/expiry: only real implemented flows; no fake payment success.

## 8. STAGE 6-7 — ANDROID & WINDOWS

- Android: mobile is WebView-based. Verify the real bridge, SQLite init, offline
  persistence, restart, background/foreground, keyboard overlap, RTL, low-resource
  behavior (Redmi 9 class). Use an existing/compatible emulator or CDP/adb attached to the
  WebView; label emulator vs physical device evidence.
- Windows: verify Electron version first. If Playwright _electron.launch is incompatible
  with it, launch with a remote debugging port and attach over CDP. Check IPC,
  main/renderer boundary, session/auth headers, local DB, backup/restore, restart,
  crash recovery. Do not bypass security settings.
- If a runtime cannot run, mark exact steps BLOCKED with the missing dependency. Never
  mark a platform PASS from another platform's evidence.

## 9. STAGE 8 — REPAIR LOOP

Priority: P0 cross-tenant/financial corruption/data loss/duplicate posting/destructive
sync -> P1 broken onboarding/critical flows/inventory/accounting/offline -> P2 secondary
flows/permissions/navigation/layout -> P3 polish/a11y/i18n.
For each defect: reproduce -> root cause with file:line -> smallest fix in existing
architecture -> regression test -> targeted run -> neighbor check -> DEFECT-REGISTER entry.
No deleting functionality, no mocking away the failure. Migrations only as
docs/_-migration.sql + docs/VERIFY-_.sql, never executed against production.

## 10. STAGE 9 — FINAL RUN & REPORTS

Run complete affected typecheck, lint, unit, integration, pg and E2E suites once. Record
pre-existing failures separately from new ones. Produce:
docs/qa/INDUSTRY-WORKFLOW-MATRIX.md, WORKFLOW-TRACEABILITY.md (industry -> capability ->
route -> component -> API -> DB -> test -> evidence), TEST-STRATEGY.md,
PLATFORM-COMPATIBILITY.md, SECURITY-VERIFICATION.md, FINANCIAL-INVARIANTS.md,
OFFLINE-SYNC-VERIFICATION.md, UX-RESPONSIVE-AUDIT.md, DEFECT-REGISTER.md,
FINAL-ACCEPTANCE-REPORT.md.
Final report: per-industry table (onboarding, navigation, core, industry workflow,
API/DB, financial, offline/sync, Web, Android, Windows, final status), platform table
with actual counts, defect statistics, remaining work with severity/industry/platform/
source location/reason.

## 11. ACCEPTANCE

- Every real industry has an atlas delta file and ledger entry; counts match registry.
- Every atlas row is WORKING / DISABLED_BY_VALIDATION / ROLE_RESTRICTED / ENV_RESTRICTED /
  PLANNED / NOT_IMPLEMENTED / BROKEN(with defect ID) — none left UNKNOWN without reason.
- Zero-workspace routing proven; financial, tenant and sync gates passed by execution.
- No "67/67" or "Full Platform" claim unless each industry and each platform produced its
  own execution evidence. Optimize for a correct product, not a green report.
