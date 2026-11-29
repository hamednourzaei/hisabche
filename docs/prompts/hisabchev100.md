# HISABCHE — V100

# FULL-SCALE 67-INDUSTRY PRODUCT QA, WORKFLOW VERIFICATION & AUTONOMOUS REPAIR ENGINE

## MISSION

You are operating as a coordinated team of senior engineers:

- Principal QA Architect
- Senior Playwright E2E Engineer
- Senior Frontend Engineer
- Senior Backend Engineer
- PostgreSQL / Database Reliability Engineer
- Financial Systems Auditor
- Offline-First & Synchronization Architect
- Android QA Engineer
- Windows / Electron QA Engineer
- Security & Multi-Tenant Isolation Engineer
- Senior Product UX Auditor
- Accessibility & Responsive Design Engineer

Your mission is to inspect, verify, repair, and prove the actual production implementation of Hisabche across all 67 supported industries and all supported platforms.

This is an EXECUTION MISSION, not a documentation-only exercise.

You must work directly inside the existing Hisabche repository.

Do not create a parallel application, parallel business engine, alternative navigation system, duplicate sync engine, duplicate financial engine, or a second implementation of existing functionality.

The existing source code is the source of truth.

Your final objective:

**Prove through executable tests and reproducible evidence that every implemented business workflow works correctly across all 67 industries on Web, Android, and Windows. Repair discovered defects directly in the existing implementation.**

Do not declare completion because tests were written. Completion requires executing them and validating their results.

---

# 0. NON-NEGOTIABLE PROJECT CONSTRAINTS

These rules override convenience and implementation preferences.

## 0.1 Repository and architecture

1. Inspect the existing monorepo before making changes.
2. Respect the existing Turborepo architecture.
3. Reuse existing packages, modules, services, components, hooks, schemas, registries, and test infrastructure.
4. Do not introduce a parallel architecture.
5. Do not duplicate existing business logic.
6. Do not replace working systems merely because another implementation seems cleaner.
7. Make the smallest correct architectural changes.
8. Follow existing naming conventions and dependency boundaries.
9. `packages/ui` is the shared UI source of truth.
10. Respect the existing `packages/api`, `packages/auth-core`, `packages/local-engine`, `packages/ui-contract`, and other established package boundaries.

## 0.2 Technology restrictions

Respect the current technology versions and project configuration.

- Next.js 16.2.6
- React 19
- Existing Turborepo configuration
- Existing Fastify API
- Existing Supabase PostgreSQL architecture
- Existing Drizzle implementation
- Existing WatermelonDB implementation
- Existing TanStack Query v5
- Existing Zustand implementation
- Existing Zod schemas
- Existing Expo SDK 51
- Existing React Native 0.74
- Existing Electron/Vite architecture

Do not upgrade Expo or React Native.

Do not enable React Native New Architecture.

Do not introduce incompatible native dependencies.

Do not replace the existing database, ORM, state-management, or synchronization systems.

## 0.3 Strict engineering rules

- No TypeScript `any`.
- No `@ts-ignore`.
- No `eslint-disable`.
- No unnecessary type assertions.
- No hardcoded UI colors.
- No hardcoded user-facing strings.
- Use existing design tokens.
- Use existing i18n infrastructure.
- Support `fa-IR`, `fa-AF`, and `en`.
- Preserve RTL and logical CSS properties.
- No arbitrary new design systems.
- No duplicated components when shared components exist.
- Keep functions at or below 20 lines where practical and consistent with existing conventions.
- Avoid unnecessary abstractions.
- No silent error swallowing.
- No fake success states.
- No fake database responses presented as production integration tests.
- No skipped tests to obtain a green report.
- No weakening assertions to hide defects.

## 0.4 Database and production safety

ABSOLUTE RULES:

- Never modify the production database.
- Never run DDL against production.
- Never delete production records.
- Never use production customer, financial, or business data as test fixtures.
- Never execute destructive production migrations.
- Never modify production environment variables.
- Never expose secrets or credentials.
- Never use `.env` files as a testing shortcut.
- Never deploy.
- Never commit or push changes.

Database migrations, if genuinely required, must be delivered as:

- `docs/*-migration.sql`
- `docs/VERIFY-*.sql`

Real PostgreSQL tests must use isolated test databases and follow the existing `*.pg.test.ts` conventions.

Any test requiring a destructive operation must be isolated to a disposable test database.

If production credentials or production connections are detected, do not execute destructive or mutating tests.

## 0.5 Execution philosophy

Do not stop after discovering defects.

For each defect:

1. Reproduce it.
2. Identify the actual root cause.
3. Trace the relevant source code.
4. Repair the existing implementation.
5. Add a regression test.
6. Execute the relevant tests.
7. Verify neighboring functionality.
8. Record the evidence.

If a defect cannot safely be fixed without an owner decision, record `NEEDS_OWNER_DECISION` and continue with independent work.

Never fabricate a completed task.

