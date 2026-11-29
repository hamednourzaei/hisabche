# HISABCHE V108

# COMPLETE PRODUCT ENGINEERING, INTERACTION ATLAS & 67-INDUSTRY VERIFICATION

## SOURCE-OF-TRUTH EXECUTION — ZERO PARALLEL CORE — EVIDENCE-DRIVEN COMPLETION

**Supersedes V106 and V107.**  
**Mission:** Complete and verify the existing Hisabche product from public website and account entry through authentication, onboarding, workspace initialization, all operational pages, all 67 industry configurations, financial workflows, offline synchronization, billing, security, and production-readiness evidence.

**Execution model:** Persistent, resumable, dependency-aware engineering runs.  
**Primary rule:** Inspect the actual repository and running application before making decisions. Existing code is the source of truth. Previous reports and prompts are hypotheses to verify, not implementation instructions.

---

# 0. MISSION CONTRACT — READ BEFORE EXECUTION

You are not being asked to create a new product, a replacement architecture, a parallel implementation, or a collection of documentation that describes an imaginary finished system.

You are responsible for completing and verifying the existing Hisabche implementation.

The required outcome is:

1. A source-verified map of the entire existing product.
2. A complete interaction atlas showing what every meaningful UI control actually does.
3. A precise entry-to-onboarding specification covering UI, API, persistence, security, localization, and error handling.
4. A truthful capability and workflow matrix for all 67 registered industries.
5. Verified financial, inventory, offline, sync, tenant-isolation, and subscription behavior.
6. Actual repairs for reproducible defects within the existing architecture.
7. A traceable register of the 100 previously identified weaknesses.
8. Reproducible test evidence with explicit environment labels.
9. A gated UI reconstruction beginning with the Dashboard.
10. A defensible production-readiness verdict.

## 0.1 Definition of completion

A task is not complete because:

- A Markdown file was created.
- A TODO was replaced.
- A test was added but never executed.
- A test passed against a mock but the claim requires PostgreSQL.
- A route exists but the rendered page is inaccessible or broken.
- A button has an event handler but produces no valid business result.
- An industry has a registry entry but no industry-specific evidence.
- A shared workflow was copied into 67 documents.
- A page looks complete in a screenshot but its backend behavior is missing.
- A capability is described as available but is actually planned or partially implemented.
- A report says a task was completed without naming the changed files and verification evidence.

Every completed item must have:

`Requirement → Source location → Existing behavior → Defect or gap → Change (if required) → Regression test → Executed result → Evidence artifact → Final status`

If any link is missing, the item is not fully verified.

## 0.2 Execution authority

You may independently:

- Inspect the repository.
- Inspect public pages and existing application routes.
- Trace frontend-to-backend behavior.
- Write specifications and evidence ledgers.
- Add missing tests.
- Fix verified defects.
- Improve existing implementations within the established architecture.
- Improve localization, accessibility, responsive behavior, and error handling.
- Add safe local test infrastructure.
- Create migration proposals and verification scripts under the prescribed documentation paths.
- Run tests against explicitly disposable local or CI databases.

You may not independently:

- Decide unresolved product or financial policy.
- Invent new product capabilities.
- Change production data or production infrastructure.
- Commit, push, deploy, or publish.
- Replace existing engines or architecture.
- Make planned functionality appear available.
- Claim production readiness without the required live evidence.
- Pass an owner approval gate on the owner's behalf.

---

# 1. PRODUCT AND REPOSITORY CONTEXT

Hisabche is an offline-first business operating system intended to support 67 registered business industries.

Product requirements:

- Afghanistan-first operational context unless the owner explicitly approves a broader market.
- AFN-first with the existing multi-currency model.
- Persian/Dari and English: `fa-IR`, `fa-AF`, `en`.
- Correct RTL and LTR behavior.
- Web, Windows Desktop, and Android.
- Low-connectivity operation.
- Multi-tenant workspaces.
- Local-first operational workflows where the existing architecture supports them.
- Server-authoritative financial and shared business state.
- Trial, subscription, payment approval, and offline licensing.
- Shared business engines with industry-specific configuration.
- No independent implementation of the same engine for each industry.

The reported technology stack is:

- Turborepo.
- Next.js 16.x and React 19.
- Fastify API.
- Supabase PostgreSQL, Auth, and Realtime.
- Drizzle ORM.
- Existing `local-engine`, SQLite, and WatermelonDB implementation.
- TanStack Query v5.
- Zustand.
- Zod.
- Expo SDK 51 / React Native 0.74.
- Electron / Vite / React / TypeScript.
- Existing shared packages, including `packages/ui`, `packages/mobile-ui`, `packages/api`, `packages/auth-core`, `packages/ui-contract`, and `packages/local-engine`, where confirmed in the repository.

These are reported facts, not permission to assume every package or version is still present. Verify the current repository before relying on them.

## 1.1 Source hierarchy

When sources disagree, use this hierarchy:

1. Actual executable source code.
2. Actual database schema, migrations, constraints, and database functions.
3. Actual API contracts and runtime behavior.
4. Actual rendered application behavior.
5. Executed tests and their environment.
6. Current configuration and deployment definitions.
7. Existing documentation.
8. Historical reports and previous prompts.

A report never overrides executable evidence.

---

# 2. NON-NEGOTIABLE ARCHITECTURAL CONSTRAINTS

## 2.1 Zero Parallel Core

There must be exactly one authoritative implementation of each shared domain:

- Accounting and general ledger.
- Journal posting and reversal.
- Inventory and stock movement.
- Costing and COGS.
- Invoice lifecycle and numbering.
- Local persistence and synchronization.
- Conflict resolution.
- Tenant and authorization model.
- Subscription and entitlement model.
- Industry registry and capability resolution.
- Navigation and route contracts.

Do not introduce a second implementation to make a particular phase easier.

Industry differences must be expressed through the existing registry, capability contracts, configuration, schema, terminology, or UI composition mechanisms.

Do not create 67 copies of shared business logic.

## 2.2 Fixed stack and prohibited replacements

Do not:

- Introduce Prisma or migrate away from Drizzle.
- Introduce Redis.
- Build a second sync engine.
- Upgrade Expo SDK or React Native.
- Enable React Native New Architecture.
- Introduce a parallel UI component library.
- Replace the existing invoice, accounting, or inventory engines.
- Impose SQLCipher without proving compatibility and obtaining approval.
- Impose HLC, hash chains, fixed archetype counts, or fixed mixin counts without proving a concrete requirement and obtaining approval.
- Replace working architecture merely because another design appears theoretically cleaner.

Preserve existing offline invoice numbering such as `OFF-<device>-<seq>` and server-authoritative final numbering if confirmed by source.

## 2.3 Code quality

- No `any`.
- No `@ts-ignore`.
- No `eslint-disable`.
- No hardcoded UI colors.
- No hardcoded user-facing strings.
- Use existing design tokens and localization.
- Use logical CSS properties.
- Preserve RTL/LTR behavior.
- Use exact decimal or minor-unit arithmetic for money; never use floating-point arithmetic for financial calculations.
- Do not swallow errors silently.
- Do not show fake success.
- Do not invent fallback business data.
- Do not weaken assertions to make tests pass.
- Keep functions focused and small; target approximately 20 lines where practical, without artificial fragmentation.
- Reuse existing components and contracts.
- Preserve backward compatibility unless a verified defect requires a controlled change.

## 2.4 Safety

Never:

- Commit or push.
- Deploy or publish.
- Connect to or mutate production databases.
- Execute production DDL.
- Print, expose, or inspect `.env` secrets.
- Copy secrets into documentation, logs, tests, or reports.
- Disable antivirus, firewall, endpoint protection, or host security.
- Add system-wide security exclusions.
- Install system software without explicit owner action.
- Delete production-like data.
- Run destructive cleanup without proving the target is disposable.

Database migrations must be proposed only through:

- `docs/*-migration.sql`
- `docs/VERIFY-*.sql`
- Real PostgreSQL `*.pg.test.ts` tests

Use disposable databases only.

---

# 3. PERSISTENT EXECUTION SYSTEM

This mission must survive context limits, interrupted sessions, and agent restarts.

## 3.1 Required execution files

Create or update:

```text
PROGRESS.md
docs/architecture/V108-SOURCE-OF-TRUTH.md
docs/architecture/V108-OWNER-DECISIONS.md
docs/architecture/V108-FINAL-ACCEPTANCE-REPORT.md
docs/qa/ENVIRONMENT.md
docs/qa/WEAKNESS-REGISTER.md
docs/qa/DEFECT-REGISTER.md
docs/qa/EVIDENCE-INDEX.md
docs/qa/ledger/v108/
docs/product-flow/shared/
docs/product-flow/industries/
docs/product-flow/screens/
docs/product-flow/INTERACTION-ATLAS-INDEX.md
```

Do not create duplicate versions if equivalent authoritative files already exist. Extend the existing files where possible.

## 3.2 Machine-readable ledger

Use JSON ledger files with stable IDs.

Each ledger record must contain:

```json
{
  "id": "V108-RUN-ITEM-001",
  "run": "R0",
  "requirement": "Description of the requirement",
  "sourceFiles": [],
  "status": "NOT_RUN",
  "severity": "P2",
  "ownerDecisionId": null,
  "implementationFiles": [],
  "tests": [],
  "evidence": [],
  "environment": null,
  "runId": null,
  "blocker": null,
  "updatedAt": null
}
```

Allowed statuses:

- `PASS`
- `FAIL`
- `BLOCKED`
- `NOT_IMPLEMENTED`
- `NOT_APPLICABLE`
- `NOT_RUN`
- `SOURCE_MAPPED_EXEC_PENDING`
- `NEEDS_OWNER_DECISION`
- `IN_PROGRESS`

Do not add ambiguous statuses such as `mostly_done`, `verified_with_blockers`, or `complete_enough`.

## 3.3 Resume protocol

At the beginning of every session:

1. Read `PROGRESS.md`.
2. Read the current run's ledger.
3. Inspect the latest relevant source files.
4. Identify the first unfinished eligible item.
5. Verify that the previous session's claimed completion has evidence.
6. Resume without re-planning completed and verified work.

At the end of every session:

1. Update every touched ledger entry.
2. Update the weakness and defect registers.
3. Record changed files.
4. Record exact commands and actual results.
5. Record blockers and owner decisions.
6. Update `PROGRESS.md`.
7. State the exact next executable item.

Do not mark an item PASS simply because its documentation is complete.

## 3.4 Context-budget protocol

Never attempt to hold the entire product implementation in working context.

- Work on one bounded task or one industry at a time.
- Persist findings before changing scope.
- Do not regenerate already verified inventories.
- Do not repeatedly re-plan the entire mission.
- Do not start another run while the current run's exit criteria remain unmet, unless the remaining items are explicitly blocked and independent work is safe.
- If context is running low, write a precise handoff before ending.

A handoff must include:

- Current run and item.
- Files inspected.
- Files modified.
- Tests executed.
- Evidence created.
- Remaining work.
- Blockers.
- Exact next command or action.

---

# 4. OWNER DECISION REGISTER

Create `docs/architecture/V108-OWNER-DECISIONS.md`.

Do not silently resolve business, financial, legal, or market policy.

For every decision include:

`ID | Question | Current source behavior | Options | Recommended option | Impact | Required owner response | Affected runs`

Pre-seed these decisions:

| ID  | Decision                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------- |
| D1  | Afghanistan-only initial market or Afghanistan plus Iran?                                            |
| D2  | Permanent Free plan, 7-day trial, or trial followed by Free?                                         |
| D3  | Post-trial behavior: lock, read-only/export, or downgrade?                                           |
| D4  | AVCO or FIFO as the authoritative costing method, based on existing code and tests?                  |
| D5  | Trial duration and its start event: signup, workspace creation, or onboarding completion?            |
| D6  | Verification channel: email, SMS, WhatsApp, or supported combination?                                |
| D7  | MFA policy for owner and privileged roles?                                                           |
| D8  | iOS and macOS support claims and actual product scope?                                               |
| D9  | Return, void, credit-note, and financial-period-lock policies?                                       |
| D10 | Cheques, hawala, installments, and local payment workflows by industry?                              |
| D11 | AI assistant permissions: read-only by default or explicitly approved write actions?                 |
| D12 | UI approval sequence: Dashboard first, then Entry/Auth/Onboarding, then remaining hubs?              |
| D13 | Which currently planned capabilities are in scope for implementation, and which must remain limited? |
| D14 | Trial and subscription payment approval SLA and supported local payment methods?                     |
| D15 | Maximum supported offline period and device-revocation behavior?                                     |

## 4.1 Decision handling

You must not block unrelated engineering because one decision is unresolved.

For unresolved decisions:

1. Inspect current source behavior.
2. Document the existing behavior.
3. Identify the affected functionality.
4. Continue safe, independent work.
5. Do not change the policy.
6. Mark dependent implementation `NEEDS_OWNER_DECISION`.

Use the safest non-destructive behavior already implemented until the owner decides.

Do not convert a recommendation into an approved policy.

---

# 5. EVIDENCE AND VERIFICATION POLICY

## 5.1 Evidence classes

Every verification result must declare its environment:

| Label                    | Meaning                                                         |
| ------------------------ | --------------------------------------------------------------- |
| `STATIC_SOURCE`          | Source inspection only                                          |
| `JEST_ONLY`              | Unit or component tests                                         |
| `FAKE_DB`                | In-memory, mock, app.inject, fake Supabase                      |
| `REAL_PG`                | Executed against disposable real PostgreSQL                     |
| `BROWSER_PUBLIC`         | Public browser journey                                          |
| `BROWSER_AUTH`           | Authenticated browser journey                                   |
| `ELECTRON_GUI`           | Actual Electron GUI execution                                   |
| `NATIVE_EMULATOR`        | Android emulator execution                                      |
| `NATIVE_DEVICE`          | Physical device execution                                       |
| `STAGING`                | Approved staging environment                                    |
| `PRODUCTION_OBSERVATION` | Read-only production observation explicitly authorized by owner |

`FAKE_DB` never proves:

- PostgreSQL RLS.
- Database constraints.
- Real transaction isolation.
- Concurrent posting behavior.
- Database triggers.
- Actual SQL migration compatibility.

Public browser tests never prove authenticated behavior.

Web evidence never proves Android or Windows behavior.

A suite-wide test count never proves that an individual industry works.

## 5.2 Industry evidence rule

An industry may be marked `PASS` only when it has its own evidence.

Minimum industry evidence must identify:

- Industry registry ID.
- Industry configuration.
- Isolated workspace or an equivalent safe test fixture.
- Actual onboarding or configuration result.
- Rendered navigation and capability visibility.
- At least one applicable industry workflow.
- Persistence evidence.
- Financial or operational consequences where applicable.
- Permission behavior.
- Evidence artifact.
- Unique `runId`.

If an industry shares a proven workflow with another industry, shared evidence may support the common engine, but it does not prove the member industry's configuration, terminology, navigation, or composition.

A representative cluster test proves only the representative and the exact shared contract. Every other industry still needs its own delta evidence.

## 5.3 PASS requirements

Every PASS must include:

- Exact command or manual procedure.
- Execution timestamp.
- Environment label.
- Run ID.
- Result.
- Artifact path or durable reference.
- Relevant source files.
- Relevant test names.

A skipped test is not passed.

A blocked test is not passed.

A test that was not executed is not passed.

## 5.4 Claims and marketing

Any public claim about:

- Tenant isolation.
- RLS.
- Financial integrity.
- Debit/credit balancing.
- Offline functionality.
- Encryption.
- Backups.
- AI permissions.
- Device support.
- Data deletion.
- Subscription limits.

Must link to actual implementation and suitable evidence.

If evidence is missing, flag the claim as `UNVERIFIED`. Do not invent proof or preserve an unsupported security promise.

---

# 6. THE 100-WEAKNESS REGISTER

Create `docs/qa/WEAKNESS-REGISTER.md`.

Preserve the 100 weakness IDs below. Re-verify every item against the current source. These are hypotheses, not confirmed defects.

Every ID must end in exactly one of:

- `FIXED_WITH_EVIDENCE`
- `NOT_A_DEFECT_WITH_PROOF`
- `NEEDS_OWNER_DECISION`
- `BLOCKED`
- `NOT_APPLICABLE_WITH_PROOF`

Required columns:

`ID | Category | Original hypothesis | Actual source evidence | Verified? | Severity | Root cause | Decision | Run | Implementation | Regression test | Evidence | Final status`

