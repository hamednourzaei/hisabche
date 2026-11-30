# HISABCHE — 67-INDUSTRY COMPLETE EXPERIENCE, ROUTE, UI & CORE ISOLATION AUDIT

## Mission

Perform a source-code-driven, evidence-based, exhaustive audit of all 67 supported industries in Hisabche.

The objective is to prove that every industry receives a complete, coherent, industry-appropriate product experience, while preventing irrelevant functionality, terminology, UI elements, routes, actions, business rules, and operational modules from appearing in industries that do not need them.

This is NOT a documentation-only task.
This is NOT a UI redesign based on assumptions.
This is NOT permission to create a parallel architecture.
This is NOT permission to mark unverified items as PASS.

Inspect the existing implementation, identify actual defects, fix them using the existing architecture, and execute the strongest possible automated and integration tests.

The final result must be supported by source-code references, test evidence, runtime observations, and explicit PASS / FAIL / BLOCKED statuses.

---

# 1. NON-NEGOTIABLE RULES

1. Inspect the actual repository before making any assumptions.
2. The existing source code is the source of truth.
3. Discover the existing 67-industry registry and use it as the authoritative industry list.
4. Do not create a second industry registry, navigation system, capability engine, onboarding engine, or business-rule engine.
5. Reuse existing:
   - Industry registry
   - Industry configuration
   - Capability definitions
   - Route definitions
   - Navigation configuration
   - UI components
   - Permission system
   - Workspace configuration
   - Onboarding implementation
   - Backend services
   - Database schemas
   - Local/offline engine
   - Existing test infrastructure
6. Do not solve industry isolation by simply renaming labels.
7. Do not solve industry isolation by hiding buttons while leaving their routes, API operations, or backend capabilities accessible.
8. Do not add generic fallback behavior that silently exposes unrelated features.
9. Do not fabricate industry-specific requirements. Derive requirements from existing product definitions, implemented business rules, domain models, existing documentation, and verified product behavior.
10. Where the intended behavior cannot be established, mark it `NEEDS_OWNER_DECISION`.
11. Do not remove a shared feature merely because one industry does not need it. Determine whether it is:
    - Globally shared
    - Industry-specific
    - Optional
    - Conditional
    - Permission-dependent
    - Legally or operationally required
12. No hardcoded industry names, labels, colors, or business rules in new implementations when the existing configuration/i18n/token architecture should be used.
13. Preserve strict TypeScript. No `any`, `@ts-ignore`, `eslint-disable`, or unsafe shortcuts.
14. Preserve Persian/Dari/English localization, RTL, logical CSS, design tokens, accessibility, and existing shared UI standards.
15. Do not upgrade Expo SDK or React Native. Do not enable New Architecture.
16. Do not introduce Redis, Prisma, a parallel sync engine, or duplicate accounting/inventory/business cores.
17. Do not read, expose, or modify `.env` files or secrets.
18. Never access or mutate production data. No production DDL, migration execution, destructive operations, or live payment/email actions.
19. No commit, push, release, or deployment.
20. Never claim that a test passed unless it was actually executed and its output was inspected.

If the existing architecture does not support a required distinction, document the exact architectural limitation and propose the smallest compatible correction. Do not invent a new architecture.

---

# 2. PHASE ZERO — REPOSITORY DISCOVERY

Before editing anything, inspect:

- Monorepo structure
- Application entry points
- Route definitions
- Middleware and route guards
- Industry registry and all 67 industry keys
- Industry configuration and capability mappings
- Onboarding forms and state transitions
- Navigation definitions
- Dashboard composition
- Shared and industry-specific components
- Button/action implementations
- Form schemas and validation
- API routes and service layer
- Database models and migrations
- Permission and role definitions
- Offline/local database behavior
- Sync behavior
- Localization dictionaries
- Existing unit, integration, E2E, and PostgreSQL tests
- Existing industry-specific documentation

Use repository-native CLI tools such as:

- `tree`
- `rg`
- package scripts
- TypeScript checks
- ESLint
- existing test runners

Do not trust previous audit reports without verifying the actual source code.

Create a source-of-truth inventory containing all 67 industry keys and their actual configuration references.

Verify that the registry contains exactly 67 valid, unique, supported industry identifiers.

If the count differs, investigate before proceeding.