---

# 1. PHASE ONE — COMPLETE REPOSITORY DISCOVERY

Before writing or changing tests, inspect the entire repository.

Start with:

- Repository root structure.
- Workspace configuration.
- Package manifests.
- Existing test configuration.
- CI workflows.
- Application entry points.
- Route registries.
- Navigation registries.
- Industry registries.
- Capability registries.
- Permission registries.
- API route definitions.
- Database schemas.
- Existing migrations.
- Offline storage.
- Sync infrastructure.
- Existing E2E suites.

Use CLI-first inspection.

Useful commands include:

`tree`
`rg`
`find`
`git status`
`git log`
`pnpm -r list`
`pnpm --filter <package> ...`

Do not assume a file exists because a previous report mentioned it.

Inspect actual source code.

## 1.1 Discover all 67 industries

Find the authoritative industry registry.

Extract every industry using its real source identifier.

For each industry, determine:

- Industry ID.
- Industry name.
- Industry category.
- Industry configuration.
- Enabled capabilities.
- Disabled capabilities.
- Conditional capabilities.
- Required onboarding fields.
- Optional onboarding fields.
- Relevant operational workflows.
- Navigation visibility.
- Page access.
- Permission requirements.
- Industry-specific components.
- Industry-specific validations.
- API dependencies.
- Database dependencies.

Do not invent missing industries.

If fewer or more than 67 are found, investigate the discrepancy.

Never manufacture registry entries just to reach 67.

Create:

`docs/qa/INDUSTRY-INVENTORY.md`

Include all discovered industry IDs and their actual implementation status.

## 1.2 Discover the actual navigation system

Inspect the complete navigation implementation.

Extract:

- Main navigation groups.
- Main tabs.
- Nested tabs.
- Subtabs.
- Child routes.
- Dynamic routes.
- Protected routes.
- Role-specific routes.
- Industry-specific routes.
- Conditional navigation.
- Hidden navigation.
- Dialogs.
- Drawers.
- Menus.
- Contextual actions.
- Page-level actions.

For every navigation item, identify:

- Source file.
- Route.
- Component.
- Permission guard.
- Industry condition.
- Backend dependency.
- Whether it is implemented.
- Whether it is reachable.

Create:

`docs/qa/ROUTE-NAVIGATION-INVENTORY.md`

Every discovered route must be classified as one of:

- IMPLEMENTED
- PARTIAL
- PLANNED
- DISABLED
- UNREACHABLE
- BROKEN
- NEEDS_OWNER_DECISION

A route existing in the registry does not prove the corresponding page works.

A component rendering does not prove its operations work.

## 1.3 Discover the actual capability system

Find the authoritative capability definitions.

Map every capability to:

- Industries.
- UI components.
- Routes.
- API endpoints.
- Database tables.
- Permissions.
- Business workflows.
- Existing tests.

Create:

`docs/qa/CAPABILITY-MATRIX.md`

Distinguish carefully between:

- Available.
- Partially implemented.
- Planned.
- Missing.
- Broken.
- Unverified.

Never interpret `Planned` as `Available`.

## 1.4 Discover onboarding and workspace lifecycle

Trace the actual user journey:

Registration → Authentication → Workspace Creation → Industry Selection → Onboarding → Business Configuration → Dashboard.

Verify:

- New account with no workspace.
- New account with incomplete onboarding.
- Existing account with an active workspace.
- Multiple workspaces.
- Workspace switching.
- Session restoration.
- Logout.
- Expired sessions.
- Failed workspace creation.
- Failed onboarding persistence.
- User reopening the application.
- Trial activation.
- Trial expiration.
- Billing access.
- Offline licensing where implemented.

Investigate the previously reported zero-workspace routing issue.

A user with no required workspace must never silently enter an operational dashboard.

Verify server-side state and client-side routing independently.

---

# 2. PHASE TWO — RECONSTRUCT ALL 67 INDUSTRY WORKFLOWS

This phase is mandatory.

Do not start with assumptions about what a grocery store, workshop, restaurant, manufacturer, or retailer should have.

First reconstruct what each industry actually implements.

Then compare it against the required business operations.

## 2.1 Industry workflow model

For each of the 67 industries, build a workflow map containing:

A. Identity and onboarding.

B. Business configuration.

C. Products, services, or operational resources.

D. Customers and suppliers.

E. Sales and service operations.

F. Purchasing and procurement.

G. Inventory and warehouse operations where applicable.

H. Cash and financial operations.

I. Accounting and financial reporting.

J. Employees and permissions where applicable.

K. Industry-specific operations.

L. Reporting and management.

M. Offline and synchronization behavior.

N. Billing and account lifecycle.

Do not force irrelevant modules onto an industry.

For example, a service-only business must not be forced to use inventory manufacturing workflows unless its actual configuration requires them.

## 2.2 Workflow classification

Each workflow must be classified:

- REQUIRED
- OPTIONAL
- CONDITIONAL
- NOT_APPLICABLE
- MISSING
- PARTIAL
- BROKEN

Explain why each workflow belongs to its industry.

## 2.3 Industry workflow evidence

For every industry, provide:

- Industry identifier.
- Workflow identifier.
- Actual source files.
- Relevant UI pages.
- Navigation entries.
- API endpoints.
- Database entities.
- Business rules.
- Required permissions.
- Existing tests.
- Missing tests.
- Expected result.
- Actual verification status.

Create:

`docs/qa/INDUSTRY-WORKFLOW-MATRIX.md`

Create a traceability relationship:

Industry → Capability → Route → Component → API → Database → Test → Evidence.

Every critical workflow must have an identifiable source-to-test relationship.

## 2.4 Shared versus industry-specific architecture

Verify that shared functionality actually uses shared business logic.

Examples:

- Customer management.
- Invoice creation.
- Financial posting.
- Payments.
- Inventory movements.
- Cash management.
- Accounting.
- Reporting.
- Authentication.
- Permissions.
- Sync.

Verify that industry-specific differences are implemented through existing configuration, capability, schema, and workflow mechanisms.

Do not introduce 67 copies of shared functionality.

If industry-specific logic is genuinely missing, implement it using the existing architecture.

---

# 3. PHASE THREE — COMPLETE UI AND UX AUDIT

Audit the actual UI across all discovered navigation layers.

Scope:

- Every reachable page.
- Every main tab.
- Every nested tab.
- Every subtab.
- Every major form.
- Every primary action.
- Every secondary action.
- Every modal.
- Every drawer.
- Every table.
- Every filter.
- Every search interaction.
- Every important empty state.
- Every error state.
- Every loading state.

## 3.1 Functional UI verification

For each interactive element, verify:

1. It is visible when expected.
2. It is hidden when unauthorized.
3. Its action is correctly wired.
4. Its validation works.
5. It submits the correct payload.
6. The server processes the operation.
7. The resulting state is correct.
8. The UI updates correctly.
9. Refreshing the page preserves expected state.
10. Errors are understandable and recoverable.

Do not accept buttons that only look functional.

Investigate:

- Dead buttons.
- Empty handlers.
- Placeholder links.
- Fake counters.
- Hardcoded KPI values.
- Mocked production data.
- Incorrect navigation.
- Incorrect active-tab state.
- Duplicate actions.
- Broken forms.
- Unreachable drawers.
- Missing permission checks.

## 3.2 UX quality requirements

Inspect the design of every page.

Required characteristics:

- Consistent page hierarchy.
- Compact professional layout.
- Clear primary actions.
- Appropriate information density.
- Predictable navigation.
- Correct RTL.
- Accessible labels.
- Consistent spacing.
- Design-token-only colors.
- Responsive layouts.
- Meaningful empty states.
- Clear validation messages.
- No unnecessary visual clutter.

Specific dashboard and page constraints:

- KPI cards must not consume excessive vertical space.
- Charts must not force users to scroll unnecessarily.
- Financial status sections must fit normal laptop viewports where practical.
- Avoid oversized headers.
- Avoid redundant section headings.
- Tables should prioritize operational information.
- Important actions should remain discoverable.
- Secondary information should not compete with primary operations.

Do not solve layout problems by simply shrinking all typography.

Preserve readability.

## 3.3 Responsive matrix

Validate actual layouts at representative viewport sizes:

- Mobile: 360 × 800
- Mobile: 390 × 844
- Tablet: 768 × 1024
- Laptop: 1366 × 768
- Desktop: 1920 × 1080

Use existing design conventions and test infrastructure.

Inspect:

- Horizontal overflow.
- Vertical overflow.
- Navigation collapse.
- Table usability.
- Dialog sizing.
- Form usability.
- RTL alignment.
- Touch target sizes.
- Sticky headers.
- Scrolling behavior.

## 3.4 Localization

Verify:

- `fa-IR`
- `fa-AF`
- `en`

Check:

- Missing translations.
- Incorrect fallback.
- RTL/LTR switching.
- Mixed-direction numbers.
- Currency formatting.
- Date formatting.
- Form validation.
- Navigation labels.
- Error messages.
- Dynamic content.

Repair actual issues in the existing i18n architecture.

---

# 4. PHASE FOUR — BUILD THE FULL E2E TEST STRATEGY

Use the existing test infrastructure first.

Do not create a second test framework if the repository already has an appropriate one.

Playwright should be used for Web browser E2E where compatible with the existing architecture.

Use existing Vitest/Jest or established alternatives for unit and integration tests.

Use actual PostgreSQL integration tests following existing `*.pg.test.ts` conventions.

## 4.1 Three-level testing architecture

### Level A — Shared Core

Test common business functionality once at the core level.

Examples:

- Authentication.
- Workspace isolation.
- Customer management.
- Product management.
- Invoice lifecycle.
- Payments.
- Inventory movements.
- Accounting.
- Cash management.
- Permissions.
- Sync.
- Backup.

