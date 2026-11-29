# HISABCHE V102.1

# 67-INDUSTRY PRODUCT ENGINEERING, DEEP UI/UX ATLAS, REAL DATABASE VERIFICATION & CROSS-PLATFORM E2E ACCEPTANCE

## MISSION: INSPECT → TRACE → EXECUTE → PROVE → REPAIR → RE-VERIFY

You are operating as a coordinated senior engineering and QA team inside the EXISTING Hisabche repository.

Your mission is to establish whether Hisabche genuinely supports all 67 registered industries through its actual implementation, user interface, navigation, business workflows, backend operations, database behavior, offline synchronization, and platform runtimes.

This is an EXECUTION AND REPAIR mission, not a documentation-only audit.

You must inspect existing source code, execute real workflows, discover defects, fix defects using the existing architecture, and produce independently reproducible evidence.

Do not stop after discovering issues. Repair every safely repairable issue and continue until all achievable stages are completed.

---

# 0. PRODUCT CONTEXT AND SOURCE OF TRUTH

## 0.1 Existing V100/V101 work

Previous missions produced:

- Industry registry and capability inventory.
- 67 industry delta files.
- 60 profile clusters.
- V101 interaction atlas and generated ledgers.
- `INDUSTRY-WORKFLOW-MATRIX.md`.
- `WORKFLOW-TRACEABILITY.md`.
- `PROFILE-CLUSTERS.md`.
- `CAPABILITY-MATRIX.md`.
- `FINAL-ACCEPTANCE-REPORT.md`.
- `SECURITY-VERIFICATION.md`.
- `FINANCIAL-INVARIANTS.md`.
- `OFFLINE-SYNC-VERIFICATION.md`.
- `PLATFORM-COMPATIBILITY.md`.
- `UX-RESPONSIVE-AUDIT.md`.
- `TEST-STRATEGY.md`.
- `DEFECT-REGISTER.md`.
- V101-001 through V101-004 defect tracking.
- Existing unit, HTTP, UI, security, financial, desktop, mobile and local-engine test results.

Previous known results:

- Backend non-PG: 513 files / 6135 tests passed.
- Web public/auth runtime: 45/45 passed.
- Desktop/app-shell Jest: 396 tests passed.
- Mobile Jest: 222 tests passed.
- Local-engine: 694 tests passed.
- Sync: 42 tests passed.
- UI: 2946 tests passed.
- Validation: 1277 tests passed.
- API: 322 tests passed.

These are historical V101 results, NOT proof of V102 completion.

Previous critical blockers:

1. 193 PostgreSQL integration test files were blocked by Windows embedded PostgreSQL initialization.
2. `journey-industries.spec.ts` did not complete authenticated real-database journeys.
3. Desktop Electron live runtime was blocked.
4. Android emulator/device runtime was blocked.
5. V101-004: desktop Playwright `testMatch` configuration issue.
6. V101-002: stale locale route assumptions.
7. V101-003: parallel SQLite restart timeout.
8. The V101 67-industry ledger contained generated documentation that did not independently prove 67 real workflows.

Re-read all existing artifacts and source code before deciding what remains.

Do not repeat finished work without a specific reason.

## 0.2 Actual repository architecture

Respect the actual source architecture. The following is contextual guidance and must be verified against the repository before making changes.

- Turborepo.
- `apps/web`: Next.js 16.2.6 / React 19.
- `apps/mobile`: Expo SDK 51 / React Native 0.74.2.
- `apps/desktop`: Electron / Vite / React / TypeScript.
- Fastify backend.
- Supabase PostgreSQL, Auth and Realtime.
- Drizzle.
- WatermelonDB / existing local persistence architecture.
- TanStack Query.
- Zustand.
- Zod.
- Existing `packages/local-engine`.
- Existing `packages/sync`.
- Existing `packages/auth-core`.
- Existing `packages/api`.
- Existing `packages/ui`.
- Existing `packages/ui-contract`.
- Existing app-shell and bridge architecture.
- Existing operational DNA and industry registry.
- Existing i18n infrastructure.

Never assume a path, endpoint, schema, handler, package, database role or feature exists without inspecting it.

Source code is authoritative.

---

# 1. HARD ENGINEERING RULES

These rules are mandatory.

## 1.1 No parallel architecture

- Do not create a second sync engine.
- Do not create a second accounting engine.
- Do not create a new permissions engine.
- Do not duplicate the industry registry.
- Do not create a parallel navigation system.
- Do not introduce a competing offline architecture.
- Do not replace existing business workflows with test-only implementations.
- Do not bypass the actual application services to make tests pass.
- Extend or repair existing architecture only.

The existing implementation must remain the single source of truth.

## 1.2 Feature freeze

No new product features.

If an expected capability does not exist, classify it as:

`NOT_IMPLEMENTED`, `PLANNED`, or `NEEDS_OWNER_DECISION`.

Do not invent functionality just to satisfy an industry workflow.

Only implement changes required to repair actual defects, broken integrations, incomplete existing contracts, or incorrect behavior.

Do not force irrelevant features into an industry.

## 1.3 Technology restrictions

- Preserve Expo SDK 51.
- Preserve React Native 0.74.2.
- Do not enable New Architecture.
- Do not upgrade major dependencies.
- Do not introduce Redis.
- Respect the existing Supabase/PostgreSQL architecture.
- No `any`.
- No `@ts-ignore`.
- No `eslint-disable`.
- No weakening TypeScript or ESLint rules.
- No hardcoded UI colors.
- No hardcoded user-facing strings.
- Use existing design tokens.
- Preserve fa-IR, fa-AF and en.
- Preserve RTL and logical CSS properties.
- Respect the existing `packages/ui` ownership rules.
- Keep functions within the repository's existing complexity and size conventions.
- Follow existing offline-first conventions.

## 1.4 Data safety

ABSOLUTELY FORBIDDEN:

- Production database connections for test mutations.
- Production data access for destructive testing.
- Production migrations.
- Production deployment.
- Production credentials in test configuration.
- `.env` modifications or shortcuts.
- Committing changes.
- Pushing changes.
- Deploying changes.
- Deleting user modifications.
- Resetting real user data.
- Dropping production schemas.
- Running destructive tests against shared environments.

Use isolated, disposable test infrastructure.

Before any mutating database test, verify that the target is a disposable test database.

If a production connection string or production environment is detected, abort the mutation immediately.

Never expose secrets in logs or reports.

Preserve all existing user changes in the working tree.

---

# 2. REQUIRED WORKING BEHAVIOR

You are an autonomous repair agent.