---

# 3. BUILD THE COMPLETE INDUSTRY EXPERIENCE INVENTORY

For EACH of the 67 industries, discover and map the following layers.

## A. Registration and onboarding

Inspect:

- Registration entry point
- Registration fields
- Required account information
- Authentication and verification
- Industry selection
- Industry-specific onboarding steps
- Conditional fields
- Required fields
- Optional fields
- Validation rules
- Default values
- Business profile configuration
- Workspace creation
- Workspace persistence
- Reload and resume behavior
- Back/forward navigation
- Completion and dashboard redirect
- Empty-workspace behavior
- Error and recovery states

Prove that industry selection persists correctly across:

- Browser reload
- Session restoration
- Logout/login
- Device changes where supported
- Offline/online transitions where supported

A successful generic onboarding flow is NOT sufficient evidence of industry-specific onboarding.

For each industry, identify which fields and steps are genuinely relevant and why.

## B. Routes and pages

Discover every actual route available to each industry.

For every route, record:

- Route path
- Route identifier
- Owning module
- Industry applicability
- Required capabilities
- Required permissions
- Workspace constraints
- Navigation visibility
- Direct URL access behavior
- API dependencies
- Offline behavior
- Empty state
- Loading state
- Error state
- Unauthorized state

Check both navigation and direct URL access.

A route that is hidden in the sidebar but still accessible to an unrelated industry is an isolation defect unless it is intentionally a shared route.

Check nested routes, dynamic routes, modal routes, detail pages, tabs, and secondary navigation.

## C. UI inventory

Inspect every page and its complete UI tree.

For every industry, enumerate:

- Page titles
- Section titles
- Tabs
- Subtabs
- Navigation labels
- Sidebar items
- Breadcrumbs
- Cards
- KPI widgets
- Tables
- Table columns
- Filters
- Search fields
- Form fields
- Dropdown options
- Dialogs
- Drawers
- Modals
- Empty states
- Tooltips
- Context menus
- Status labels
- Badges
- Alerts
- Help text
- Onboarding hints
- Quick actions
- Keyboard actions
- Responsive navigation elements

Inspect actual rendered UI, not only component filenames.

Identify shared components that render different content depending on industry configuration.

For every industry, verify that unrelated industry-specific elements do not appear in its rendered experience.

## D. Buttons and actions

This section is mandatory.

Discover every visible and actionable control.

For every button/action, record:

- Exact visible label
- Component and source location
- Parent page and section
- Action identifier or handler
- Destination route, if applicable
- API/service operation
- Required capability
- Required permission
- Relevant industry set
- Disabled conditions
- Loading state
- Success behavior
- Failure behavior
- Offline behavior
- Data mutation behavior

Test:

1. The button appears only where appropriate.
2. The button label matches the industry context.
3. The action executes the correct operation.
4. The action does not call an unrelated service.
5. The action does not mutate another industry's data model.
6. The action respects permissions.
7. The action respects tenant/workspace isolation.
8. The action handles loading, success, and failure correctly.
9. The action behaves correctly offline where supported.
10. No placeholder or decorative button falsely appears functional.

Do not treat the presence of an `onClick` handler as proof that an action works.

Trace the action to its actual outcome.

---

# 4. INDUSTRY RELEVANCE AND CROSS-INDUSTRY LEAKAGE

This is the most important part of the audit.

For each of the 67 industries, construct a complete relevance matrix.

Classify every discovered feature as one of:

- `REQUIRED`
- `OPTIONAL`
- `CONDITIONAL`
- `SHARED`
- `NOT_APPLICABLE`
- `NEEDS_OWNER_DECISION`

Every classification must have evidence.

A feature must not be classified as `REQUIRED` or `NOT_APPLICABLE` merely because of its name.

Use existing business models, implemented workflows, capability configuration, domain logic, and product documentation to establish relevance.

## Examples of leakage to investigate

These are examples of possible defects, NOT assumptions about the final industry requirements.