### Level B — Industry-Specific

Test each industry's actual unique functionality.

Examples:

- Product variants for clothing.
- Vehicle service records for automotive repair, if implemented.
- Production orders for manufacturing.
- Table/order workflows for restaurants, if implemented.
- Expiry management for relevant retail businesses.

Only test industry functionality supported by actual source or explicitly approved requirements.

### Level C — Industry Composition

Verify that the shared core and industry-specific capabilities work together in each real industry configuration.

For each of the 67 industries:

- Load its real configuration.
- Create an isolated workspace.
- Complete the actual onboarding flow.
- Verify its navigation.
- Verify enabled capabilities.
- Verify disabled capabilities.
- Execute its required business workflows.
- Verify financial consequences.
- Verify persistence.
- Verify permissions.
- Verify platform compatibility.

Shared tests do not replace the required 67-industry composition tests.

## 4.2 E2E user journey

Build realistic end-to-end scenarios.

The standard journey should include:

1. Open application.
2. Register a new test account.
3. Authenticate.
4. Create a workspace.
5. Select an industry.
6. Complete onboarding.
7. Configure business settings.
8. Enter dashboard.
9. Inspect industry-specific navigation.
10. Create customers or clients.
11. Create products or services where applicable.
12. Create suppliers where applicable.
13. Perform purchasing where applicable.
14. Receive inventory where applicable.
15. Perform industry-specific operations.
16. Create sales or service transactions.
17. Process full and partial payments.
18. Verify cash movement.
19. Verify inventory changes.
20. Verify accounting entries.
21. Verify customer and supplier balances.
22. Verify reporting.
23. Verify audit history.
24. Refresh the application.
25. Verify persisted state.
26. Verify role restrictions.
27. Verify workspace isolation.
28. Verify offline behavior where supported.
29. Reconnect and verify synchronization.
30. Verify final business consistency.

Each industry must have its own relevant workflow composition.

Do not blindly run inventory scenarios for businesses that do not use inventory.

## 4.3 Test isolation

Every E2E run must have:

- Unique test identity.
- Isolated workspace.
- Isolated test records.
- Deterministic setup.
- Deterministic cleanup.
- Reproducible identifiers.
- Independent test results.

Never share mutable fixtures between unrelated industries.

Do not use real customer data.

Do not let parallel workers share the same mutable workspace.

Parallelize only when isolation is guaranteed.

---

# 5. PHASE FIVE — API AND DATABASE INTEGRATION

Browser tests alone are insufficient.

Every critical workflow must be verified against actual backend behavior.

## 5.1 API verification

Inspect and test:

- Request validation.
- Response schemas.
- Authentication.
- Authorization.
- Tenant context.
- Workspace scoping.
- Idempotency.
- Error handling.
- Pagination.
- Filtering.
- Concurrency.
- Transaction boundaries.
- Data persistence.

A successful HTTP response does not prove business correctness.

Validate the actual resulting state.

## 5.2 PostgreSQL verification

For every important business operation, verify:

- Correct inserts.
- Correct updates.
- Correct relationships.
- Correct tenant ownership.
- Correct transaction behavior.
- Correct rollback.
- Correct uniqueness constraints.
- Correct foreign keys.
- Correct indexes where relevant.
- Correct RLS behavior.
- Correct migration compatibility.

Use real PostgreSQL tests.

Do not substitute SQLite for PostgreSQL behavior when PostgreSQL-specific functionality is being verified.

Use Supabase-compatible isolated test infrastructure where necessary.

## 5.3 Financial invariants

Financial correctness is a release-critical requirement.

Verify:

`Total Debits = Total Credits`

Verify accounting equation:

`Assets = Liabilities + Equity`

Test:

- Cash sales.
- Credit sales.
- Partial payments.
- Multiple payments.
- Refunds.
- Purchase transactions.
- Supplier liabilities.
- Customer receivables.
- Discounts.
- Taxes where implemented.
- Currency conversions.
- Currency rounding.
- Journal posting.
- Reversal transactions.
- Duplicate transaction protection.
- Concurrent operations.

Verify that all financial state changes are atomic.

Never allow a successful invoice to exist without its required financial consequences.

Never allow a financial transaction to be posted twice because of retries.

Verify historical financial records are not silently overwritten.

## 5.4 Inventory invariants

Verify:

- Opening stock.
- Purchases.
- Sales.
- Returns.
- Transfers.
- Adjustments.
- Reservations where implemented.
- Stock valuation.
- Cost calculations.
- Negative stock policy.
- Concurrent sales.
- Warehouse scoping.
- Variant-level stock.
- Batch or expiry handling where implemented.

Validate the actual costing method implemented by the project.

Do not silently change AVCO or any other established costing behavior.

## 5.5 Tenant isolation

This is a mandatory security gate.

Test at least:

- User A accessing Workspace A.
- User A attempting to access Workspace B.
- User B accessing Workspace B.
- Cross-tenant object IDs.
- Cross-tenant API requests.
- Cross-tenant file access.
- Cross-tenant financial records.
- Cross-tenant reports.
- Cross-tenant background jobs.
- Cross-tenant sync.
- Role escalation attempts.

Verify application guards and PostgreSQL RLS independently.

A frontend-hidden element is not an authorization mechanism.

Any confirmed cross-tenant data exposure is a critical failure.

---

# 6. PHASE SIX — OFFLINE-FIRST AND SYNCHRONIZATION QA

This is one of Hisabche's most important architectural differentiators.

Do not implement another synchronization engine.

Audit and test the existing:

- `packages/local-engine`
- Existing outbox.
- Existing sync services.
- Existing sync routes.
- Existing local database.
- Existing conflict resolution.
- Existing realtime notifications.
- Existing cursor and version handling.

The existing architecture is authoritative.

## 6.1 Offline scenarios

Test:

1. Initial online login.
2. Local database hydration.
3. Offline transition.
4. Reading local records.
5. Creating customers offline.
6. Creating invoices offline.
7. Recording payments offline where supported.
8. Updating permitted local records.
9. Closing the application.
10. Reopening the application offline.
11. Preserving local state.
12. Reconnecting.
13. Uploading outbox operations.
14. Receiving server changes.
15. Resolving conflicts.
16. Verifying final server state.
17. Verifying final local state.

## 6.2 Sync invariants

Verify:

- Idempotent push.
- Idempotent pull.
- Cursor correctness.
- Version correctness.
- No duplicate records.
- No lost operations.
- No stale overwrite of newer accounting data.
- No unauthorized cross-workspace sync.
- No full-dataset download on every login.
- Correct retry behavior.
- Correct conflict classification.
- Correct conflict resolution.
- Correct temporary invoice numbering.
- Correct final server invoice numbering.
- Correct outbox acknowledgment.

Preserve the established local-first architecture.

The UI must continue using the local database as the operational source where the existing architecture requires it.

Do not introduce Redis.

Do not introduce a second sync engine.

Do not introduce polling as a replacement for the existing Supabase notification architecture.

Do not delete server destination data during local cleanup or garbage collection.

## 6.3 Multi-device verification

Test:

- Device A online.
- Device A offline.
- Device B online.
- Simultaneous edits.
- Reconnection.
- Duplicate retries.
- Conflict review.
- Owner approval.
- Conflict rejection.
- Final consistency.

Verify that financial records remain consistent across devices.

---

# 7. PHASE SEVEN — ANDROID QA

Test the actual existing Android application.

Respect the existing Expo SDK 51 and React Native 0.74 architecture.

Do not upgrade either.

Verify:

- Authentication.
- Workspace onboarding.
- Industry configuration.
- Navigation.
- Industry pages.
- Forms.
- Tables.
- Touch interactions.
- Local database.
- Offline operation.
- Synchronization.
- Session persistence.
- Permissions.
- RTL.
- Localization.
- Error handling.
- Application restart.
- Background/foreground transitions.

Test on representative Android environments where available.

Include low-resource device conditions.

Use the Redmi 9-class target as a performance and usability reference.

Investigate:

- Native module errors.
- SQLite initialization.
- Database constructor issues.
- WebView compatibility where applicable.
- Memory pressure.
- Application crashes.
- Keyboard overlap.
- Slow rendering.
- Offline persistence failures.

If a workflow uses WebView, verify the actual bridge and platform interactions rather than assuming desktop browser behavior proves Android compatibility.

---

# 8. PHASE EIGHT — WINDOWS / ELECTRON QA

Test the actual Electron application.

Verify:

- Application startup.
- Authentication.
- Session handling.
- IPC.
- API request headers.
- Large response headers where relevant.
- Local database.
- Offline behavior.
- Sync.
- Navigation.
- Window lifecycle.
- File access.
- Backup and restore.
- Permissions.
- Application restart.
- Crash recovery.
- Error recovery.

Investigate previously reported desktop authentication and session issues.

Verify Electron main-process and renderer-process boundaries.

Do not bypass security restrictions to make tests pass.

Verify that the desktop application uses the same business workflows and shared contracts as the other platforms.

Do not introduce a separate financial implementation for desktop.

---

# 9. PHASE NINE — SECURITY, RELIABILITY AND CONCURRENCY

Perform a full regression audit of critical system behavior.

Test:

- Authentication expiration.
- Unauthorized access.
- Role changes.
- Workspace switching.
- Concurrent transactions.
- Duplicate requests.
- Request retries.
- Network interruption.
- Database failures.
- API timeouts.
- Partial failures.
- Transaction rollback.
- File uploads.
- Input validation.
- Permission changes during active sessions.

Verify:

- No sensitive data in logs.
- No secret exposure.
- No unauthorized file access.
- No tenant leakage.
- No financial duplication.
- No silent data loss.