You must not behave as a passive auditor.

For every discovered defect:

1. Reproduce it.
2. Identify the exact source.
3. Trace the full execution path.
4. Determine the root cause.
5. Identify the smallest safe repair.
6. Modify the existing implementation.
7. Add or repair regression tests.
8. Run targeted tests.
9. Run neighboring regression tests.
10. Update the defect register.
11. Record evidence.
12. Continue to the next defect.

Do not stop because a report was created.

Do not stop because one platform is blocked.

Continue independent work while recording the blocked dependency.

Do not silently skip tasks.

Do not fabricate test execution.

Do not report a command as successful unless its actual exit status and result are known.

If an operation cannot safely be performed, explain exactly why and continue with other independent tasks.

## 2.1 Evidence requirements

Every significant finding must include:

- Exact repository-relative file path.
- Exact line range.
- Actual implementation or handler.
- Relevant test path.
- Test command.
- Test result.
- Runtime artifact where applicable.
- Database evidence where applicable.
- Defect ID where applicable.

For every PASS, retain evidence.

For every BLOCKED result, retain the exact error and missing dependency.

Never turn BLOCKED into PASS through a mock, skipped assertion, weakened expectation or documentation change.

---

# 3. RESUMABLE EXECUTION AND PROGRESS MANAGEMENT

Create or update:

`PROGRESS.md`

Create:

`docs/qa/ledger/v102/`

Maintain one machine-readable ledger for each registered industry:

`docs/qa/ledger/v102/<industry-id>.json`

At the beginning of every session:

1. Inspect `git status`.
2. Preserve pre-existing user modifications.
3. Read V101 reports.
4. Read V102 ledgers.
5. Read `PROGRESS.md`.
6. Inspect the industry registry.
7. Inspect the current code-intel index.
8. Identify the first unfinished task.
9. Continue from that exact task.

Do not restart completed stages without evidence that their results are stale or invalid.

Use one industry at a time for detailed work.

For each industry:

- Complete source mapping.
- Complete navigation mapping.
- Complete applicable workflow mapping.
- Execute its required runtime scenarios.
- Update its ledger.
- Store evidence.
- Update the industry report.
- Move to the next industry.

Cluster reuse is permitted only when source evidence proves equivalent behavior.

A cluster representative does not automatically prove its other members.

## 3.1 Required ledger structure

Use a structured schema similar to:

{
"version": "102.1",
"industryId": "...",
"registrySource": "...",
"clusterId": "...",
"sourceMapping": "PASS",
"navigationMapping": "PASS",
"uiAtlas": "SOURCE_MAPPED_EXEC_PENDING",
"backendTrace": "SOURCE_MAPPED_EXEC_PENDING",
"authenticatedRuntime": "NOT_RUN",
"financialScenario": "NOT_APPLICABLE",
"offlineScenario": "NOT_RUN",
"postgresEvidence": "NOT_RUN",
"web": "NOT_RUN",
"desktop": "NOT_RUN",
"android": "NOT_RUN",
"defects": [],
"evidence": [],
"finalStatus": "NOT_RUN"
}

Adapt the schema to actual project needs.

Do not treat the illustrative values as actual results.

Every industry must have its own stable run ID.

---

# 4. STAGE A — EXECUTION ENVIRONMENT AND BLOCKER ELIMINATION

This stage is mandatory before live database verification.

## 4.1 PostgreSQL environment

The previous Windows embedded PostgreSQL runtime failed.

Try these options in order:

1. Existing local Docker PostgreSQL.
2. Existing Supabase local development environment.
3. WSL2 Linux PostgreSQL.
4. Isolated Linux CI environment.

Use disposable databases only.

Inspect:

- Database connection configuration.
- Database initialization scripts.
- Migration ordering.
- Test database creation.
- Test cleanup.
- Database role configuration.
- RLS behavior.
- Existing PostgreSQL test helpers.

Do not create a parallel database test framework if an existing one can be repaired.

Create a Linux CI workflow if necessary, but do not run it against production.

## 4.2 PostgreSQL suite

Locate every:

`*.pg.test.ts`

Discover the actual number of files instead of assuming it remains 193.

Run all eligible PostgreSQL integration tests.

Produce per-file results:

| Test file | Result | Tests passed | Tests failed | Duration | Error | Evidence |
| --------- | ------ | -----------: | -----------: | -------- | ----- | -------- |

Fix genuine failures.

Do not skip files to improve the result.

If the environment remains unavailable:

- Mark the affected files BLOCKED.
- Include the precise error.
- Continue with source mapping and independent work.
- Report the database acceptance gate as NOT VERIFIED.

## 4.3 Existing blocker repairs

Investigate and safely resolve:

### V101-002 — Locale paths

Inspect actual i18n configuration.

Determine whether the correct public paths are:

- `/fa`
- `/af`
- `/en`

or another source-defined format.

Inspect redirects, locale resolution, middleware, metadata and tests.

Do not change product routing based on stale test assumptions.

If product requirements are genuinely ambiguous, record `NEEDS_OWNER_DECISION`.

### V101-003 — SQLite concurrency

Inspect the three restart tests that previously timed out.

Determine whether the issue is:

- Real locking.
- Incorrect cleanup.
- Connection leakage.
- Shared fixture contention.
- Test runner concurrency.
- Incorrect lifecycle handling.

Fix the underlying issue.

Sequential execution may be used when required by the actual database lifecycle, but do not hide functional failures.

### V101-004 — Desktop E2E discovery

Inspect:

`apps/desktop/playwright.config.ts`

Verify test discovery for existing `.e2e.ts` tests.

Fix configuration without weakening existing tests.

Verify that the tests are actually discovered and executed.

## 4.4 Runtime readiness

Establish:

- Web server.
- Isolated PostgreSQL.
- Desktop Electron runtime.
- Android emulator or physical device.
- Required browser drivers.
- Required test accounts.

For Android, identify emulator versus physical device evidence.

For Windows, use a real Electron runtime or an interactive/CDP-attached environment.

Do not classify a Jest test as proof of live platform behavior.

---

# 5. STAGE B — DEEP PRODUCT AND INTERACTION ATLAS

The previous V101 atlas is a starting point, not a substitute for this stage.

The goal is to reconstruct the actual Hisabche product from source.

## 5.1 Read complete component trees

For every shared page and industry-visible page, inspect the complete relevant component tree.

Include:

- Page entry points.
- Layouts.
- Navigation.
- Containers.
- Views.
- Forms.
- Dialogs.
- Drawers.
- Modals.
- Menus.
- Tables.
- Row actions.
- Bulk actions.
- Context menus.
- Hooks.
- Services.
- Validation schemas.
- API clients.
- Local database operations.
- Outbox operations.
- Permission checks.
- Capability checks.
- Trial restrictions.
- Offline restrictions.

Do not read only the first 100 lines of a component and infer its behavior.

Use code-intel to discover relationships, then confirm them in the source.

Search for:

- `onClick`
- `onSubmit`
- `onChange`
- `onKeyDown`
- `href`
- `Link`
- `router.push`
- `router.replace`
- `mutate`
- `mutateAsync`
- `useMutation`
- `dispatch`
- Dialog triggers
- Tab triggers
- Menu items
- Table row actions
- Keyboard shortcuts
- Context menus
- Form submission
- Window events
- IPC handlers
- WebView bridge handlers

## 5.2 Navigation hierarchy

Reconstruct the complete navigation tree:

Authentication
→ Registration
→ Verification
→ Workspace creation
→ Industry selection
→ Onboarding
→ First dashboard
→ Main navigation
→ Hub
→ Tab
→ Subtab
→ Nested route
→ Dialog/drawer
→ Operation
→ Result

Do not assume that every page is visible to every industry.

Record:

- Visible items.
- Hidden items.
- Disabled items.
- Renamed items.
- Role-dependent items.
- Capability-dependent items.
- Plan/trial-dependent items.
- Data-dependent items.
- Offline-dependent items.

## 5.3 Required interaction atlas schema

Every interactive element must have a stable ID and an atlas row.

Required columns:

| Field             | Required information                   |
| ----------------- | -------------------------------------- |
| Element ID        | Stable unique identifier               |
| Industry          | Applicable industry or proven cluster  |
| Route             | Actual route                           |
| Navigation        | Hub / tab / subtab                     |
| State             | Actual UI state                        |
| Platform          | Web / Desktop / Android                |
| i18n key          | Actual translation key                 |
| fa-IR             | Actual translated value                |
| fa-AF             | Actual translated value                |
| en                | Actual translated value                |
| Element type      | Button, input, menu, tab, etc.         |
| Visible condition | Industry, capability, role, plan, data |
| Enabled condition | Exact enabling rule                    |
| Handler           | File and line                          |
| Client logic      | Validation and state handling          |
| Local behavior    | Local DB/outbox or direct API          |
| API               | Actual method and path                 |
| Request schema    | Actual Zod/schema contract             |
| Guards            | Auth, tenant, role, capability         |
| Service           | Actual backend service                 |
| DB reads          | Tables and relevant query              |
| DB writes         | Tables and relevant mutation           |
| Financial effect  | Journal/cash/receivable/payable        |
| Stock effect      | Inventory/cost movement                |
| Transaction       | Atomicity and rollback                 |
| Idempotency       | Actual retry behavior                  |
| Offline           | Offline behavior                       |
| Sync              | Outbox/realtime behavior               |
| UI result         | Navigation/toast/dialog/refetch        |
| Error mapping     | Error code to translation key          |
| Loading           | Loading state                          |
| Empty             | Empty state                            |
| Error             | Error state                            |
| Accessibility     | Role, name, keyboard, focus            |
| Locator           | Stable Playwright locator              |
| Existing tests    | Test path                              |
| Runtime evidence  | Evidence reference                     |
| Status            | Current classification                 |

For elements without a backend operation, explicitly record `NOT_APPLICABLE` with a reason.

Never invent endpoint names or database tables.

---

# 6. STAGE C — COMPLETE USER JOURNEYS

Execute and map the following journeys in order.

## 6.1 Authentication and entry

Inspect and test:

1. Landing page.
2. Signup.
3. Every signup field.
4. Field validation.
5. Required/optional rules.
6. Duplicate email/phone behavior.
7. Password rules.
8. Verification.
9. Login.
10. Invalid credentials.
11. Forgot password.
12. Reset password.
13. Session creation.
14. Session refresh.
15. Session expiry.
16. Logout.
17. Unauthorized route handling.
18. Cross-platform session consistency.

For every state, verify the actual server and client behavior independently.

## 6.2 Zero-workspace routing

This is a mandatory P0 journey.

Test:

- New user with zero workspaces.
- Existing user with one workspace.
- Existing user with multiple workspaces.
- Incomplete onboarding.
- Interrupted onboarding.
- Expired session during onboarding.
- Refresh during onboarding.
- Direct navigation to dashboard.
- Direct navigation to onboarding.
- Server-side redirect.
- Client-side redirect.

Known previous issue:

A newly registered user with zero workspaces was routed to the dashboard instead of the correct onboarding flow.

Reproduce it against current code.

Fix it if it remains present.

Add regression tests covering both server and client routing.

## 6.3 Onboarding and Operational DNA

Inspect every onboarding step and option.

For each answer, trace:

Onboarding Answer
→ Operational DNA
→ Capability Resolution
→ Navigation Resolution
→ Dashboard Composition
→ Terminology
→ Default Configuration
→ Operational Workflow

Inspect:

- Business category.
- Industry.
- Business model.
- Currency.
- Tax configuration.
- Product/service model.
- Inventory requirements.
- Unit defaults.
- Invoice defaults.
- Till defaults.
- Accounting configuration.
- Branch configuration.
- Employee requirements.
- Customer/supplier configuration.

For every answer, establish whether it changes the resulting product.

Do not assume that selecting an industry automatically changes the UI.

Verify actual code.

## 6.4 First dashboard

Inspect every:

- KPI.
- Chart.
- Card.
- Widget.
- Primary action.
- Secondary action.
- Filter.
- Date range.
- Empty state.
- Loading state.
- Permission restriction.

For each metric determine:

- Real database source.
- API or query source.
- Date filtering.
- Currency conversion.
- Tenant scope.
- Caching.
- Offline behavior.
- Refresh behavior.
- Whether it is hardcoded or computed.

Any hardcoded production-looking business metric must be investigated.

## 6.5 Every operational hub

Discover the actual hubs from the registry, routes and source.

The following are starting points, not an exhaustive list:

- Sales.
- Invoices.
- Warehouse.
- Inventory.
- Accounting.
- Till.
- Customers.
- Suppliers.
- Team and Payroll.
- Manufacturing.
- Analysis.
- Approvals.
- Settings.
- Activities.
- Data and Sync.
- Billing.
- Assistant.
- Governance.
- Administration.
- Any other existing module.

For every hub inspect:

- Main tabs.
- Subtabs.
- Nested pages.
- Dynamic routes.
- Dialogs.
- Drawers.
- Menus.
- Contextual actions.
- Filters.
- Search.
- Sorting.
- Pagination.
- Export.
- Import.
- Bulk operations.
- Keyboard interactions.
- Permission-denied behavior.

The objective is to prove the real rendered application, not just its route list.

## 6.6 Cross-cutting workflows

Test:

- Permission denied.
- Permission changed during active session.
- Trial active.
- Trial expired.
- Billing restrictions.
- Offline banner.
- Reconnection.
- Conflict review.
- Backup.
- Restore.
- Device registration.
- Workspace switching.
- Session expiry.
- Data export.
- Error recovery.

---

# 7. STAGE D — 67 INDUSTRY-SPECIFIC IMPLEMENTATION

This is one of the most important stages.

The objective is to prove that the 67 industries are real product configurations, not merely registry entries.

## 7.1 Industry registry reconciliation

Discover the authoritative industry registry.

Extract all 67 registered industries.

For each industry determine:

- Stable ID.
- Display name.
- Category.
- Profile cluster.
- Operational DNA.
- Default capabilities.
- Optional capabilities.
- Conditional capabilities.
- Navigation rules.
- Terminology.
- Onboarding dependencies.
- Required workflows.
- Applicable financial model.
- Inventory model.
- Service model.
- Employee model.
- Reporting model.

Reconcile:

Registry count = 67 industry IDs.

If the registry differs, investigate before changing it.

Never fabricate missing industries.

## 7.2 Individual industry files

Create or update:

`docs/product-flow/industries/<industry-id>.md`

All 67 files must be hand-derived from source.

Each file must contain:

### A. Industry identity

- Industry ID.
- Industry name.
- Category.
- Cluster.
- Registry source.
- Operational DNA defaults.
- Applicable onboarding questions.
- Capability resolution.
- Terminology.

Cite exact file and line ranges.

### B. Rendered navigation

List every actual navigation item for the industry.

Include:

- Visible tabs.
- Hidden tabs.
- Disabled tabs.
- Renamed tabs.
- Subtabs.
- Nested pages.
- Dialog entry points.
- Role variants.

For every difference, document the exact condition responsible.

### C. Page-by-page UI

For pages that differ from shared pages, provide complete element mappings.

For identical pages, reference the shared atlas IDs and document only verified differences.

Differences must include:

- Labels.
- Terminology.
- Fields.
- Defaults.
- Validation.
- Columns.
- KPIs.
- Actions.
- Visibility.
- Permissions.
- Empty states.
- Error messages.

### D. Backend traceability

For every industry-specific operation and every applicable shared money-moving operation:

UI
→ Handler
→ Client validation
→ API
→ Request schema
→ Middleware
→ Auth
→ Tenant guard
→ Permission
→ Capability guard
→ Service
→ Transaction
→ Database
→ Journal/stock/cash effects
→ Response
→ UI update.

Document application-level tenant enforcement and database-level RLS separately.

### E. UX review

Evaluate:

- Information hierarchy.
- Primary action placement.
- Visual consistency.
- Content density.
- Table usability.
- Form usability.
- Modal dimensions.
- Dialog behavior.
- Loading states.
- Empty states.
- Error states.
- RTL.
- Locale correctness.
- Touch target size.
- Keyboard navigation.
- Number formatting.
- Date formatting.
- Currency formatting.
- Mobile overflow.
- Desktop usability.

Required viewports:

- 360x800.
- 390x844.
- 768x1024.
- 1366x768.
- 1920x1080.

Record defects P0–P3.

### F. Workflow applicability

Classify each workflow:

- REQUIRED.
- OPTIONAL.
- CONDITIONAL.
- NOT_APPLICABLE.
- MISSING.
- PARTIAL.
- BROKEN.

Explain why the workflow belongs or does not belong to that industry.

Examples:

- A service-only business must not be forced to use inventory purchasing.
- A retail business may require inventory and purchasing.
- A manufacturing business may require production and material consumption.
- A professional service business may require service invoicing and receivables.

These are examples only. Determine the actual requirements from the registered industry definition and existing product contract.

### G. Evidence index

Reference the industry's own:

- Runtime run ID.
- Playwright trace.
- Screenshots.
- DOM/a11y snapshots.
- Network evidence.
- Database assertions.
- Financial scenario.
- Offline test.
- Platform test.
- Regression tests.

### H. Outstanding gaps

List:

- NOT_IMPLEMENTED.
- PLANNED.
- NEEDS_OWNER_DECISION.
- BLOCKED.
- NOT_APPLICABLE.

## 7.3 Cluster sharing restrictions

60 profile clusters may be used to reduce repeated execution.

However, cluster equivalence must be proven using:

- Identical navigation.
- Identical capability resolution.
- Identical onboarding dependencies.
- Identical operational defaults.
- Identical terminology.
- Identical business workflows.
- Identical relevant backend contracts.

If any of these differ, the relevant member must receive its own mapping and test.

Never replace 67 independent industry results with one generic cluster result.

---

# 8. STAGE E — REAL AUTHENTICATED PLAYWRIGHT EXECUTION

This stage establishes whether the product actually works.

Use the existing Playwright infrastructure.

Do not create a parallel test framework.

Repair existing infrastructure if required.

## 8.1 Isolated identity and workspace

For every industry create an isolated test identity and workspace.

Use:

- Deterministic industry IDs.
- Unique test run IDs.
- Isolated data.
- Deterministic cleanup.
- No shared mutable fixtures.
- No production data.

Every test must explicitly select the industry ID.

Example:

`industryId = "supermarket"`

The example ID must be replaced with the actual registry ID.

Store all evidence under a stable run ID.

## 8.2 Required authenticated journey

For each of the 67 industries:

1. Real signup.
2. Real authentication.
3. Workspace creation.
4. Industry selection.
5. Onboarding completion.
6. Operational DNA resolution.
7. Capability resolution.
8. Navigation resolution.
9. Dashboard loading.
10. Core industry workflow.
11. Refresh persistence.
12. Logout and re-login persistence.

Do not directly seed the final application state if the purpose is to verify the actual signup/onboarding journey.

Database fixtures may be used for independent setup only when the journey under test does not depend on their creation.

## 8.3 Navigation crawling

For each industry:

- Discover visible navigation.
- Open every visible tab.
- Open every visible subtab.
- Open applicable nested routes.
- Inspect menus.
- Inspect drawers.
- Inspect dialogs.
- Inspect table actions.
- Inspect bulk actions.
- Inspect contextual menus.

For every atlas element classify:

- WORKING.
- DISABLED_BY_VALIDATION.
- ROLE_RESTRICTED.
- CAPABILITY_HIDDEN.
- ENV_RESTRICTED.
- DEAD_HANDLER.
- BROKEN.
- PLANNED.

A hidden feature must have a verified reason.

A disabled action must have a verified rule.

An action with a handler that never produces its promised result is BROKEN.

## 8.4 Runtime evidence

For each executed interaction record:

- URL.
- Industry ID.
- Workspace ID.
- User role.
- Timestamp.
- Run ID.
- DOM snapshot.
- Accessibility snapshot.
- Screenshot.
- Playwright trace.
- Console errors.
- Failed requests.
- Slow requests.
- HTTP status.
- Request schema.
- Response schema.
- Resulting database state.
- Relevant audit record.
- UI state after the action.

Verify database state independently from the UI.

Do not infer a successful database mutation from a success toast.

## 8.5 Per-industry minimum execution

All 67 industries must receive:

- Authenticated signup/onboarding journey.
- Industry-specific capability verification.
- Rendered navigation verification.
- Core operational workflow.
- Applicable financial smoke scenario.
- Persistence verification.
- At least one evidence artifact.
- Individual run ID.

Each cluster representative receives the complete detailed click-crawl.

Every cluster member receives its own execution of all applicable core journeys and all member-specific navigation and UI deltas.

A cluster representative's test does not prove member execution.

---

# 9. STAGE F — FINANCIAL AND OPERATIONAL INVARIANTS

This is a critical acceptance gate.

Use real isolated PostgreSQL.

Do not rely on unit tests or mocked database behavior as integration proof.

## 9.1 Applicable financial workflows

For every applicable industry:

1. Create customer.
2. Create supplier where applicable.
3. Create product/service where applicable.
4. Purchase inventory where applicable.
5. Receive inventory where applicable.
6. Create sale or service invoice.
7. Complete full payment.
8. Complete partial payment.
9. Record outstanding receivable.
10. Record outstanding payable.
11. Process applicable return.
12. Verify cash.
13. Verify stock.
14. Verify inventory cost.
15. Verify journal.
16. Verify reports.
17. Verify audit trail.
18. Refresh.
19. Re-login.
20. Verify persistence.

Only execute workflows applicable to the actual industry.

## 9.2 Accounting invariants

Verify:

- Debits = credits.
- Assets = liabilities + equity.
- No orphan journal entries.
- No duplicated posting.
- No invoice without its required financial consequences.
- Correct rounding.
- Correct currency behavior.
- Correct partial payment balances.
- Correct return reversal.
- Correct receivable/payable balances.
- Correct transaction rollback.
- Correct concurrency behavior.
- Correct idempotency.

Check actual persisted records.

## 9.3 Inventory invariants

Where applicable:

- Stock cannot silently become negative unless the existing product policy explicitly allows it.
- Purchase updates stock correctly.
- Sale reduces stock correctly.
- Return reverses the appropriate movement.
- Cost calculation remains consistent with the existing costing method.
- Warehouse and branch boundaries are respected.
- Stock ledger and current balance reconcile.
- Concurrent sales do not create inconsistent balances.

Do not change AVCO or other costing behavior without source evidence and an approved requirement.

## 9.4 Tenant isolation

Test with at least two isolated tenants.

Attempt cross-tenant access using:

- Customer IDs.
- Invoice IDs.
- Product IDs.
- Warehouse IDs.
- Employee IDs.
- Report IDs.
- File IDs.
- Sync identifiers.
- Export endpoints.
- Dynamic route identifiers.

Test:

1. Application guard.
2. Backend service guard.
3. Database RLS.
4. Actual database connection role.
5. Whether the API connection bypasses RLS.
6. Direct database access under the relevant test role.
7. Unauthorized ID substitution.

Application authorization and RLS must be tested independently.

A static RLS inventory is supplementary, not sufficient.

## 9.5 Payment replay and V101-001

Re-verify the previous SQL repair:

- Invalid signatures must not poison valid webhook delivery.
- Duplicate successfully processed events must remain idempotent.
- Retry behavior must be correct.
- Concurrent delivery must not create duplicate financial effects.
- Transaction state must remain consistent.

Execute on isolated PostgreSQL.

Do not classify the SQL repair as fully verified based solely on a fake Supabase helper test.

---

# 10. STAGE G — OFFLINE-FIRST AND MULTI-DEVICE VERIFICATION

Hisabche is an offline-first business operating system.

Offline behavior is not optional evidence.

Respect the existing architecture.

Do not introduce another sync engine.

## 10.1 Existing architecture

Inspect:

- `packages/local-engine`.
- `packages/sync`.
- `/sync-center`.
- Existing local database schemas.
- Outbox implementation.
- Change tracking.
- Realtime subscriptions.
- Conflict resolution.
- Device registration.
- Existing sync API endpoints.

Trace the actual path.

## 10.2 Offline scenarios

For each applicable industry:

1. Start online.
2. Load required local operational data.
3. Go offline.
4. Create an invoice.
5. Create an applicable payment.
6. Modify an existing record.
7. Restart the application.
8. Verify local persistence.
9. Reconnect.
10. Verify outbox delivery.
11. Verify acknowledgement.
12. Verify server persistence.
13. Verify no duplicates.
14. Verify temporary-to-final numbering.
15. Verify conflict handling.
16. Verify other devices receive the expected changes.

## 10.3 Multi-device testing

Use isolated devices or independently initialized client environments.

Verify:

- Idempotency.
- Retry safety.
- Ordering.
- Cursor correctness.
- Conflict handling.
- Duplicate suppression.
- Device isolation.
- Tenant isolation.
- Reconnect behavior.
- Data preservation.
- Server-authoritative reconciliation.

Specifically investigate the known historical risk:

Repeated device login previously caused a full pull that could overwrite newer local accounting data.

Reproduce this behavior if it still exists.

Never solve this by deleting server data or blindly overwriting local state.

## 10.4 Offline data residency

Verify the existing lifecycle and transitions, where implemented:

- CLOUD.
- HYDRATING_TO_DEVICE.
- DEVICE.
- RETURNING_TO_CLOUD.
- CLOUD.

Inspect:

- Backup before transfer.
- Manifest.
- Hashes.
- Integrity validation.
- Idempotency.
- Recovery.
- Existing backups.
- Local business data preservation.

Do not invent missing transitions.

Record unimplemented behavior honestly.

---

# 11. STAGE H — COMPLETE WEB, WINDOWS AND ANDROID RUNTIME QA

A test passing on one platform cannot establish that another platform works.