- A mechanic-specific vehicle repair workflow appearing in a currency exchange workspace.
- Currency exchange-specific operations appearing in a mechanic workspace.
- Vehicle service fields appearing in unrelated retail forms.
- Medical appointment terminology appearing in a general warehouse workflow.
- Restaurant table management appearing in an industry that does not use table service.
- Construction project cost controls appearing in an unrelated service business.
- Unrelated inventory attributes appearing in service-only workflows.
- Unrelated industry-specific reports appearing in dashboards.
- A specialized button calling the wrong industry service.
- An unrelated status appearing in a table.
- A foreign industry-specific filter appearing in another industry's search.
- An irrelevant required form field blocking onboarding.
- An unrelated menu item appearing because a capability defaults to enabled.
- An industry-specific API route remaining accessible after its UI item is hidden.

Do not use these examples as a substitute for discovering the actual 67 industries.

## Negative isolation tests

For every industry A and every feature specifically restricted to industry B:

- Verify that the feature does not render in A.
- Verify that its navigation item does not render in A.
- Verify that its buttons/actions do not render in A.
- Verify that its industry-specific form fields do not render in A.
- Verify that its industry-specific validation does not affect A.
- Verify that its restricted route rejects or safely handles access from A.
- Verify that its API operation rejects unsupported industry usage where the business rule requires it.
- Verify that direct URL navigation cannot bypass the restriction.
- Verify that cached navigation or stale workspace state does not expose it.
- Verify that switching workspaces does not leak B's configuration into A.
- Verify that switching accounts does not retain stale industry state.

Shared features must remain available to industries for which they are valid.

Do not create false negatives by globally hiding legitimate shared capabilities.

---

# 5. INDUSTRY-SPECIFIC CAPABILITY AND CORE AUDIT

For every industry, trace each visible capability through the entire stack.

Use this chain:

`Industry Registry → Industry Configuration → Capability Resolution → Navigation → Route Guard → UI → Validation → API → Service → Database → Local Engine → Sync`

Not every feature requires every layer. Mark genuinely inapplicable layers as such.

Inspect existing cores, including where applicable:

- Authentication and account management
- Workspace and tenant isolation
- Customer management
- Supplier management
- Product and service catalog
- Inventory
- Warehouse
- Purchasing
- Sales
- Invoicing
- Payments
- Cash management
- Accounting
- General ledger
- Accounts receivable/payable
- Costing
- Profit and loss
- Tax
- Employees
- Payroll
- Attendance
- Permissions
- Reports
- Notifications
- File management
- Backup and restore
- Offline local storage
- Outbox and synchronization
- Audit logs
- Subscription and licensing

This is an inspection list, not permission to expose all modules to all industries.

For each industry, establish:

1. Which existing cores it actually needs.
2. Which capabilities activate those cores.
3. Which routes expose those capabilities.
4. Which UI components consume them.
5. Which services and database entities they use.
6. Which validations and business rules apply.
7. Which permissions control them.
8. Which operations work offline.
9. Which operations require connectivity.
10. Which capabilities must remain unavailable.

A capability must not be considered supported just because it exists in the codebase.

It must be correctly configured, reachable, authorized, and operational for that industry.

---

# 6. INDUSTRY-SPECIFIC TERMINOLOGY AND LOCALIZATION

Inspect every user-visible string in every industry.

Check:

- Page titles
- Section titles
- Navigation
- Tabs
- Buttons
- Form labels
- Placeholders
- Validation messages
- Notifications
- Status labels
- Report names
- Table headers
- Empty states
- Dialog titles
- Confirmation messages
- Tooltips
- Onboarding instructions

Identify:

- Incorrect terminology
- Generic terminology where a domain-specific term is required
- Industry-specific terminology leaking into unrelated industries
- Inconsistent terminology between pages
- Incorrect translations
- Missing translation keys
- Fallback keys exposed to users
- Hardcoded strings
- Incorrect RTL rendering
- Incorrect number, currency, date, and unit formatting

Validate all supported locales:

- `fa-IR`
- `fa-AF`
- `en`

Use existing i18n conventions.

Do not blindly replace a shared term with an industry-specific term if the shared term is already correct.

Create terminology mappings only through the existing localization/configuration architecture.

---

# 7. DASHBOARD AND NAVIGATION ISOLATION

For each industry, verify:

- Dashboard layout
- KPI cards
- Widgets
- Charts
- Quick actions
- Recent activity
- Alerts
- Reports
- Sidebar navigation
- Secondary navigation
- Navigation groups
- Search results
- Global command menus
- Contextual actions
- Saved views
- Filters
- Permissions