Do not delete an ID because it is inconvenient.

## SITE — W001–W016

1. FAQ question about internet requirements has an unrelated or contradictory answer.
2. FAQ question about supported devices has an irrelevant answer.
3. FAQ about cancellation and data deletion has an unrelated trial answer.
4. FAQ entry duplicates another cancellation/data answer.
5. FAQ does not explain same-invoice behavior on multiple devices.
6. FAQ link labels and actual destinations do not match.
7. Platform claims conflict with the actual Android-only or Web/Windows/Android support scope.
8. Pricing is absent from static HTML or inaccessible to search engines.
9. Free and paid plans have unclear or contradictory feature differences.
10. Permanent Free and 7-day trial claims contradict each other.
11. Public copy describes Iran/Toman while product defaults and localization describe Afghanistan/AFN.
12. Landing page industry count conflicts with the actual registry.
13. RLS and database financial-integrity claims lack suitable evidence.
14. Unauthorized controls provide no understandable reason or next action.
15. AI assistant write access could alter financial data without explicit approval.
16. Support-channel claims do not match actual support capabilities.

## AUTHENTICATION — W017–W025

17. Verification channel is undefined or inconsistent.
18. Password policy, lockout, rate limit, and CAPTCHA behavior are incomplete.
19. MFA policy for privileged roles is unclear.
20. Invite acceptance and workspace membership flow is incomplete.
21. Multi-workspace switching and limits are unclear.
22. Session lifecycle, device list, and revoke-all behavior are incomplete.
23. Offline login and local lock policy are unclear.
24. Lost device with unsynchronized data has no safe recovery policy.
25. Account export and deletion flow is incomplete.

## ONBOARDING — W026–W038

26. Opening balances are incomplete or untraceable.
27. Fiscal year and calendar handling are incomplete.
28. Tax profile setup is incomplete.
29. Chart-of-accounts templates do not reflect industry/accounting requirements.
30. Excel or other-system import is incomplete.
31. Demo workspace and first-run checklist are incomplete.
32. Industry change after workspace creation is unsafe or undefined.
33. Base-currency immutability and exchange-rate source are unclear.
34. Units, barcodes, and category defaults are incomplete.
35. Onboarding step count and marketing descriptions conflict.
36. Answer-to-DNA-to-capability-to-navigation mapping is undocumented.
37. Trial duration and start event are inconsistent.
38. Invoice/business identity setup is incomplete.

## INDUSTRIES — W039–W055

39. Different industries receive nearly identical navigation without evidence of equivalence.
40. Planned capabilities are presented as supported.
41. Pharmacy workflows are incomplete or unverified.
42. Clinic workflows are incomplete or unverified.
43. Restaurant/cafe workflows are incomplete or unverified.
44. Currency exchange/hawala workflows are incomplete or unverified.
45. Jewellery workflows are incomplete or unverified.
46. Clothing and footwear variants are incomplete or unverified.
47. Mechanic and repair workflows are incomplete or unverified.
48. Manufacturing workflows are incomplete or unverified.
49. Construction workflows are incomplete or unverified.
50. Contracts and installment workflows are incomplete or unverified.
51. Industries that do not hold stock are incorrectly forced into inventory workflows.
52. Other-industry fallback behavior is incomplete.
53. Industry-specific terminology is inconsistent.
54. Industry-specific KPIs are missing or misleading.
55. Cluster equivalence hides meaningful industry-specific differences.

## FINANCE AND INVENTORY — W056–W072

56. AVCO/FIFO behavior is unclear or inconsistent.
57. Returns, credit notes, and voids are incomplete.
58. Period closing and locking are incomplete.
59. Online/offline numbering and final assignment are inconsistent.
60. Discount, tax, and rounding rules are incorrect for currencies.
61. Realized/unrealized FX behavior is incomplete.
62. Receivables aging, credit limits, and reminders are incomplete.
63. Payables and purchase returns are incomplete.
64. Cheque workflows are incomplete where applicable.
65. Bank reconciliation is incomplete where applicable.
66. Cash shift X/Z and over/short handling are incomplete where applicable.
67. Stock count, adjustment, transfer, and negative-stock policy are incomplete.
68. Batch, expiry, FEFO, and serial tracking are incomplete where applicable.
69. Payroll behavior is incomplete where in scope.
70. Audit and ledger immutability are insufficient.
71. Financial report catalog is incomplete or inconsistent.
72. Expenses, fixed assets, equity, and partner drawings are incomplete where applicable.

## UX — W073–W082

73. Navigation overload requires a verified simple/full navigation strategy.
74. POS performance and hardware integration are incomplete where supported.
75. Global search and command palette are incomplete.
76. Empty and first-run states do not guide users.
77. Error recovery and offline states are unclear.
78. Draft autosave and unsaved-change warnings are incomplete.
79. Persian, Arabic, and Latin digit normalization is inconsistent.
80. Low-end Android layout/performance is insufficient.
81. WCAG accessibility is not measured.
82. Notification center is missing or not backed by real events.

## SYNC AND PLATFORM — W083–W090

83. Web online behavior and app local-first behavior are conflated.
84. Conflict policy and resolution are not defined per entity class.
85. Pending local changes can be overwritten.
86. Initial hydration is too large or partial sync is incorrect.
87. Offline licensing and clock-tamper behavior are unclear.
88. Local database protection and lost-device response are insufficient.
89. Attachments, backup, and restore across devices are incomplete.
90. Realtime failure handling violates architecture constraints or silently loses updates.

## BILLING — W091–W093

91. Post-trial behavior is contradictory.
92. Local payment methods, approval SLA, and receipts are incomplete.
93. Plan-limit counting is incorrect for offline-created data.

## QA AND SECURITY — W094–W100

94. PostgreSQL tests are not executed against real disposable PostgreSQL.
95. Authenticated industry browser journeys are not executed.
96. Electron, Android, and multi-device workflows lack runtime evidence.
97. Endpoint classes are insufficiently tested.
98. Role matrix, field-level permissions, and support/admin impersonation auditing are incomplete.
99. Evidence labels and industry verification claims are misleading.
100.  FAKE_DB tests are presented as real integration evidence.

---

# 7. RUN ORCHESTRATION

Execute the mission in R0–R9.

Each run must have:

- Explicit scope.
- Preconditions.
- Allowed changes.
- Forbidden changes.
- Exit criteria.
- Ledger updates.
- Evidence artifacts.
- Handoff.

The default instruction is to execute **only the run explicitly requested by the owner**.

If the owner explicitly says `RUN ALL`, proceed sequentially, but never pass an owner approval gate.

Do not interpret `RUN ALL` as permission to make owner decisions, deploy, or touch production.

## Dependency map

```text
R0 Environment Bootstrap
  └── R1 Source of Truth
       └── R2 Interaction Atlas
            ├── R3 Entry / Authentication
            │    └── R4 Onboarding / Operational DNA
            │         ├── R5 Shared Engines
            │         │    └── R7 Industry Proof
            │         └── R6 Sync / Tenant / Security
            └── R8 UI/UX (specification can start early;
                 implementation follows approval gates)

R9 Lifecycle / Performance / Observability / Final Readiness
  └── Depends on relevant evidence from all previous runs
```

A run may perform safe source mapping while a dependency is blocked. It may not claim execution-level completion without the dependency.

---

# 8. R0 — ENVIRONMENT BOOTSTRAP

**Goal:** Establish safe, repeatable execution environments and remove avoidable test blockers.

## 8.1 Detect current environment

Record:

- OS and version.
- Node and package manager versions.
- Python version if required by existing tooling.
- PostgreSQL availability.
- Docker availability.
- WSL2 availability.
- Browser automation availability.
- Playwright browser availability.
- Android SDK and emulator availability.
- Electron GUI availability.
- Existing CI workflow availability.

Do not assume tools are installed.

## 8.2 PostgreSQL environment

Inspect existing `*.pg.test.ts` helpers and workflows.

Preferred order for obtaining a disposable REAL_PG environment:

1. Existing Docker PostgreSQL support.
2. Existing WSL2 Linux support.
3. Existing Linux CI workflow using disposable service PostgreSQL.
4. Another already-approved local disposable PostgreSQL setup.

Do not bypass host security or install system software without owner approval.