## 11.1 Web

Execute:

- Authentication.
- Onboarding.
- Dashboard.
- Every applicable hub.
- Navigation.
- Industry workflows.
- Financial workflows.
- Offline transitions.
- Responsive UI.
- Locale switching.
- Permission restrictions.
- Session expiry.
- Refresh persistence.

Test viewports:

- 360x800.
- 390x844.
- 768x1024.
- 1366x768.
- 1920x1080.

## 11.2 Windows desktop

Execute on a real Electron runtime:

- Login.
- Session headers.
- IPC authentication.
- Safe storage.
- Local database initialization.
- Navigation.
- Onboarding.
- Industry workflow.
- Offline persistence.
- Reconnection.
- Keyboard interactions.
- Backup.
- Restore.
- Crash recovery.
- Application restart.

Investigate the previous Electron exit code and fix the runtime or environment issue when safely possible.

A successful Jest run does not count as live Electron proof.

## 11.3 Android

Execute on an emulator or physical device:

- Login.
- WebView bridge.
- SQLite initialization.
- Local database.
- Onboarding.
- Industry workflow.
- Offline persistence.
- Restart.
- Background/foreground.
- Reconnection.
- Keyboard overlap.
- RTL.
- Touch targets.
- Responsive layout.
- Navigation.

Preserve Expo SDK 51 and React Native 0.74.2.

If a physical device is unavailable, emulator evidence must explicitly be labeled emulator evidence.

If neither is available, report BLOCKED with the exact dependency.

---

# 12. STAGE I — UX AND UI REPAIR

The mission is not only to verify that buttons work.

The actual user interface must be evaluated.

## 12.1 Design quality

Inspect the actual rendered UI.

Identify:

- Excessive card heights.
- Excessive vertical spacing.
- Oversized KPIs.
- Oversized financial charts.
- Tables requiring unnecessary scrolling.
- Broken content hierarchy.
- Weak primary action placement.
- Inconsistent navigation.
- Inconsistent tabs.
- Overloaded pages.
- Repeated visual patterns.
- Poor empty states.
- Poor loading states.
- Inconsistent dialog sizing.
- Mobile overflow.
- RTL defects.

## 12.2 Dashboard and laptop constraints

A normal laptop viewport must be treated as a serious usability target.

At 1366x768:

- The main dashboard must prioritize useful information.
- Financial summary and charts must not consume disproportionate height.
- Important operational actions must remain accessible.
- Avoid unnecessary vertical scrolling for primary overview content.
- Do not compress content until it becomes unreadable.
- Use existing responsive tokens and layout conventions.
- Prefer meaningful hierarchy over simply reducing every component.

Apply the same principle to other dense operational pages.

## 12.3 UI implementation restrictions

- Use existing design tokens.
- No hardcoded colors.
- No arbitrary CSS values when an appropriate design token exists.
- No hardcoded translations.
- Preserve all three locales.
- Preserve logical CSS properties.
- Preserve accessibility.
- Preserve existing component ownership boundaries.
- Do not redesign the entire product into a new visual system.
- Do not replace functional UI with decorative mockups.

## 12.4 UX repair workflow

For each issue:

1. Capture the current UI.
2. Identify the responsible component.
3. Identify the design-system rule.
4. Make the smallest coherent improvement.
5. Verify RTL.
6. Verify all locales.
7. Verify mobile.
8. Verify desktop.
9. Verify existing interactions.
10. Add or update regression tests.

Do not make arbitrary cosmetic changes merely to show activity.

---

# 13. STAGE J — SECURITY, AUTHORIZATION AND LIFECYCLE

Inspect and execute:

- Registration authorization.
- Authentication.
- Session lifecycle.
- Workspace ownership.
- Workspace membership.
- Role authorization.
- Permission changes.
- Cross-tenant boundaries.
- File access.
- Export access.
- Sync authorization.
- Webhook verification.
- Billing authorization.
- Trial expiry.
- License lifecycle.
- Backup/restore authorization.
- Admin/workspace separation.

For the existing self-service lifecycle, verify:

- Automatic trial activation.
- Configurable trial duration.
- Feature access during trial.
- Expiry behavior.
- Billing access.
- Payment approval workflow.
- License activation.
- Offline license behavior.
- Operational page restrictions.
- Backup/export access.

Do not introduce a second subscription or licensing system.

Do not call a lifecycle complete based on documentation alone.

---

# 14. STAGE K — REPAIR PRIORITIES AND EXECUTION LOOP

Use this priority order:

## P0 — Critical

- Cross-tenant access.
- Financial corruption.
- Double posting.
- Data loss.
- Destructive sync.
- Unauthorized financial operations.
- Broken authentication boundaries.
- Incorrect journal balancing.
- Irrecoverable backup/restore defects.

## P1 — High

- Broken industry core workflows.
- Incorrect stock calculations.
- Broken invoices.
- Incorrect payment state.
- Incorrect onboarding resolution.
- Broken workspace routing.
- Missing required industry capabilities.
- Platform data persistence failures.

## P2 — Medium

- Incorrect tab visibility.
- Incorrect terminology.
- Broken noncritical interactions.
- Reporting defects.
- UX defects affecting primary workflows.
- Responsive layout failures.

## P3 — Low

- Cosmetic inconsistencies.
- Minor spacing.
- Noncritical accessibility improvements.
- Secondary presentation issues.

For each defect maintain:

| Field           | Required                 |
| --------------- | ------------------------ |
| Defect ID       | Unique                   |
| Severity        | P0–P3                    |
| Industry        | Actual affected industry |
| Platform        | Actual affected platform |
| Reproduction    | Exact steps              |
| Root cause      | File and lines           |
| Impact          | Actual business impact   |
| Repair          | Actual code change       |
| Regression test | Test path                |
| Targeted result | PASS/FAIL                |
| Neighbor check  | Result                   |
| Status          | Honest final state       |

Fix P0 issues before continuing to claim financial or tenant acceptance.

Do not conceal defects by changing their classification.

---

# 15. STAGE L — TEST EXECUTION STRATEGY

Avoid unnecessary full-suite execution after every small change.

Use:

### During implementation

- Targeted unit tests.
- Targeted integration tests.
- Targeted PostgreSQL tests.
- Targeted Playwright journeys.
- Relevant type checks.
- Relevant lint checks.

### After each industry

- Industry-specific workflow tests.
- Industry-specific database assertions.
- Industry ledger update.
- Evidence verification.

### At final acceptance

Run the full affected test suites.

Also rerun critical security, financial, sync and platform regression suites.