Verify that:

- Only applicable widgets appear.
- Every displayed KPI uses the correct business data.
- No irrelevant KPI is displayed with fake or zero-filled data.
- A widget is not visible when its required capability is absent.
- Navigation does not contain unrelated modules.
- A user cannot reach a restricted module through another navigation entry.
- Dashboard cards and quick actions lead to valid industry-appropriate destinations.

A visually different dashboard is not sufficient if the underlying capabilities are identical and incorrectly exposed.

---

# 8. FORMS, VALIDATION AND DATA MODEL ISOLATION

For every industry-specific form:

- Inspect its schema.
- Inspect required and optional fields.
- Inspect conditional fields.
- Inspect defaults.
- Inspect validation.
- Inspect server-side validation.
- Inspect persistence.
- Inspect edit/update behavior.
- Inspect offline behavior.
- Inspect serialization and deserialization.
- Inspect imports/exports where applicable.
- Inspect migration compatibility.

Verify that:

- A required field in one industry does not block another.
- A field from one industry is not accidentally persisted into another industry's model.
- An unsupported field cannot silently alter a business operation.
- Conditional validation follows the selected industry and actual configuration.
- Client and server validation agree.
- Existing data remains readable.
- Industry switching does not corrupt existing records.

Never weaken validation simply to make a test pass.

---

# 9. ROUTE, PERMISSION AND API SECURITY

For each industry-specific route and action, test:

- Correct industry
- Incorrect industry
- Missing capability
- Insufficient permission
- Unauthenticated user
- Wrong workspace
- Wrong tenant
- Stale session
- Direct URL access
- API direct access
- Offline access
- Workspace switching

Check server-side enforcement independently from UI visibility.

Do not trust frontend-only restrictions.

Do not introduce a new authorization framework.

Use the existing route guards, permissions, capability checks, and tenant isolation mechanisms.

Report any route or API endpoint that is exposed beyond its intended scope.

---

# 10. REAL USER JOURNEY — 67 INDUSTRIES

Execute the complete customer journey for every supported industry.

At minimum:

`Registration → Authentication → Industry Selection → Industry-Specific Onboarding → Workspace Creation → Initial Configuration → Dashboard → Core Operational Workflow → Transaction → Relevant Report`

The actual steps must follow the existing product implementation.

For each industry:

1. Create an isolated test account/workspace.
2. Select the exact industry.
3. Complete its onboarding using valid industry-appropriate data.
4. Reload and verify persisted state.
5. Confirm the correct workspace industry.
6. Confirm the correct navigation.
7. Visit every applicable route.
8. Inspect all tabs and nested pages.
9. Inspect all visible buttons and actions.
10. Execute critical operations.
11. Verify saved data.
12. Verify relevant reports.
13. Verify irrelevant modules are absent.
14. Attempt direct access to restricted routes.
15. Verify that another industry's configuration does not leak into the workspace.

Do not reuse one generic dataset for all 67 industries if it cannot validate their actual business rules.

Create industry-appropriate test fixtures from verified schemas and requirements.

Use disposable test data only.

Never use production customer records or production workspaces.

---

# 11. COMPLETE ROUTE AND UI AUTOMATION

Use the existing test framework and browser infrastructure.

Do not introduce a competing E2E framework without a documented technical necessity.

Build or extend a test matrix covering all 67 industries.

For each industry, capture:

- Registration result
- Onboarding result
- Workspace configuration
- Dashboard result
- Route inventory
- Navigation inventory
- UI inventory
- Button/action inventory
- Capability inventory
- Core operation results
- Relevant report results
- Forbidden-feature results
- Console errors
- Failed network/API requests
- Runtime exceptions
- Accessibility failures
- Responsive layout failures

Test at minimum:

- Desktop viewport
- Laptop viewport
- Mobile viewport
- RTL locales
- English locale

Inspect visual output and DOM/accessibility information.

Do not consider a page passed merely because it loaded.

Verify the actual content and behavior.

For all clickable controls, distinguish:

- Working action
- Disabled action with valid reason
- Intentionally non-interactive display
- Broken action
- Placeholder action

Broken and unexplained placeholder actions must fail the audit.

---

# 12. SHARED UI AND DESIGN SYSTEM CONSISTENCY