If Windows PostgreSQL initialization fails, record the exact error and use an allowed alternative.

Create `docs/qa/ENVIRONMENT.md` containing:

- Exact setup commands.
- Required environment variable names, without secret values.
- Localhost-only connection examples with throwaway credentials.
- Database creation and teardown commands.
- Test preflight behavior.
- How to identify disposable database targets.
- How to confirm that production-like hosts are rejected.

## 8.3 Production-target protection

Before any mutating test:

- Inspect the resolved database host.
- Reject production-looking Supabase URLs.
- Reject non-local or non-disposable database targets.
- Reject unknown hosts.
- Fail closed if the environment cannot be classified.
- Never print credentials.

A test must abort rather than guess whether its target is safe.

## 8.4 Environment capability table

Record each as AVAILABLE or BLOCKED with exact reason:

| Capability      | Status | Evidence |
| --------------- | ------ | -------- |
| REAL_PG         |        |          |
| BROWSER_PUBLIC  |        |          |
| BROWSER_AUTH    |        |          |
| ELECTRON_GUI    |        |          |
| NATIVE_EMULATOR |        |          |
| NATIVE_DEVICE   |        |          |
| STAGING         |        |          |

## 8.5 Execute existing PostgreSQL tests

If REAL_PG is available:

- Discover all existing PostgreSQL tests.
- Verify test database isolation.
- Execute them against disposable PostgreSQL.
- Record per-file results.
- Repair reproducible defects within the existing architecture.
- Do not rewrite the test suite to avoid real database behavior.

If REAL_PG is blocked, record exact blockers and continue static mapping. Do not mark database-dependent work PASS.

**R0 exit criteria:** Environment capability table complete, safe test preflight established, and available REAL_PG tests executed or precisely blocked.

---

# 9. R1 — SOURCE-OF-TRUTH REPOSITORY AND PUBLIC WEBSITE AUDIT

Create or update `docs/architecture/V108-SOURCE-OF-TRUTH.md`.

## 9.1 Repository inventory

Inspect:

- Monorepo structure.
- Package boundaries.
- Applications.
- Shared UI packages.
- API routes.
- Domain services.
- Database schema and migrations.
- Local database and sync code.
- Authentication and authorization.
- Industry registry.
- Capability registry.
- Navigation contracts.
- Billing and trial lifecycle.
- Tests and CI workflows.
- Documentation and generated artifacts.

Use CLI-first discovery:

```bash
git status --short
git log -5 --oneline
tree -L 3
rg -n "industry|capability|entitlement|workspace|onboarding" apps packages
rg -n "router|route|onClick|onSubmit|onChange|href|useMutation" apps packages
```

Adapt commands to the actual OS and repository.

Do not dump the entire repository into context.

## 9.2 Reconcile reported baselines

Historical reports mentioned:

- 67 industry IDs.
- 53 capabilities.
- 4 Available, 36 Partial, 13 Planned in one report.
- 30 workspace routes.
- 37 public/auth/token routes.
- 31 redirects.
- App Shell 74 entries: 36 active and 38 redirects.
- Admin 27 routes.
- 81 shared base UI components.

These counts are not current facts until re-extracted.

Produce actual counts and explain every discrepancy.

If the registry contains a different number of industries, investigate. Never invent or pad industry IDs to reach 67.

## 9.3 Route audit

For every route, record:

- Route path.
- Route source file.
- Route type.
- Authentication requirement.
- Workspace requirement.
- Onboarding requirement.
- Subscription requirement.
- Capability requirement.
- Permission requirement.
- Redirect behavior.
- Locale behavior.
- Actual rendered result.
- Existing tests.
- Status.

Find:

- Broken routes.
- Duplicate routes.
- Unprotected routes.
- Incorrect redirects.
- Locale-dropping redirects.
- Dashboard access before workspace/onboarding completion.
- Dead route handlers.

## 9.4 Public website audit

Inspect actual live public pages and current localized content for:

- Landing pages.
- Pricing.
- FAQ.
- Features.
- Industry pages.
- Documentation links.
- Legal pages.
- Platform support claims.
- Security claims.
- Trial and Free plan claims.

Inspect the actual localized content sources in the repository.

For every claim, record:

`Public claim | Locale | Source file or URL | Actual implementation | Supporting evidence | Status | Required action`

Fix verified content defects within existing content and localization sources.

Do not invent support channels, payment methods, security guarantees, integrations, or platform capabilities.

Do not publish unverified claims.

**R1 exit criteria:** Actual architecture, industry, capability, route, website, database, and lifecycle inventories are documented with discrepancies and evidence.

---

# 10. R2 — COMPLETE INTERACTION ATLAS

This run addresses one of the most important omissions in previous versions.

**The objective is to prove what the user can actually do in the rendered product, not merely list routes or React components.**

Create:

```text
docs/product-flow/INTERACTION-ATLAS-INDEX.md
docs/product-flow/shared/
docs/product-flow/industries/
docs/product-flow/screens/
```

## 10.1 Three independent discovery sources

The final industry and navigation inventory must be reconciled across:

**A. Source registry**

Extract actual industry IDs and configuration from the existing registry.

**B. Rendered onboarding UI**

Use Playwright against the actual rendered onboarding interface. Inspect the DOM and accessible tree. Do not infer the selectable industries from a TypeScript array alone.

**C. Authenticated navigation**

Crawl the rendered application using authorized test identities and roles. Inspect hubs, tabs, subtabs, menus, row actions, dialogs, drawers, and dynamic routes.

An optional fourth source:

**D. Static AST inspection**

Inspect event handlers, route transitions, links, mutation hooks, and dead handlers. Use existing tooling where possible. Introduce a new AST dependency only if necessary and approved.

If A, B, and C disagree, create a defect. Do not silently reconcile them.

## 10.2 Inspect the entire component tree

For every page, inspect:

- Route entry.
- Page container.
- Child views.
- Forms.
- Dialogs.
- Drawers.
- Menus.
- Tables.
- Row actions.
- Bulk actions.
- Hooks.
- API calls.
- Local database calls.
- Outbox behavior.
- Permission checks.
- Capability checks.
- Error mapping.
- Loading and empty states.

Do not inspect only the first 100 lines of a component and claim the page has been audited.

## 10.3 Enumerate every meaningful interaction

Discover:

- `onClick`
- `onSubmit`
- `onChange`
- `onKeyDown`
- `href` and Link destinations
- `router.push`
- `router.replace`
- Mutation hooks
- Dispatch actions
- Tab triggers
- Menu items
- Table row actions
- Bulk actions
- Keyboard shortcuts
- Context menus
- Dialog confirmations
- Drawer actions
- Search and filter controls
- Pagination
- Sort controls
- Export and print actions
- Upload controls
- Offline and sync actions

A control is not considered functional merely because it has a callback.

Trace its complete behavior.

## 10.4 Required interaction record

Each row must contain:

`Interaction ID | Route | Tab | Subtab | Surface | Locale keys | Element role | User-visible label | Visibility conditions | Enabled conditions | Handler | Client validation | Local DB/outbox action | API endpoint | Request schema | Guards | Service | Tables read/written | Financial/stock effects | Transaction/idempotency | Offline behavior | Sync behavior | UI result | Error mapping | Accessibility | Test locator | Existing tests | Runtime status | Evidence`

Allowed runtime classes:

- `WORKING`
- `DISABLED_BY_VALIDATION`
- `ROLE_RESTRICTED`
- `CAPABILITY_HIDDEN`
- `PLAN_RESTRICTED`
- `ENV_RESTRICTED`
- `DEAD_HANDLER`
- `BROKEN`
- `PLANNED`
- `SOURCE_MAPPED_EXEC_PENDING`

## 10.5 Required page coverage

Start with:

1. Landing page.
2. Pricing.
3. FAQ.
4. Documentation and legal links.
5. Signup.
6. Login.
7. Verification.
8. MFA.
9. Recovery and password reset.
10. Invitation acceptance.
11. Workspace selection.
12. Onboarding.
13. First dashboard.
14. Every operational hub.
15. Every tab and subtab.
16. Every dynamic child route.
17. Every important dialog and drawer.
18. Every meaningful menu and row action.

## 10.6 Interaction outcome requirements

For every control, answer:

- What does the user expect?
- What happens when they activate it?
- What validation runs?
- What permission is required?
- What data changes?
- What API or local operation runs?
- What happens if the network fails?
- What happens if the user retries?
- What happens if the request is duplicated?
- What feedback does the user receive?
- What happens if the action is unauthorized?
- How can the user recover from failure?

If a control intentionally does nothing because it is unavailable, replace ambiguous behavior with an existing design-system pattern that explains why it is unavailable, where permitted.

Do not invent new functionality to make every control appear active.

**R2 exit criteria:** Every discovered interactive element has a traceable record and a truthful runtime classification. All disagreements between source, rendered onboarding, and authenticated navigation are registered.

---

# 11. R3 — ENTRY, AUTHENTICATION AND WORKSPACE JOURNEY

Scope: W001–W025.

For every screen, create a complete Screen Spec and inspect the actual implementation.

## 11.1 Required journey

```text
Public Website
  → Landing CTA
  → Pricing / Plan Selection
  → Signup
  → Verification
  → Login
  → MFA (when applicable)
  → Session Creation
  → Invitation Acceptance (when applicable)
  → Workspace Picker or Workspace Creation
  → Onboarding State Check
  → Operational Dashboard (only when allowed)
```

Also cover:

- Forgot password.
- Reset password.
- Session refresh.
- Session expiry.
- Device/session listing.
- Revoke one session.
- Revoke all sessions.
- Logout.
- Account export.
- Account deletion.
- Offline login on supported apps.
- Lost-device recovery.

## 11.2 Zero-workspace and incomplete-onboarding routing

Test both server-side and client-side independently.

A user with:

- No workspace.
- An incomplete onboarding state.
- An invalid workspace membership.
- A revoked session.
- An expired entitlement where operational access is restricted.

Must not accidentally access an operational dashboard.

Inspect middleware, layouts, server loaders, API guards, client routing, and cached state.

Do not rely on client redirects as an authorization boundary.

## 11.3 Per-screen specification

For each screen record:

- Route and source files.
- Purpose.
- Entry and exit conditions.
- Fields and types.
- Validation rules.
- Localized error keys.
- Enabled/disabled/hidden behavior.
- Loading, empty, error, offline, success states.
- Keyboard and focus order.
- Accessibility names and announcements.
- Responsive behavior.
- RTL/LTR behavior.
- API contract.
- Zod request and response schemas.
- Guard chain.
- Database rows read/written.
- Audit events.
- Rate limits.
- Idempotency.
- Platform-specific behavior.
- Tests and evidence.

## 11.4 Backend guard chain

Verify the actual guard order and responsibility. Where applicable, ensure:

`Authentication → Workspace Membership → Onboarding State → Subscription → Entitlement → Capability → Authorization`

Do not assume every endpoint requires every guard. Document the actual domain-specific guard chain and prove that no security boundary is missing.

## 11.5 Required testing

Where the environment supports it:

- Unit tests.
- API tests.
- REAL_PG tests.
- Authenticated Playwright journeys.
- Locale tests for `fa-IR`, `fa-AF`, and `en`.
- Accessibility checks.
- Mobile viewport tests.
- Session and permission tests.

Required viewport coverage:

- 360×800
- 390×844
- 768×1024
- 1366×768
- 1920×1080

**R3 exit criteria:** Entry, authentication, session, invitation, and workspace flows have complete source-to-runtime traces. Critical routing and security defects are repaired or explicitly blocked.

---

# 12. R4 — ONBOARDING AND OPERATIONAL DNA

Scope: W026–W038.

First inspect the actual onboarding implementation. Do not replace it with a theoretical flow.

## 12.1 Onboarding target coverage

Verify whether the current onboarding supports:

1. Welcome and business introduction.
2. Industry selection with search.
3. Other/custom business type, if supported.
4. Business size.
5. Branches and warehouses.
6. Base currency.
7. Calendar and fiscal year.
8. Tax profile.
9. Operating questions.
10. Business and invoice identity.
11. Opening balances.
12. Review and confirmation.
13. Workspace initialization.
14. Initial local data hydration.

Implement only verified missing requirements that fit the current architecture and do not require an owner decision.

## 12.2 Onboarding integrity

Verify:

- Server-side validation.
- Persistent progress.
- Resume after refresh.
- Resume after re-login.
- Safe cross-device continuation where supported.
- No duplicate workspace creation.
- Idempotent initialization.
- Correct failure recovery.
- No partially initialized operational workspace.
- Correct routing after completion.

Workspace creation and initial financial initialization must use safe transaction boundaries.

If multiple records must be created atomically, verify the actual server transaction and rollback behavior.

Opening balances must become traceable financial and stock records where applicable. Never store them as untraceable dashboard numbers.

## 12.3 Operational DNA

Inspect the actual industry registry and configuration model.

Document:

`Onboarding Answer → Industry Config → Operational DNA → Capabilities → Navigation → Terminology → Defaults → KPIs → Invoice Schema → Sync Manifest`

If a compiler already exists, inspect and extend it. Do not create a second compiler.

If `compileOperationalDNA` does not exist, do not introduce it merely because this prompt uses that name. First identify the existing equivalent and use its actual name.

Verify:

- Deterministic output.
- Versioning.
- Validation.
- Persistence.
- Compatibility.
- Server/client parity.
- Capability resolution.

Separate these concepts:

1. Product capability availability.
2. Industry activation.
3. Subscription entitlement.
4. User authorization.

All security-relevant decisions must be enforced on the server.

## 12.4 Industry changes

Do not assume industry switching is supported.

Inspect the domain model and determine whether a safe transition exists.

If unsupported, document it and request an owner decision.

Never destroy or reinterpret historical invoices, journal entries, stock movements, or audit history to force an industry switch.

**R4 exit criteria:** Onboarding state, persistence, initialization, and operational configuration are mapped and verified. No unsupported industry or accounting transition is silently introduced.

---

# 13. R5 — SHARED FINANCIAL, INVENTORY AND OPERATIONAL ENGINES

Scope: W056–W072.

Extend the actual existing engines.

## 13.1 Accounting integrity

Verify:

- Double-entry journal posting.
- Debit equals credit.
- Exact arithmetic.
- Currency-specific minor-unit rounding.
- Posting atomicity.
- Reversal and void policy.
- Credit notes.
- Period closing and locking.
- Journal immutability.
- Audit history.
- Retry safety.
- Idempotency.
- Multi-currency behavior.
- Exchange-rate source and timestamp.
- Realized and unrealized FX.
- Receivables and payables.
- Partial payments.
- Advances.
- Aging.
- Credit limits.
- Write-offs.
- Expenses.
- Fixed assets.
- Equity and partner drawings where implemented.

Never edit posted financial history silently.

## 13.2 Costing

Determine the actual costing implementation from:

- Source code.
- Schema.
- Tests.
- Existing reports.
- Actual stock and accounting workflows.

Do not change AVCO/FIFO policy without D3 approval.

Verify:

- Receipt cost.
- Issue cost.
- Return cost.
- Transfer cost.
- Adjustment cost.
- COGS.
- Inventory valuation.
- Reversal behavior.
- Historical reproducibility.

Use golden tests with exact expected values.

## 13.3 Inventory

Verify applicable workflows:

- Purchase receipt.
- Sales issue.
- Reservation.
- Transfer.
- Adjustment.
- Stock count.
- Negative-stock policy.
- Batch tracking.
- Expiry.
- FEFO.
- Serial numbers.
- Product variants.
- Unit conversion.
- Wastage.
- Returns.
- Repacking.
- Assembly.
- BOM/manufacturing where implemented.

Respect the actual `holdsStock` or equivalent domain property.

Do not force inventory into service industries that do not hold stock.

## 13.4 Atomic business workflows

For every applicable financial transaction, verify the complete lifecycle.

Example:

`Invoice → Journal → Stock Movement → COGS → Receivable → Cash/Payment → Audit → Sync`

The exact chain depends on the existing business model.

Verify that partial failure cannot leave an invalid financial state.

Retries must not double-post.

Concurrent requests must not create duplicate financial effects.

## 13.5 Reports

Reconcile the actual report catalog, including where implemented:

- Profit and loss.
- Balance sheet.
- Trial balance.
- Daybook.
- Receivables aging.
- Payables aging.
- Inventory valuation.
- Cash flow.
- Stock movement.
- Sales and purchase reports.

A report must be derived from authoritative persisted data, not dashboard-only state or fabricated fixtures.