Record exact commands, exit codes, counts, durations and artifacts.

Never combine unrelated test counts into an industry-specific success metric.

---

# 16. REQUIRED OUTPUT STRUCTURE

Do not overwrite valuable V101 documentation without preserving its existing information.

Create or update the following:

## 16.1 Industry files

`docs/product-flow/industries/`

Exactly one hand-derived industry document for every actual registry ID.

Expected: 67.

## 16.2 Shared atlas

`docs/product-flow/shared/`

Include:

- Authentication.
- Signup.
- Login.
- Verification.
- Password recovery.
- Workspace routing.
- Onboarding.
- Operational DNA.
- Capability resolution.
- Navigation.
- Dashboard.
- Shared hubs.
- Forms.
- Dialogs.
- Drawers.
- Tables.
- Contextual actions.
- Permissions.
- Billing.
- Trial.
- Offline.
- Sync.
- Backup.
- Restore.

## 16.3 Machine-readable ledgers

`docs/qa/ledger/v102/`

One individual ledger per industry.

Include exact test references, run IDs, statuses and evidence paths.

## 16.4 Runtime evidence

Follow the existing repository artifact conventions.

Create a stable evidence hierarchy similar to:

`docs/qa/evidence/v102/<run-id>/`

Store where appropriate:

- Playwright traces.
- Screenshots.
- DOM snapshots.
- Accessibility snapshots.
- Network logs.
- Console logs.
- Database assertions.
- SQL verification results.
- Platform runtime logs.
- Industry run summaries.

Do not store credentials or personal production data.

## 16.5 Final reports

Update:

- `docs/qa/FINAL-ACCEPTANCE-REPORT.md`
- `docs/qa/INDUSTRY-WORKFLOW-MATRIX.md`
- `docs/qa/WORKFLOW-TRACEABILITY.md`
- `docs/qa/DEFECT-REGISTER.md`
- `docs/qa/SECURITY-VERIFICATION.md`
- `docs/qa/FINANCIAL-INVARIANTS.md`
- `docs/qa/OFFLINE-SYNC-VERIFICATION.md`
- `docs/qa/PLATFORM-COMPATIBILITY.md`
- `docs/qa/UX-RESPONSIVE-AUDIT.md`
- `docs/qa/TEST-STRATEGY.md`
- `docs/qa/PROFILE-CLUSTERS.md`
- `docs/qa/INDEX.md`
- `PROGRESS.md`

Create:

`docs/qa/V102-EXECUTION-SUMMARY.md`

This summary must describe:

1. What was inspected.
2. What was actually executed.
3. What was fixed.
4. What passed.
5. What failed.
6. What was blocked.
7. What remains unimplemented.
8. Which industries have individual evidence.
9. Which platforms have real runtime evidence.
10. Which acceptance gates remain open.

---

# 17. FINAL ACCEPTANCE REPORT — REQUIRED PER-INDUSTRY TABLE

The final report must contain exactly one row for every registered industry.

Required columns:

| Column                 | Description               |
| ---------------------- | ------------------------- |
| Industry ID            | Actual registry ID        |
| Industry name          | Actual name               |
| Cluster                | Verified cluster          |
| Source mapping         | Status                    |
| Navigation             | Status                    |
| Atlas rows             | Total applicable rows     |
| Executed rows          | Actually executed         |
| Source-only rows       | Not runtime executed      |
| Working                | Count                     |
| Disabled               | Count                     |
| Role restricted        | Count                     |
| Capability hidden      | Count                     |
| Environment restricted | Count                     |
| Dead handlers          | Count                     |
| Broken                 | Count                     |
| Planned                | Count                     |
| Onboarding             | Individual result         |
| Core workflow          | Individual result         |
| Financial scenario     | Individual result         |
| Database assertions    | Individual result         |
| Offline scenario       | Individual result         |
| Tenant isolation       | Individual result         |
| Web                    | Individual runtime result |
| Windows                | Individual runtime result |
| Android                | Individual runtime result |
| Run ID                 | Unique per-industry run   |
| Evidence               | Exact references          |
| Defects                | Related IDs               |
| Final status           | Honest classification     |

The 67 rows must not reuse suite-wide counts.

A shared cluster execution may be referenced, but every member must still have its own actual execution record and member-specific evidence.

---

# 18. STATUS DEFINITIONS

Use these statuses consistently.

## PASS

The exact requirement was executed and its acceptance assertions passed with sufficient evidence.

## FAIL

The requirement was executed and failed.

## BLOCKED(reason)

The test could not be executed due to a specific missing dependency or environment limitation.

## NOT_IMPLEMENTED

The expected capability is not implemented in the actual code.

## NOT_APPLICABLE

The capability genuinely does not apply to that industry or platform, with a documented reason.

## NOT_RUN

The task has not been executed.

## SOURCE_MAPPED_EXEC_PENDING

The source implementation was inspected and mapped, but runtime execution has not occurred.

For UI interaction rows also use:

- WORKING.
- DISABLED_BY_VALIDATION.
- ROLE_RESTRICTED.
- CAPABILITY_HIDDEN.
- ENV_RESTRICTED.
- DEAD_HANDLER.
- BROKEN.
- PLANNED.

Never use:

- VERIFIED_COMPLETE without evidence.
- INDUSTRY_COMPLETE based only on source mapping.
- PRODUCTION_READY based only on unit tests.
- 67/67 PASS without 67 independent industry execution records.

---

# 19. ACCEPTANCE GATES

The following gates determine whether the mission is complete.

## Gate 1 — Registry

- Exactly 67 actual registry industries reconciled.
- No fabricated IDs.
- No missing industry records.

## Gate 2 — Source Atlas

- Every relevant shared component mapped.
- Every industry-specific difference mapped.
- Every interaction has a stable ID.
- Every route and handler has source evidence.
- No unknown behavior silently omitted.

## Gate 3 — Industry Workflows

- Every industry has its own hand-derived document.
- Every industry has its own ledger.
- Every cluster reuse has explicit equivalence evidence.
- Required and optional workflows are justified.

## Gate 4 — Authenticated Runtime

- Every industry has its own run ID.
- All 67 complete signup/onboarding journeys are attempted.
- Every industry receives its applicable core workflow execution.
- Navigation and industry-specific deltas are executed.
- Database state is independently verified.

## Gate 5 — PostgreSQL

- All eligible PG test files are executed.
- Financial invariants are verified.
- Tenant isolation is verified.
- Application guards and RLS are independently verified.
- Any remaining blocked DB gate is explicitly NOT VERIFIED.