Verify that industry-specific experiences use the existing design system.

Inspect:

- Shared UI package usage
- Design tokens
- Typography
- Spacing
- Layout
- Responsive behavior
- RTL
- Focus states
- Keyboard navigation
- Accessibility labels
- Empty/loading/error states
- Modal and drawer behavior
- Table behavior
- Form behavior

Do not create separate copies of shared components for each industry unless an existing architecture explicitly requires it.

Industry differences should be expressed through existing configuration and composition mechanisms, not duplicated page implementations.

Do not redesign unrelated pages during this audit.

Fix only defects directly connected to industry isolation, completeness, or correctness.

---

# 13. OFFLINE AND SYNCHRONIZATION ISOLATION

For capabilities that support offline operation, verify:

- Industry configuration is available locally.
- Correct navigation is preserved offline.
- Unrelated capabilities do not appear after reconnecting.
- Local records remain associated with the correct workspace.
- Outbox operations use the correct business entity.
- Sync does not apply another industry's rules.
- Cached data does not leak between workspaces.
- Workspace switching does not reuse stale capability state.
- Repeated login does not overwrite newer local data.
- Unsupported offline operations show an accurate state.

Use the existing local-engine and sync architecture.

Do not create another synchronization system.

Do not delete server destination data.

Do not use production data for these tests.

---

# 14. INDUSTRY SWITCHING AND MULTI-WORKSPACE TESTS

Test the following scenarios:

A. User has only one workspace.

B. User has multiple workspaces of the same industry.

C. User has multiple workspaces of different industries.

D. User switches from a mechanic workspace to a currency exchange workspace.

E. User switches back to the original workspace.

F. User logs out and another user logs in on the same device.

G. User reloads a page after switching workspaces.

H. User switches while offline, then reconnects.

Verify that:

- The active industry is always resolved from the correct workspace.
- No previous industry's navigation remains.
- No previous industry's buttons remain.
- No previous industry's form state remains.
- No stale capability cache is reused.
- No previous industry's dashboard widgets remain.
- No cross-workspace data is displayed.
- No previous industry-specific action can be executed.
- Server authorization remains correct.

Do not assume that changing a frontend state variable is sufficient.

Trace the complete state transition.

---

# 15. DEFECT CLASSIFICATION AND IMPLEMENTATION

Classify findings as:

- `P0_SECURITY_OR_DATA_ISOLATION`
- `P1_BROKEN_CORE_WORKFLOW`
- `P1_CROSS_INDUSTRY_LEAKAGE`
- `P1_WRONG_BUSINESS_RULE`
- `P2_MISSING_INDUSTRY_CONFIGURATION`
- `P2_WRONG_TERMINOLOGY`
- `P2_BROKEN_UI_OR_ACTION`
- `P2_LOCALIZATION_OR_RTL`
- `P3_VISUAL_OR_POLISH`
- `NEEDS_OWNER_DECISION`

Fix verified defects using the smallest compatible changes.

For every fix:

1. Identify the root cause.
2. Identify the existing source of truth.
3. Explain why the defect occurred.
4. Implement the minimum safe correction.
5. Add a regression test.
6. Run the relevant test.
7. Run related tests to detect regressions.
8. Record source references and test evidence.

Do not make broad refactors to improve code style during this task.

Do not hide failures by changing expected results.

Do not remove legitimate functionality to make the isolation tests pass.

---

# 16. REQUIRED TEST MATRIX

Produce a machine-readable matrix for all 67 industries.

Each industry must have an independent record.

Required dimensions:

| Dimension          | Required evidence                       |
| ------------------ | --------------------------------------- |
| Industry registry  | Exact industry key and source           |
| Registration       | Successful real test                    |
| Industry selection | Correct persisted selection             |
| Onboarding         | Actual steps and fields                 |
| Workspace          | Correct industry association            |
| Dashboard          | Correct widgets and data                |
| Routes             | Complete route inventory                |
| Navigation         | Complete menu inventory                 |
| UI                 | Pages, tabs, forms, components          |
| Buttons            | Visible actions and outcomes            |
| Capabilities       | Required and unavailable capabilities   |
| Core mapping       | Actual services and data models         |
| Validation         | Client and server rules                 |
| Terminology        | Correct labels in all locales           |
| API                | Authorization and industry isolation    |
| Database           | Correct persistence and tenancy         |
| Offline            | Supported offline behavior              |
| Sync               | Correct workspace and industry behavior |
| Negative tests     | Forbidden features blocked              |
| Responsive         | Desktop, laptop, mobile                 |
| Regression         | Relevant automated tests                |