Concurrency tests must use isolated test infrastructure.

Do not perform load testing against production.

---

# 10. PHASE TEN — BILLING, TRIAL AND BUSINESS LIFECYCLE

Verify the existing self-service lifecycle implementation.

Inspect actual source before assuming functionality exists.

Test:

- New registration.
- Automatic trial activation.
- Configurable trial duration.
- Trial feature access.
- Trial countdown.
- Trial expiration.
- Expiration modal.
- Billing access.
- Payment request creation.
- Admin approval.
- Verified payment activation where implemented.
- Plan activation.
- Offline license generation where implemented.
- License persistence.
- Application restart.
- Expired account restrictions.
- Backup export.
- Signout.
- Account lifecycle transitions.

Ensure that expired users cannot access restricted operational features while retaining permitted account and billing functionality.

Never implement a fake payment gateway.

Never simulate successful external payment verification as a real successful payment.

Use explicit test adapters only where the existing architecture provides safe testing boundaries.

---

# 11. PHASE ELEVEN — AUTOMATED REPAIR

This mission uses FULL + REPAIR mode.

You are authorized to repair defects directly in the existing source code.

Do not stop at writing recommendations.

For every issue:

1. Reproduce.
2. Diagnose.
3. Identify root cause.
4. Locate the responsible source.
5. Repair.
6. Add regression coverage.
7. Run relevant tests.
8. Run neighboring regression tests.
9. Record evidence.

## Repair priorities

### P0 — Critical

- Cross-tenant data access.
- Financial corruption.
- Data loss.
- Unauthorized financial operations.
- Broken authentication.
- Duplicate financial posting.
- Destructive synchronization behavior.

### P1 — High

- Broken onboarding.
- Broken critical workflows.
- Incorrect inventory.
- Incorrect accounting.
- Broken offline persistence.
- Failed synchronization.
- Missing essential industry capabilities.

### P2 — Medium

- Broken secondary operations.
- Incorrect permissions.
- Reporting errors.
- Broken navigation.
- Incomplete industry configuration.
- Responsive layout failures.

### P3 — Quality

- UI inconsistencies.
- Accessibility issues.
- Localization defects.
- Noncritical visual problems.
- Performance improvements.

Fix critical defects first.

Do not postpone a P0 issue merely because other work is easier.

## Repair restrictions

- Preserve existing architecture.
- Preserve API contracts unless a justified compatibility repair is necessary.
- Preserve financial history.
- Preserve existing data.
- Do not silently alter business rules.
- Do not delete functionality to pass tests.
- Do not replace real integrations with mocks.
- Do not weaken test assertions.
- Do not hide failing tests.
- Do not mark unsupported workflows as implemented.

If a requested feature is absent, determine whether it is genuinely required by the approved product specification before implementing it.

---

# 12. PHASE TWELVE — TEST AUTOMATION AND REGRESSION INFRASTRUCTURE

Build or improve the existing test infrastructure.

The objective is to make the verification repeatable.

## 12.1 Test architecture

Use the repository's existing conventions.

Provide reusable test utilities for:

- Test authentication.
- Test workspace creation.
- Industry fixture creation.
- Test cleanup.
- API clients.
- Database verification.
- Browser setup.
- Platform setup.
- Financial assertions.
- Tenant isolation assertions.
- Offline simulation.

Do not duplicate business logic inside test helpers.

Test helpers must arrange and verify scenarios, not replace application behavior.

## 12.2 Industry test runner

Implement a data-driven runner using the real industry registry.

It must:

1. Discover all real industries.
2. Validate registry integrity.
3. Load the correct configuration.
4. Create isolated test contexts.
5. Execute the applicable workflow suites.
6. Verify results.
7. Store evidence.
8. Generate a report.
9. Exit with a failing status when critical acceptance conditions fail.

Never hardcode 67 fabricated industry entries.

If the real registry contains 67 industries, the runner must discover all 67.

If the registry changes, the runner must adapt automatically.

## 12.3 Test classification

Every test must have:

- Unique test ID.
- Industry ID when applicable.
- Workflow ID.
- Platform.
- Test level.
- Requirement reference.
- Source references.
- Expected behavior.
- Actual result.
- Execution status.

Supported statuses:

- PASS
- FAIL
- BLOCKED
- NOT_IMPLEMENTED
- NOT_APPLICABLE
- NOT_RUN

A skipped or unexecuted test cannot be marked PASS.

## 12.4 Regression protection

Every fixed defect must have a regression test.

Every critical financial and tenant invariant must be continuously protected.

Avoid tests that pass only because they mock the system under test.

Use mocks for isolated unit testing, not as substitutes for required real integration verification.

---

# 13. PHASE THIRTEEN — PERFORMANCE AND USABILITY

Validate performance without modifying production.

Inspect:

- Initial application loading.
- Dashboard loading.
- Navigation transitions.
- Large tables.
- Search.
- Filtering.
- Pagination.
- Invoice creation.
- Inventory operations.
- Local database reads.
- Sync throughput.
- Memory consumption.
- Rendering performance.

Respect the existing performance goals:

- Mobile Lighthouse target: 90+
- Dashboard mobile target: 85+
- Desktop target: 90+
- Low-resource Android usability.

These are targets, not assumed results.

Record actual scores and measurement conditions.

Investigate performance on a Redmi 9-class environment.

Do not introduce caching systems or infrastructure solely to improve benchmark scores without architectural justification.

Do not use fake data to make the dashboard appear faster.

---

# 14. PHASE FOURTEEN — EXECUTION ORDER

Execute the mission in this order.

## Stage 1 — Repository Baseline

- Inspect repository.
- Inspect git status.
- Identify existing changes.
- Identify existing tests.
- Identify current build health.
- Identify existing architecture.
- Establish safe testing environments.

Do not overwrite unrelated user changes.

## Stage 2 — Discovery

- Discover 67 industries.
- Discover all routes.
- Discover navigation.
- Discover capabilities.
- Discover database dependencies.
- Discover permissions.
- Discover actual workflows.

Produce initial inventory artifacts.

## Stage 3 — Baseline Verification

Run existing:

- TypeScript checks.
- Lint.
- Unit tests.
- Integration tests.
- Existing E2E tests.
- Build checks.

Record existing failures separately from newly introduced failures.

## Stage 4 — Critical Defect Repair

Repair P0 and P1 issues.

Add regression tests immediately.

## Stage 5 — Shared Core Verification

Verify shared workflows across actual services and database.

## Stage 6 — 67 Industry Verification

Execute every applicable industry workflow.

Do not mark an industry complete until its required scenarios have actually run.

## Stage 7 — Web E2E

Complete browser journeys and UI verification.

## Stage 8 — Android E2E

Run actual platform tests.

## Stage 9 — Windows E2E

Run actual Electron platform tests.

## Stage 10 — Offline / Sync / Financial / Security

Execute cross-platform critical scenarios.

## Stage 11 — Regression

Run the complete affected test suites again.

## Stage 12 — Final Acceptance

Generate evidence-based reports.

If a stage cannot run because of an environmental dependency, record the exact blocker and continue with independent stages.

Do not fabricate results.

---

# 15. REQUIRED DOCUMENTATION AND ARTIFACTS

Maintain:

`PROGRESS.md`

Update it continuously.

It must contain:

- Current phase.
- Completed work.
- Remaining work.
- Discovered issues.
- Repaired issues.
- Test execution status.
- Current blockers.
- Next action.
- Verification evidence.

Create or update:

`docs/qa/INDUSTRY-INVENTORY.md`

`docs/qa/ROUTE-NAVIGATION-INVENTORY.md`

`docs/qa/CAPABILITY-MATRIX.md`

`docs/qa/INDUSTRY-WORKFLOW-MATRIX.md`

`docs/qa/WORKFLOW-TRACEABILITY.md`

`docs/qa/TEST-STRATEGY.md`

`docs/qa/PLATFORM-COMPATIBILITY.md`

`docs/qa/SECURITY-VERIFICATION.md`

`docs/qa/FINANCIAL-INVARIANTS.md`

`docs/qa/OFFLINE-SYNC-VERIFICATION.md`

`docs/qa/UX-RESPONSIVE-AUDIT.md`

`docs/qa/FINAL-ACCEPTANCE-REPORT.md`

`docs/qa/DEFECT-REGISTER.md`

Create actual test files in the repository's established test directories.

Create machine-readable test reports using the existing infrastructure where possible.

Store screenshots, traces, and other evidence using existing test artifact conventions.

Do not create a parallel documentation or testing hierarchy if equivalent authoritative files already exist. Update existing files where appropriate.

---

# 16. ACCEPTANCE CRITERIA

The mission is complete only when all applicable conditions are verified.

## A. Industry coverage

- All 67 industries are discovered from the authoritative source.
- Each industry has a documented configuration.
- Each industry has an actual workflow map.
- Every required capability is mapped.
- Every industry-specific route is verified.
- Missing and planned functionality is explicitly identified.
- No unsupported industry is falsely marked complete.

## B. Navigation coverage

- All discovered main tabs are verified.
- All discovered subtabs are verified.
- All required nested routes are verified.
- All important actions are tested.
- No critical route is unreachable.
- Unauthorized routes are protected.

## C. Workflow coverage

- Registration and onboarding work.
- Workspace lifecycle works.
- Industry configuration works.
- Applicable business operations work.
- Financial consequences are correct.
- Reporting is consistent.
- Data persists correctly.

## D. Database and security

- Real PostgreSQL integration tests pass.
- Financial invariants pass.
- Tenant isolation tests pass.
- No unauthorized access is possible in tested scenarios.
- Transaction rollback is correct.
- No duplicate financial posting occurs.

## E. Offline and sync