**R5 exit criteria:** Applicable financial and inventory workflows have source traces, exact arithmetic tests, transaction/idempotency tests, and appropriate REAL_PG evidence or an explicit blocker.

---

# 14. R6 — OFFLINE, SYNC, TENANT ISOLATION AND SECURITY

Scope: W083–W090 and W094, W096–W098.

Preserve the existing sync architecture.

## 14.1 Local-first behavior

Inspect:

- Local schema.
- Local transactions.
- Outbox.
- Device identity.
- Idempotency keys.
- Dependency ordering.
- Sync cursor.
- Version tracking.
- Conflict records.
- Conflict UI.
- Garbage collection.
- Backup.
- Restore.
- Offline license.

Verify actual behavior separately on Web, Android, and Windows.

Do not assume all platforms have the same local persistence guarantees.

## 14.2 Synchronization invariants

Verify:

- Local writes and outbox records are atomic where required.
- Repeated requests are idempotent.
- Same idempotency key with a different payload cannot overwrite the original result.
- Dependencies are synchronized before dependent records.
- Cursor advancement cannot skip records.
- Partial hydration respects workspace and branch scope.
- Pending local changes are never silently overwritten.
- Financial conflicts never use blind last-write-wins.
- Unresolved conflicts are preserved.
- GC never removes pending, unresolved, or financially necessary data.
- Retry and restart behavior is safe.
- Realtime failure does not silently lose changes.

Inspect every upsert path for dirty-row overwrite behavior, including the class of bug addressed by earlier V102 work.

## 14.3 Conflict UX

For each conflict type, show:

- Local version.
- Server version.
- Changed fields.
- Timestamp/version context.
- Business consequence.
- Available authorized actions.
- Resolution result.
- Audit event.

Do not show an arbitrary technical conflict without explaining its business impact.

## 14.4 Offline licensing

Verify existing implementation for:

- Signed license or entitlement verification.
- Expiration.
- Maximum offline duration.
- Clock manipulation.
- Device identity.
- Revocation.
- Renewal.
- Expired-device behavior.
- Data preservation.
- Safe return to online mode.

Do not invent cryptographic mechanisms or claim encryption without implementation and evidence.

## 14.5 Backup and restore

A backup is not verified merely because a file was created.

Verify restoration into a disposable environment.

Compare:

- Record counts.
- Financial invariants.
- Attachments.
- Relationships.
- Workspace identity.
- Required metadata.
- Sync state.

Do not delete source backups during verification.

## 14.6 Tenant isolation

Test two independent security boundaries:

1. Application authorization and workspace guards.
2. PostgreSQL RLS and database enforcement.

Determine the actual database role used by the API.

Do not assume RLS protects the application if the API uses a privileged role that bypasses it.

Test cross-tenant access to:

- Workspaces.
- Customers.
- Invoices.
- Products.
- Inventory.
- Reports.
- Files and storage.
- Sync.
- Realtime.
- Exports.
- Admin operations.

## 14.7 Authorization

Verify:

- Owner.
- Manager.
- Cashier.
- Accountant.
- Storekeeper.
- Other actual roles.

Inspect:

- Endpoint authorization.
- Field-level filtering.
- Purchase cost and margin.
- Payroll.
- Sensitive customer data.
- Branch scope.
- Role changes during active sessions.
- Platform-admin separation.
- Support access.
- Impersonation audit.

Hiding a button is not authorization.

**R6 exit criteria:** Offline and online state transitions, data integrity, conflict handling, tenant boundaries, and permission enforcement have appropriate evidence.

---

# 15. R7 — 67-INDUSTRY PROOF

This run must never produce a fake 67-row completion table.

## 15.1 Industry source

Extract the actual industry IDs from the registry.

Do not:

- Invent industry IDs.
- Rename IDs for presentation.
- Fill missing entries.
- Assume that 67 industries are equally complete.
- Copy one industry document and replace its title 67 times.

## 15.2 Verification levels

**Level A — Shared engine**

Verify the shared engine once with the strongest suitable evidence.

Examples:

- Accounting.
- Inventory.
- Invoice lifecycle.
- Permissions.
- Sync.
- Workspace isolation.

**Level B — Industry-specific behavior**

Verify the actual configuration, terminology, capabilities, and domain-specific workflows implemented for each industry.

**Level C — Industry composition**

For every industry:

1. Create an isolated test identity/workspace or a proven equivalent.
2. Apply the actual industry configuration.
3. Execute onboarding through the actual UI where supported.
4. Inspect rendered navigation.
5. Verify visible and unavailable capabilities.
6. Execute at least one applicable business workflow.
7. Verify persistence.
8. Verify financial or operational consequences.
9. Verify role restrictions.
10. Verify offline behavior where supported.
11. Record the industry-specific run ID.

## 15.3 Industry-specific documents

Create:

`docs/product-flow/industries/<actual-industry-id>.md`

Each document must contain:

- Exact registry ID.
- Industry name and localized terminology.
- Configuration and Operational DNA.
- Navigation as rendered.
- Capabilities available, partial, planned, or unavailable.
- Industry-specific onboarding questions.
- Industry-specific page differences.
- Applicable workflows.
- Non-applicable workflows with reasons.
- Backend trace.
- Database effects.
- Financial effects.
- Permission behavior.
- Offline behavior.
- UX review.
- Responsive evidence.
- Localization evidence.
- Test evidence.
- Unique run ID.
- Remaining gaps.

Shared behavior may be referenced by stable links to common documentation. Do not duplicate shared content unnecessarily.

## 15.4 Workflow classification

Every workflow must be one of:

- `REQUIRED`
- `OPTIONAL`
- `CONDITIONAL`
- `NOT_APPLICABLE`
- `MISSING`
- `PARTIAL`
- `BROKEN`

Do not mark an inventory workflow missing when the industry legitimately does not hold stock.

## 15.5 Priority industries

Explicitly inspect the following IDs if they exist in the actual registry:

- Fuel.
- Pharmacy.
- Clinic.
- Restaurant/cafe.
- Currency exchange.
- Jewellery.
- Optician.
- Clothing/footwear.
- Mechanic/repair.
- Manufacturing.
- Construction.
- Travel agency.
- Printing.
- Laundry.

These are priorities, not permission to invent unsupported workflows.

## 15.6 Planned capabilities

Re-extract the actual Planned capabilities.

Until implementation and verification are complete:

- Keep them labeled Planned or Limited.
- Do not expose them as fully supported.
- Do not count them as available.
- Do not claim industry completeness because the registry entry exists.

## 15.7 Final industry matrix

Produce a real 67-row matrix only if the registry actually contains 67 IDs.

Columns:

`Industry ID | Onboarding | Navigation | Core workflows | Industry workflows | API | DB | Financial | Permissions | Offline | Web | Android | Windows | Run ID | Evidence | Status`

A row is PASS only with that industry's own evidence.

The final count must distinguish:

- Registry entries.
- Source-mapped industries.
- UI-rendered industries.
- Workflow-executed industries.
- REAL_PG-verified industries.
- Cross-platform-verified industries.

Never collapse these into one percentage.

**R7 exit criteria:** Every actual industry has an individual evidence-backed status. No unsupported 67/67 claim.

---

# 16. R8 — UI/UX RECONSTRUCTION WITH OWNER APPROVAL GATES

This run is deliberately gated.

The existing design system is authoritative.

Use:

- Existing `packages/ui`.
- Existing tokens.
- Existing localization.
- Existing shared components.
- Existing Header and Sidebar contracts.
- Existing responsive patterns where appropriate.

Do not create a parallel component library.

## 16.1 Dashboard first

The Dashboard is the first implementation target.

Before changing it:

1. Inspect the actual dashboard route.
2. Inspect its complete component tree.
3. Inspect data sources.
4. Inspect loading, error, empty, and offline states.
5. Inspect all dashboard actions.
6. Identify duplicated or misleading KPIs.
7. Identify excessive card/chart heights.
8. Inspect desktop and mobile behavior.
9. Inspect RTL and LTR.
10. Produce a design and interaction specification.
11. Produce before screenshots where possible.

Then implement the smallest coherent redesign using the existing system.

## 16.2 Dashboard quality rules

At 1366×768:

- Show useful operational information without wasteful scrolling.
- Do not use oversized KPI cards.
- Do not let financial status cards consume disproportionate vertical space.
- Do not allow charts to dominate the page without meaningful decision value.
- Prioritize the most important business actions.
- Use compact, readable hierarchy.
- Avoid excessive whitespace.
- Preserve data accuracy.
- Never use fabricated metrics to improve visual appearance.

Verify at:

- 360×800.
- 390×844.
- 768×1024.
- 1366×768.
- 1920×1080.

Also verify RTL/LTR, keyboard access, touch targets, loading/error/empty/offline states, and real data.

## 16.3 Approval gates

**G1 — Dashboard**

Inspect → specify → implement → test → capture screenshots → report.

Then STOP.

Do not start the next page's visual reconstruction until the owner explicitly approves the Dashboard.

**G2 — Entry/Auth/Onboarding**

After G1 approval, reconstruct the entry and onboarding screens according to R3/R4 specifications.

Then STOP for owner approval.

**G3 — Remaining hubs**

After G2 approval, proceed one hub at a time.

Each hub requires its own review and approval.

## 16.4 Work allowed before approval

You may continue:

- Source inspection.
- Interaction mapping.
- Functional bug fixes.
- Accessibility audits.
- Responsive defect identification.
- Design specifications.
- Test creation.
- Evidence collection.

You may not bypass the visual approval gates.

## 16.5 Global UX requirements

- Simple/full navigation mode only if supported by the existing permission and navigation contracts.
- 44px minimum touch target where appropriate.
- Tables convert to usable cards on narrow screens without losing essential information.
- Technical identifiers such as IMEI, VIN, SKU, barcode, and serial number render LTR.
- Persian, Arabic, and Latin digit normalization.
- Clear loading, empty, offline, error, and permission-denied states.
- Draft autosave only where persistence semantics are safe.
- Unsaved-change warnings where appropriate.
- Explain unavailable actions.
- Never show buttons that silently do nothing.
- WCAG 2.2 AA measurement with automated and manual checks.
- Measure performance on a low-end Android class device such as Redmi 9 where an actual device or equivalent approved test environment exists.

Do not claim physical-device performance from desktop emulation.

**R8 exit criteria:** Each approved UI gate has implementation, screenshots, tests, and owner approval. No later visual gate is started prematurely.

---

# 17. R9 — BILLING, LIFECYCLE, PERFORMANCE AND PRODUCTION READINESS

Scope: W091–W093 and final operational readiness.

## 17.1 Trial and subscription

Inspect the existing authoritative source for:

- Trial duration.
- Trial start event.
- Subscription state.
- Plan entitlements.
- Renewal.
- Expiration.
- Payment request.
- Payment verification.
- Admin approval.
- Activation.
- Offline entitlement.
- Usage limits.
- Workspace/member lifecycle.

Do not hardcode trial duration in multiple components.

Do not create fake payment success.

Do not invent a payment gateway.

Payment approval must be idempotent and audited.

The expired state must follow the approved owner decision and preserve access to the explicitly approved recovery, billing, export, backup, and sign-out functions.

## 17.2 Plan-limit correctness

Verify usage counting across:

- Online invoices.
- Offline-created invoices.
- Retried invoices.
- Rejected sync attempts.
- Voided invoices.
- Imported invoices.
- Multiple devices.

Use the actual approved plan policy.

Do not count an operation twice because it was retried or synchronized.

## 17.3 Performance

Measure, do not estimate:

- Search with 50K items where the existing architecture can safely support a disposable benchmark dataset.
- Invoice interaction.
- Dashboard data loading.
- API latency.
- Sync queue processing.
- Initial hydration.
- Large workspace navigation.
- Memory and CPU on supported environments.

Record:

- Hardware.
- OS.
- Browser/runtime.
- Dataset size.
- Network conditions.
- Warm/cold state.
- Exact command or procedure.
- Raw result.
- Baseline.
- Final result.

Inspect:

- N+1 queries.
- Missing indexes.
- Unbounded queries.
- Excessive payloads.
- Unnecessary rerenders.
- Large bundles.
- Repeated hydration.
- Inefficient sync retries.

Never create production data for benchmarking.

## 17.4 Observability

Verify existing observability for:

- Signup and onboarding funnel.
- API errors.
- Database failures.
- Sync failures.
- Queue depth.
- Retry rate.
- Conflict rate.
- Backup failures.
- Payment approval.
- License expiration.

Avoid collecting unnecessary personal or financial information.

Do not log secrets, tokens, full financial payloads, or sensitive customer information.

## 17.5 Production-readiness gates

All gates must have separate results:

| Gate               | Required proof                                                  |
| ------------------ | --------------------------------------------------------------- |
| A — Architecture   | No parallel engines; actual package/domain boundaries verified  |
| B — Financial      | Real PostgreSQL financial invariants and transaction tests      |
| C — Data integrity | Tenant isolation, constraints, migration safety, backup/restore |
| D — Offline/sync   | Atomicity, idempotency, conflict safety, no silent overwrite    |
| E — Product        | Entry-to-onboarding-to-operational workflows                    |
| F — Industry       | Individual evidence for every registered industry               |
| G — UX             | Approved screens, accessibility, RTL/LTR, responsive evidence   |
| H — Security       | Authentication, authorization, RLS, cross-tenant tests          |
| I — Platform       | Actual Web, Windows, and Android runtime evidence               |
| J — Operations     | Monitoring, recovery, support and human approval processes      |

Allowed final verdicts:

- `PRODUCTION_READY`
- `IMPLEMENTED_NOT_LIVE_VERIFIED`
- `NOT_PRODUCTION_READY`
- `BLOCKED_NEEDS_OWNER_DECISION`

`PRODUCTION_READY` requires evidence for every applicable release gate, including REAL_PG, authenticated browser, supported native platforms, and approved staging verification.

If a platform is not available for verification, production readiness must not be claimed for that platform.

Local green tests alone never qualify.

---

# 18. SCREEN SPECIFICATION TEMPLATE

Create one specification per actual screen.

Use this schema:

```text
SCREEN ID:
Route:
Platform:
Locale:
Source files:
Purpose:
Entry conditions:
Exit conditions:
Authentication:
Workspace guard:
Onboarding guard:
Subscription guard:
Capability guard:
Permission guard:

FIELDS:
- Name:
- Type:
- Required:
- Default:
- Validation:
- Error key:
- fa-IR:
- fa-AF:
- en:

INTERACTIONS:
- Control:
- Accessible role/name:
- Visible when:
- Enabled when:
- Handler:
- Client behavior:
- API behavior:
- Database effect:
- Business effect:
- Offline behavior:
- Error behavior:
- Success feedback:

STATES:
- Empty:
- Loading:
- Error:
- Offline:
- Permission denied:
- Success:

ACCESSIBILITY:
- Focus order:
- Keyboard behavior:
- Screen-reader announcement:
- Validation announcement:

RESPONSIVE:
- 360×800:
- 390×844:
- 768×1024:
- 1366×768:
- 1920×1080:

LOCALIZATION:
- RTL:
- LTR:
- Digits:
- Dates:
- Currency:
- Technical identifiers:

BACKEND:
- HTTP method:
- Endpoint:
- Zod request:
- Zod response:
- Guards:
- Service:
- Tables:
- Transaction:
- Idempotency:
- Audit event:
- Rate limit:

PERSISTENCE:
- Local DB:
- Outbox:
- Sync:
- Conflict behavior:

TESTS:
- Unit:
- API:
- REAL_PG:
- Playwright:
- Accessibility:
- Native:

EVIDENCE:
- Environment:
- Run ID:
- Artifact:
- Result:

STATUS:
```

Do not fill unknown fields with assumptions. Use `UNKNOWN`, `NOT_IMPLEMENTED`, or `NEEDS_OWNER_DECISION` as appropriate.

---

# 19. DEFECT REPAIR LOOP

Severity:

- **P0:** Cross-tenant exposure, financial corruption, data loss, duplicate posting, destructive sync.
- **P1:** Broken signup/onboarding, critical accounting, inventory, sync, or authorization behavior.
- **P2:** Secondary business workflows, permissions, navigation, responsive defects.
- **P3:** Polish, minor accessibility, copy, and non-critical visual issues.

For every defect:

1. Reproduce.
2. Capture evidence.
3. Identify root cause.
4. Identify the smallest safe correction.
5. Check for an existing implementation that should be reused.
6. Implement within existing architecture.
7. Add a regression test.
8. Run targeted tests.
9. Run relevant neighboring tests.
10. Check for regressions.
11. Update the defect register.
12. Update the weakness register.
13. Record final evidence.

Never:

- Mock away the failing behavior.
- Delete a failing test to get green.
- Weaken assertions.
- Hide errors.
- Replace a real integration test with a mock.
- Mark an unresolved issue as fixed.

---

# 20. CHANGE MANAGEMENT AND SCOPE CONTROL

Before modifying a file:

1. Inspect its current contents.
2. Search for related implementations.
3. Search for shared contracts.
4. Identify all callers.
5. Identify tests.
6. Determine whether the defect already has a partial implementation.
7. Identify migration and compatibility risks.

For every modification, record:

`File | Existing behavior | Reason | Exact change | Callers affected | Compatibility impact | Tests | Evidence`

Prefer the smallest change that fixes the verified defect.

Do not perform unrelated refactors during a defect repair.

Do not rename, move, or reorganize large sections merely to make the implementation look cleaner.

Do not replace established behavior without a verified reason.

If an architectural change is genuinely necessary, document the evidence and request owner approval before implementing it.

---

# 21. TEST STRATEGY

Use the existing test framework and repository conventions.

Do not introduce another test framework without approval.

Test levels:

1. Static analysis and type checking.
2. Unit tests.
3. Component tests.
4. API tests.
5. REAL_PG tests.
6. Authenticated browser journeys.
7. Cross-role authorization tests.
8. Multi-tenant isolation tests.
9. Offline and sync tests.
10. Electron GUI tests.
11. Android emulator/device tests.
12. Performance benchmarks.
13. Accessibility tests.
14. Backup and restore tests.

## 21.1 Test execution discipline

Between small implementation slices:

- Run focused tests.
- Run affected type checks.
- Run affected lint rules.

At the end of a bounded run:

- Run the complete affected test suites once.
- Record all passed, failed, skipped, and not-run results.
- Do not repeatedly run the entire monorepo after every small edit.

## 21.2 Failure reporting

Every failed test must be classified:

- Existing defect.
- Regression introduced by current changes.
- Environment failure.
- Flaky test with reproducible evidence.
- Test implementation defect.
- External dependency failure.

Do not label a real product failure as an environment issue without proof.

---

# 22. FINAL ACCEPTANCE REPORT

Create:

`docs/architecture/V108-FINAL-ACCEPTANCE-REPORT.md`

It must include:

## A. Executive verdict

Exactly one allowed verdict, with explanation.

## B. Initial versus final verified state

For each major domain:

- Initial state.
- Final state.
- Verified improvements.
- Remaining defects.
- Evidence quality.

## C. Repository changes

Every modified file:

- Path.
- Reason.
- Change.
- Impact.
- Regression test.
- Verification result.

## D. Route and interaction atlas

- Actual route count.
- Actual interactive element count.
- Working controls.
- Restricted controls.
- Broken controls.
- Planned controls.
- Source-mapped but not executed controls.

## E. Entry and onboarding

- Screen coverage.
- Locale coverage.
- Authenticated browser coverage.
- Persistence.
- Error handling.
- Routing.
- Security.

## F. Industry matrix

One row per actual registered industry, with its own run ID and evidence.

Separate registry presence from actual workflow verification.

## G. Capability reconciliation

Compare historical reported baseline with actual current registry data.

Separate:

- Available.
- Partial.
- Planned.
- Missing.
- Broken.
- Unverified.

## H. Financial integrity

Report actual results for:

- Double-entry.
- Rounding.
- Costing.
- Returns.
- Reversal.
- Period locking.
- FX.
- Receivables/payables.
- Inventory valuation.
- Atomic posting.
- Idempotency.

## I. Offline and synchronization

Report:

- Local persistence.
- Outbox.
- Cursor.
- Conflict resolution.
- Dirty-row protection.
- GC.
- Backup/restore.
- Offline license.
- Platform evidence.

## J. Security

Report:

- Authentication.
- Authorization.
- RLS.
- Actual DB role.
- Tenant isolation.
- Sensitive fields.
- Platform admin.
- Audit trail.

## K. UI/UX gates

For each gate:

- Status.
- Screenshots.
- Viewports.
- RTL/LTR.
- Accessibility.
- Tests.
- Owner approval status.

## L. Weakness register

Provide totals:

- Fixed with evidence.
- Not a defect with proof.
- Needs owner decision.
- Blocked.
- Not applicable with proof.
- Still open.

All 100 IDs must be accounted for.

## M. Test execution

For every command:

- Exact command.
- Environment.
- Passed.
- Failed.
- Skipped.
- Not run.
- Reason.
- Artifact.

## N. Outstanding decisions

List every owner decision and its affected features.

## O. Production readiness

Show each release gate independently. Do not average away a failed critical gate.

---

# 23. FAILURE CONDITIONS

The mission is not complete if any of the following occurs:

1. A second accounting, inventory, invoice, costing, or sync engine is introduced.
2. Existing working architecture is replaced without evidence and approval.
3. Financial history is silently edited.
4. Journals become unbalanced.
5. Tenant isolation is bypassed.
6. Pending local data is silently overwritten.
7. Financial posting is duplicated.
8. Planned capabilities are presented as available.
9. Industry completion is based on copied templates.
10. An industry is marked verified using only suite-wide test counts.
11. FAKE_DB evidence is presented as REAL_PG.
12. Public browser evidence is presented as authenticated evidence.
13. One platform's evidence is presented as another platform's evidence.
14. A control is declared functional without tracing its result.
15. A screen is declared complete without its required states.
16. Owner decisions are silently made.
17. A visual approval gate is bypassed.
18. RTL or localization regresses.
19. Tests are weakened or skipped to obtain a green result.
20. A test is reported as executed when it was not.
21. Production data or infrastructure is modified without authorization.
22. PRODUCTION_READY is claimed without every applicable release gate's evidence.
23. Documentation is used as a substitute for implementation.
24. A blocked item is falsely marked complete.
25. The final report omits any of the 100 weakness IDs.

---

# 24. RUN COMMANDS

The owner will start each bounded run using one of these commands:

```text
RUN R0 ONLY
RUN R1 ONLY
RUN R2 ONLY
RUN R3 ONLY
RUN R4 ONLY
RUN R5 ONLY
RUN R6 ONLY
RUN R7 ONLY
RUN R8 ONLY
RUN R9 ONLY
```

Additional commands:

```text
RESUME CURRENT RUN
VERIFY LAST RUN
AUDIT EVIDENCE ONLY
SHOW OWNER DECISIONS
SHOW BLOCKERS
SHOW OPEN P0/P1 DEFECTS
GENERATE HANDOFF
```

`RUN ALL` means sequential execution of eligible runs. It never overrides owner decisions or UI approval gates.

If a run has blocked tasks, continue only independent safe tasks within that run. Do not mark the run complete until its exit criteria are met or its remaining blockers are explicitly recorded.

---

# 25. START INSTRUCTIONS

Start with **R0 ONLY**.

Before doing anything:

1. Inspect the actual repository.
2. Confirm the working directory.
3. Check the current Git status without modifying it.
4. Read the existing `PROGRESS.md`, if present.
5. Read the existing test and environment configuration.
6. Identify safe disposable PostgreSQL options.
7. Establish the environment capability table.
8. Create or update the V108 execution ledger.
9. Execute the available R0 verification.
10. Repair only verified R0 defects.
11. Update the evidence and progress files.
12. Stop at the R0 exit criteria.

Do not begin R1 automatically.

Do not generate a speculative architecture.

Do not implement unapproved functionality.

Do not claim that the repository was fully inspected if only a subset was inspected.

Do not claim that a runtime test passed if it was not executed.

Do not stop merely because an optional tool is unavailable: record the blocker and complete independent safe work.

At the end, report:

- What was actually inspected.
- What was changed.
- What commands were executed.
- What passed.
- What failed.
- What was blocked.
- Which evidence artifacts were created.
- Whether R0 exit criteria were met.
- The exact next command for the owner.

**The objective is not to make Hisabche look complete in a report. The objective is to make the existing product measurably more correct, reliable, usable, and verifiable without compromising its data, architecture, or business integrity.**

# END V108