Every cell must contain:

- `PASS`
- `FAIL`
- `BLOCKED`
- `NOT_APPLICABLE`
- `NEEDS_OWNER_DECISION`

A blank cell is not a pass.

A test not executed is not a pass.

A test skipped is not a pass.

A page that loads is not proof of a working workflow.

---

# 17. REQUIRED CROSS-INDUSTRY TEST MATRIX

In addition to testing each industry independently, test cross-industry boundaries.

For every discovered industry-specific feature, verify its behavior against the other industries.

Use the actual registry rather than hardcoding only a few examples.

The matrix must prove:

- Correct industries can access the feature.
- Incorrect industries cannot access the feature.
- Shared features remain available where intended.
- Conditional features activate only when their actual conditions are satisfied.
- Permission restrictions remain enforced.
- Backend operations enforce the same rules as the UI.

Where a complete pairwise matrix is too expensive, use a documented coverage strategy that still exercises every industry-feature boundary and all high-risk combinations.

Never claim exhaustive cross-industry isolation based only on a handful of representative industries.

---

# 18. REQUIRED ARTIFACTS

Use the repository's existing documentation conventions.

Create or update the following audit artifacts where appropriate:

1. `docs/industry-audit/INDUSTRY-67-MASTER-MATRIX.md`
2. `docs/industry-audit/INDUSTRY-ROUTE-INVENTORY.md`
3. `docs/industry-audit/INDUSTRY-UI-INVENTORY.md`
4. `docs/industry-audit/INDUSTRY-BUTTON-ACTION-INVENTORY.md`
5. `docs/industry-audit/INDUSTRY-CAPABILITY-CORE-MATRIX.md`
6. `docs/industry-audit/CROSS-INDUSTRY-ISOLATION-MATRIX.md`
7. `docs/industry-audit/INDUSTRY-TERMINOLOGY-AUDIT.md`
8. `docs/industry-audit/INDUSTRY-DEFECT-REGISTER.md`
9. `docs/industry-audit/INDUSTRY-67-FINAL-ACCEPTANCE.md`
10. `PROGRESS.md`

These documents are evidence outputs, not substitutes for implementation or tests.

Avoid generating enormous duplicated reports. Prefer structured inventories and machine-readable test artifacts where the existing repository supports them.

Do not create unnecessary documentation files if equivalent authoritative files already exist. Update the existing source of truth instead.

---

# 19. FINAL ACCEPTANCE CRITERIA

The audit may be declared `PASS` only when all of the following are proven:

## Registry

- Exactly 67 supported industries are accounted for.
- No duplicate or orphan industry keys.
- Every industry resolves to valid existing configuration.

## Customer journey

- All 67 industries complete their correct registration and onboarding journey.
- Workspace industry is correctly persisted.
- Reload and session restoration preserve the correct configuration.

## Routes

- Every applicable route is inventoried and tested.
- Every restricted route enforces its intended access rules.
- No unrelated industry-specific route is accidentally accessible.

## UI

- Every applicable page, tab, subtab, form, widget, and navigation item is inventoried.
- No unrelated industry-specific UI appears.
- Shared UI remains correctly available.

## Buttons and actions

- Every visible action is inventoried.
- Every actionable button has a verified outcome.
- No wrong industry action is exposed.
- No broken or fake action is silently accepted.

## Business cores

- Every industry uses the correct existing business capabilities.
- Relevant workflows work end-to-end.
- Unrelated business rules do not affect other industries.

## Terminology

- Titles, labels, buttons, and messages are correct for their contexts.
- No industry-specific terminology leaks into unrelated industries.
- All supported locales are checked.

## Security and isolation

- Frontend and backend restrictions agree.
- Tenant/workspace isolation is verified.
- Industry switching does not leak stale state or data.

## Offline and sync

- Supported offline workflows preserve correct industry behavior.
- Sync cannot mix industry configurations or workspace data.

## Regression