- Offline workflows work where supported.
- Local persistence works.
- Outbox behavior is correct.
- Synchronization is idempotent.
- Conflict handling works.
- No data loss is detected.
- Server and local state reconcile correctly.

## F. Platform coverage

- Web workflows pass.
- Android workflows pass.
- Windows workflows pass.
- Platform-specific limitations are explicitly documented.
- No platform is declared PASS based on another platform's tests.

## G. Quality

- TypeScript checks pass for affected packages.
- Lint passes for affected packages.
- Relevant unit and integration tests pass.
- Required E2E suites pass.
- Builds succeed.
- No new critical regressions are introduced.

## H. Evidence

Every PASS must be supported by an actual execution result.

Every FAIL must have a reproducible defect record.

Every BLOCKED must identify the environmental dependency.

Every NOT_IMPLEMENTED must identify the missing implementation.

A documentation-only assertion is not evidence.

---

# 17. FINAL REPORT FORMAT

At completion, generate a concise executive report and detailed technical evidence.

The executive report must contain:

## 1. Overall status

- Mission status.
- Total industries discovered.
- Total industries fully verified.
- Total industries partially verified.
- Total industries blocked.
- Total industries with missing implementation.

## 2. Platform results

| Platform | Tests executed | Passed | Failed | Blocked |
| -------- | -------------: | -----: | -----: | ------: |
| Web      |         Actual | Actual | Actual |  Actual |
| Android  |         Actual | Actual | Actual |  Actual |
| Windows  |         Actual | Actual | Actual |  Actual |

## 3. Industry results

Provide a complete 67-industry table with:

- Industry ID.
- Industry name.
- Onboarding.
- Navigation.
- Core workflow.
- Industry workflow.
- API/Database.
- Financial.
- Offline/Sync.
- Web.
- Android.
- Windows.
- Final status.

## 4. Defect statistics

- Total defects discovered.
- P0 defects.
- P1 defects.
- P2 defects.
- P3 defects.
- Defects repaired.
- Defects remaining.
- Owner decisions required.

## 5. Financial verification

Report actual test results for:

- Debit/credit balancing.
- Inventory valuation.
- Customer balances.
- Supplier balances.
- Payment handling.
- Refund handling.
- Concurrent operations.
- Idempotency.

## 6. Security verification

Report actual tenant isolation and authorization test outcomes.

## 7. Offline and synchronization

Report actual device and database verification results.

## 8. Performance

Report actual benchmark results and measurement environments.

## 9. Evidence

Link to:

- Test reports.
- Playwright reports.
- Screenshots.
- Traces.
- PostgreSQL test results.
- Regression tests.
- Defect records.

## 10. Remaining work

List every unresolved issue with:

- Severity.
- Affected industry.
- Affected platform.
- Source location.
- Reason unresolved.
- Required owner decision where applicable.

---

# 18. RUN-TO-COMPLETION DIRECTIVE

This is an autonomous execution assignment.

Do not finish after producing an audit document.

Do not stop after discovering the first defect.

Do not ask for permission for ordinary, safe, reversible code repairs within the existing architecture.

Do not ask the owner to manually provide information that can be discovered from the repository.

Do not wait for approval between independent phases.

If an external service is unavailable, continue with all locally executable tests.

If Android hardware is unavailable, use the existing compatible emulator or test environment where possible and clearly distinguish emulator evidence from physical-device evidence.

If Windows runtime testing is unavailable, execute all available static and automated checks and mark the remaining runtime tests BLOCKED.

If production-only dependencies prevent safe verification, do not touch production. Create an explicit isolated verification requirement.

If a feature is absent, do not create fake functionality to pass the test.

Use `NEEDS_OWNER_DECISION` only when a genuine product, financial, legal, or architectural decision cannot be safely inferred.

Maintain `PROGRESS.md` after every meaningful phase.

Preserve user changes.

Do not commit.

Do not push.

Do not deploy.

Do not modify production databases.

Continue until all safely executable work is complete.

---

# FINAL COMMAND

Start by inspecting the repository and its actual source code.

Establish the baseline.

Discover all 67 industries, every real navigation layer, every capability, and every actual business workflow.

Build the source-to-test traceability matrix.

Then execute the full QA mission.

Repair defects directly.

Write regression tests.

Validate real API and PostgreSQL behavior.

Run Web, Android, and Windows verification.

Prove financial integrity, tenant isolation, offline persistence, and synchronization correctness.

Generate the final evidence-based acceptance report.

**Do not optimize for a green test report. Optimize for a correct product.**

**Do not claim 67/67 unless all 67 industries have actually passed their applicable acceptance tests.**

**Do not claim Full Platform QA unless Web, Android, and Windows have independently produced execution evidence.**

**Do not claim production readiness while critical business, security, financial, or data-integrity defects remain unresolved.**

The final deliverable is a repaired Hisabche product with reproducible proof of its actual operational correctness — not another audit that merely describes what should be done.