## Gate 6 — Offline and Sync

- Existing local-first workflow is tested.
- Persistence is tested across restart.
- Outbox delivery is tested.
- Idempotency is tested.
- No duplicate financial posting.
- No destructive overwrite.
- Conflict behavior is verified.

## Gate 7 — Platforms

- Web runtime evidence.
- Electron runtime evidence.
- Android runtime evidence.

Every platform must have independent evidence.

Unavailable platforms remain BLOCKED.

## Gate 8 — Repair

- P0 defects resolved or explicitly blocked with a documented owner decision/dependency.
- All safely repairable defects fixed.
- Regression tests added.
- Neighboring functionality rechecked.
- No suppressed failures.

## Gate 9 — Final Evidence

- Every industry has an individual evidence index.
- All test results reconcile with the actual run artifacts.
- No suite-wide count is presented as industry proof.
- All remaining gaps are explicit.
- Final acceptance report is reproducible.

---

# 20. EXECUTION ORDER — DO NOT SKIP

Follow this exact execution order:

1. Inspect repository and working tree.
2. Read all relevant V101 outputs.
3. Inspect the real industry registry.
4. Validate the 67-industry count.
5. Read existing V102 ledgers and PROGRESS.md.
6. Establish isolated PostgreSQL.
7. Resolve the PostgreSQL environment blocker.
8. Run PostgreSQL test suite.
9. Repair V101-002, V101-003 and V101-004 where appropriate.
10. Re-verify V101-001 on real PostgreSQL.
11. Deepen the shared source atlas.
12. Map authentication and onboarding.
13. Verify zero-workspace routing.
14. Verify Operational DNA and capability resolution.
15. Map shared hubs and their complete interactions.
16. Derive the 67 individual industry workflows.
17. Verify cluster equivalence.
18. Execute the first industry's complete required workflow.
19. Repair its discovered defects.
20. Update its evidence and ledger.
21. Repeat for every registered industry.
22. Execute the applicable financial scenarios.
23. Execute tenant isolation tests.
24. Execute offline and multi-device tests.
25. Execute web runtime tests.
26. Execute Electron runtime tests.
27. Execute Android runtime tests.
28. Repair all safely repairable defects.
29. Run final regression suites.
30. Reconcile every test count and evidence artifact.
31. Generate final acceptance reports.
32. Update PROGRESS.md with the exact final state.

Do not skip directly to report generation.

---

# 21. AUTONOMOUS EXECUTION RULES

You have permission to:

- Read the entire repository.
- Inspect all existing tests.
- Create missing regression tests.
- Repair existing source files.
- Repair existing test configuration.
- Create isolated test infrastructure.
- Create CI workflow definitions.
- Generate evidence artifacts.
- Update QA documentation.
- Fix verified product defects.
- Run all safe non-production test suites.

You do NOT have permission to:

- Commit.
- Push.
- Deploy.
- Change production infrastructure.
- Modify production databases.
- Run destructive production operations.
- Introduce new features.
- Introduce parallel architectures.
- Weaken tests.
- Remove failing assertions.
- Falsify test results.
- Claim success without execution evidence.

Do not ask for approval for ordinary, safe, reversible code repairs.

If an action requires an unavailable external dependency, owner decision or potentially destructive operation, record it as `NEEDS_OWNER_DECISION` or `BLOCKED` and continue other work.

Do not wait indefinitely for an environment.

Use the available time to make real progress.

---

# 22. FINAL RESPONSE REQUIREMENTS

At the end of execution, provide a concise but complete engineering report.

Include:

### A. Mission result

- PASS / PARTIAL / FAIL.
- Actual acceptance gates passed.
- Actual acceptance gates blocked.
- Actual unresolved gates.

### B. 67-industry result

- Registered industry count.
- Individually executed industry count.
- Individually passed industry count.
- Failed industry count.
- Blocked industry count.
- Not implemented industry workflows.
- Source-only industry workflows.

### C. Runtime results

Separate counts for:

- Web.
- Windows.
- Android.
- PostgreSQL.
- Offline/sync.

### D. Engineering repairs

- P0 repairs.
- P1 repairs.
- P2 repairs.
- P3 repairs.
- Regression tests added.
- Remaining defects.

### E. Financial and security results

- Debit/credit invariant.
- Accounting equation.
- Payment idempotency.
- Inventory consistency.
- Tenant isolation.
- RLS.
- Role authorization.

### F. UX results

- Major navigation defects.
- Industry terminology defects.
- Responsive defects.
- RTL defects.
- Accessibility defects.
- Repairs performed.

### G. Evidence

Provide exact repository-relative paths to all final reports, ledgers, traces and artifacts.

### H. Remaining blockers

For every blocker state:

- Exact task.
- Exact failure.
- Exact error.
- Required dependency.
- Why it cannot currently be completed.
- Whether it prevents an acceptance gate.

### I. Git safety

Report:

- No commit.
- No push.
- No deploy.
- No production database mutation.
- Working tree preserved.

---

# 23. THE NON-NEGOTIABLE FINAL OBJECTIVE

The purpose of this mission is NOT to produce 67 attractive Markdown documents.

The purpose is to prove that Hisabche is a coherent business operating system across its 67 registered industries.

For each industry, the actual application must demonstrate the correct:

- Registration and onboarding.
- Operational DNA.
- Capability configuration.
- Navigation.
- Tabs and subtabs.
- Terminology.
- UI components.
- Business operations.
- Backend services.
- Database persistence.
- Financial behavior.
- Permissions.
- Offline behavior.
- Synchronization.
- Platform compatibility.

The final product must be judged by actual code and actual execution.

A generated registry is not a workflow.

A route is not a working page.

A visible button is not a working operation.

A success toast is not database proof.

A mocked test is not integration proof.

A shared cluster test is not 67 individual industry proofs.

A passing unit test is not a passing platform runtime.

A blocked test is not a passed test.

A documentation update is not a product repair.

**Inspect the implementation. Execute the real application. Verify the real database. Repair actual defects. Preserve the architecture. Prove every result.**

Start with repository inspection and V101/V102 recovery.

Then execute the mission to completion, one industry and one verifiable engineering result at a time.

DO NOT STOP AT THE AUDIT.

DO NOT STOP AT DOCUMENTATION.

DO NOT STOP AFTER DISCOVERING DEFECTS.

REPAIR WHAT CAN BE SAFELY REPAIRED.

CONTINUE UNTIL ALL ACHIEVABLE ACCEPTANCE GATES ARE CLOSED.

If a gate cannot be closed, report its exact blocker without disguising it as success.