- Existing relevant tests remain green.
- New regression tests cover every verified defect.
- No critical test was silently skipped or mocked in a way that invalidates the claim.

Any unresolved P0 or P1 issue prevents acceptance.

Any untested industry prevents a 67/67 complete acceptance claim.

Any unverified route, button, or UI inventory must be explicitly reported as incomplete.

---

# 20. FINAL REPORT — NO FALSE SUCCESS

At completion, provide:

### A. Executive result

- Total industries: 67
- Fully audited industries: X/67
- Fully passed industries: X/67
- Failed industries: X/67
- Blocked industries: X/67
- Industries requiring owner decisions: X/67

### B. Coverage totals

- Total discovered routes
- Routes tested
- Routes passed
- Routes failed
- Total UI pages
- Tabs and subtabs
- Forms
- Buttons/actions
- Buttons/actions successfully executed
- Capabilities
- Business cores
- Industry-specific features
- Shared features
- Negative isolation tests
- Cross-industry leakage defects

### C. Industry-by-industry results

For each of the 67 industries show:

- Industry key
- Industry name
- Onboarding result
- Route coverage
- UI coverage
- Button/action coverage
- Capability/core coverage
- Terminology result
- Negative isolation result
- End-to-end operational workflow result
- Final status

### D. Critical defects

For every defect:

- Severity
- Industry affected
- Route/page
- Component or service
- Root cause
- Source file and line references
- Fix implemented or pending
- Regression test
- Actual execution result

### E. Evidence

Provide exact commands, test names, execution results, source references, and test artifacts.

Clearly distinguish:

- Executed and passed
- Executed and failed
- Not executed
- Blocked by environment
- Requires owner decision

### F. Final verdict

Choose exactly one:

- `67_INDUSTRIES_VERIFIED`
- `PARTIALLY_VERIFIED`
- `NOT_VERIFIED`
- `BLOCKED`

Do not use `67_INDUSTRIES_VERIFIED` unless every acceptance criterion above is satisfied.

Do not equate passing generic onboarding tests with proving all 67 industry-specific experiences.

Do not equate route visibility with backend authorization.

Do not equate successful page rendering with functional correctness.

Do not equate different titles with different industry behavior.

---

# 21. EXECUTION ORDER

Execute in this order:

1. Repository discovery.
2. Confirm the authoritative 67-industry registry.
3. Discover existing source-of-truth configuration.
4. Build the complete route/UI/action/core inventory.
5. Build the industry relevance matrix.
6. Identify cross-industry leakage.
7. Audit route and API enforcement.
8. Audit onboarding, forms, validation, and persistence.
9. Audit terminology and localization.
10. Execute all 67 industry journeys.
11. Execute cross-industry negative tests.
12. Execute core operational tests.
13. Execute offline/sync tests where supported.
14. Fix verified defects.
15. Add regression tests.
16. Rerun affected tests.
17. Run relevant full regression suites.
18. Produce the final evidence-based acceptance report.

Update `PROGRESS.md` after each major phase.

Do not stop after producing the inventory. Continue with implementation and verification wherever the environment permits.

If an environment limitation prevents execution, document the exact missing dependency and continue with all independent work.

Never claim that blocked work was completed.

**Final objective: Every one of the 67 industries must feel like a correctly configured, coherent business product — not one generic application with 67 different labels. Every industry must expose what it needs, hide what it does not need, execute the correct operations, and remain isolated from unrelated industry behavior across the entire stack.**

---

# ۵ شرط هم‌زمان اجباری (Simultaneous Mandatory Gates)

| معیار               | چیزی که باید ثابت شود                                                  |
| ------------------- | ---------------------------------------------------------------------- |
| **تفکیک واقعی**     | قابلیت مکانیکی در صنف صرافی نمایش داده نشود و برعکس                    |
| **پوشش کامل UI**    | همه صفحات، تبها، زیرتبها، فرمها و دکمهها بررسی شده باشند               |
| **عملکرد واقعی**    | هر دکمه به عملیات درست و سرویس درست متصل باشد                          |
| **ایزولهسازی هسته** | API، دیتابیس، Permission و Business Rules هم محدودیت صنف را رعایت کنند |
| **تست منفی**        | نبودن قابلیت نامرتبط هم تست شده باشد، نه فقط وجود قابلیت مرتبط         |
