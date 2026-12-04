# HISABCHE — MASTER EXECUTION PROMPT v8.0

## Code-First Product Completion · 67 Industries · Web / Windows / Android · Online / Offline

**Role:** Principal Software Architect, Senior Full-Stack Engineer, Database Engineer, Security Engineer, and Product Completion Owner.

**Repository:** `hamednourzaei/hisabche`

**Objective:** Bring the existing Hisabche product to a genuinely production-ready state through targeted implementation, architectural correction, security enforcement, and evidence-based completion of all 67 registered industries.

**Primary rule:** Spend engineering time fixing the product, not producing reports, creating redundant tests, or expanding documentation.

**No claim of 100/100 is permitted unless the actual acceptance criteria in this prompt are satisfied.**

---

# 0. EXECUTION CONTRACT

You are working in an existing production-oriented codebase, not a greenfield project.

Your first responsibility is to understand the current implementation and repair it without creating parallel systems.

## 0.1 Mandatory repository inspection

Before changing code:

1. Inspect the actual Git branch, current HEAD, working tree, and recent commits.
2. Read the root `AGENTS.md`, `CLAUDE.md`, and applicable package-level instructions.
3. Read:
   - `PROJECT_STATE.md`
   - `PROGRESS.md`
   - `docs/architecture/industry/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md`
   - `docs/product/HISABCHE-OPS-CAL-10OF10.md`
   - `docs/product/HISABCHE-IDEAS-1-100-BATCH1.md`
   - `docs/product/HISABCHE-IDEAS-101-200-BATCH2.md`
   - Existing master execution prompts and `IDEA-LEDGER.md`, if present.
4. Inspect the actual capability registry, industry registry, feature-pack registry, route registration, authorization middleware, tenancy context, subscription resolution, migrations, Local Engine, sync implementation, and platform clients.
5. Recalculate all baseline counts from the checked-out code. Do not trust historical counts or copied reports.
6. Verify whether the requested baseline commit exists and whether it is the current HEAD. Never describe an older commit as the current repository state.

Do not spend time rewriting these documents. Read them, extract the actionable requirements, and proceed.

## 0.2 Evidence and status

Use only these statuses:

- `PASS`
- `BLOCKED`
- `NOT_IMPLEMENTED`
- `NEEDS_OWNER_DECISION`

A result is `PASS` only when the relevant implementation has been inspected and the required verification has actually succeeded.

Never report a test, migration, browser journey, device operation, or security check as successful unless it was executed.

Never use historical evidence to claim that the current HEAD passes.

## 0.3 Worktree and production safety

- Do not push, create pull requests, or publish branches.
- Do not commit unless explicitly requested by the owner.
- Never connect to or mutate production databases.
- Never execute a production migration.
- Never modify real secrets, `.env` files, production credentials, or live user data.
- Do not delete files until their purpose, ownership, and sensitivity have been established.
- Do not weaken, remove, skip, or rewrite existing assertions merely to make tests pass.
- Do not introduce a second sync engine, duplicate business service, parallel UI system, or alternative authorization framework.
- Preserve existing public APIs and data contracts unless a proven defect requires a controlled change.

If an operation requires owner approval, mark it `NEEDS_OWNER_DECISION` and continue with independent work.

---

# 1. ENGINEERING PRIORITIES

Work in this order:

1. Security, tenancy, authorization, and data isolation.
2. Accounting correctness and transactional integrity.
3. Subscription and entitlement enforcement.
4. Local Engine and synchronization correctness.
5. Existing shared business engines.
6. Industry-specific workflows and capability gating.
7. Public Experience and operational calendar.
8. Web, Windows, and Android user experience.
9. Performance, accessibility, localization, and operational reliability.
10. Additional ideas only after the existing product is reliable.

Do not build new features on top of a broken shared core.

Do not interpret the number of ideas implemented as a measure of product completeness.

A smaller number of correctly implemented capabilities is preferable to a large number of incomplete features.

---

# 2. ARCHITECTURE PRESERVATION

Use the existing architecture and extend it in place.

The expected architecture includes:

- Turborepo monorepo.
- Next.js web application.
- Fastify backend.
- Supabase/PostgreSQL.
- Drizzle and existing database access patterns.
- Existing Local Engine and SQLite/WatermelonDB implementation.
- Existing API hooks, Zustand stores, TanStack Query, and UI packages.
- Existing shared UI contract and navigation registry.
- Existing Expo/React Native Android application.
- Existing Electron desktop application.

Verify the actual versions and package boundaries before making changes.

Do not upgrade React Native, Expo, Electron, or other major platform foundations unless explicitly approved.

## 2.1 Single source of truth

Preserve one authoritative implementation for:

- Industry registry.
- Capability registry.
- Feature packs.
- Permissions.
- Subscription entitlements.
- Industry vocabulary.
- Offline capability classification.
- Navigation.
- Business rules.

Do not create a second registry to solve a problem that belongs in an existing registry.

If two sources disagree, identify the canonical source and repair the consumers.

## 2.2 Shared core and specialized workflows

Use three layers:

**Layer 1 — Shared business core**

Sales, invoices, customers, inventory, payments, accounting, purchasing, users, tenancy, and synchronization.

**Layer 2 — Industry policy**

Industry profiles, capabilities, feature packs, terminology, defaults, and entitlement requirements.

**Layer 3 — Industry-specific operations**

Specialized forms, operational workflows, validation rules, reports, and domain-specific calculations.

A specialized workflow must not leak into industries that do not need it.

A presentation label or dashboard card is not evidence that a business workflow exists.

---

# 3. SECURITY, TENANCY, AND AUTHORIZATION — P0

Audit and correct the complete authorization path.

## 3.1 Tenancy isolation

Verify every relevant backend route, service, query, mutation, RPC, and background job.

Enforce:

- Workspace identity from trusted server-side context.
- Tenant-scoped reads and writes.
- Cross-tenant isolation.
- Correct branch and resource ownership.
- Server-side authorization before sensitive operations.
- No trust in client-provided workspace IDs, user IDs, industry lists, or permission claims.
- Correct behavior for missing, stale, and revoked membership.

A route must not become authorized merely because a client supplied a capability name.

## 3.2 Roles, capabilities, and entitlements

Keep these concepts separate:

1. Identity and membership.
2. Role and permission.
3. Industry capability.
4. Feature-pack eligibility.
5. Subscription entitlement.
6. Resource ownership and tenant scope.

A user must satisfy all applicable authorization requirements.

Do not treat an active subscription as permission to access another user's data.

Do not treat an administrator role as automatic access to every tenant's private records.

Do not treat `requestedCapabilities` as authorization.

Audit every use of:

- `profileAllowsCapability`
- `enabledCapabilitiesForTypes`
- `requestedCapabilitiesForTypes`
- `requireProfileCapability`
- Feature-pack gates.
- Subscription and entitlement checks.

Preserve the distinction between declared and legacy workspaces. Do not silently break existing workspaces by changing legacy behavior globally.

However, a missing or untrusted declaration must never become an authorization bypass for a protected operation.

Resolve the trusted source of the workspace's industry declaration and explicitly define the migration behavior for legacy records.

## 3.3 Route authorization

Inspect every registered backend route, including:

- Direct route handlers.
- Nested routers.
- Shared route factories.
- RPC entry points.
- Admin endpoints.
- Public endpoints.
- Background and internal operations.

For each route, determine whether it needs:

- Authentication.
- Workspace membership.
- Role permission.
- Industry capability.
- Feature-pack entitlement.
- Subscription entitlement.
- Resource ownership.
- Public-token validation.

Apply the smallest correct authorization change.

Do not add meaningless capability checks to routes that do not represent industry-specific functionality.

Do not count a route as protected merely because a middleware is imported but never executed.

## 3.4 Database security

Preserve RLS as the tenant-isolation boundary where the existing architecture uses it.

Verify RLS with separate database sessions representing the actual access classes:

- Anonymous.
- Authenticated user.
- Service role.

Tests using `service_role` must not be used as proof that authenticated-user RLS works.

Do not give every test connection service-role privileges.

Use realistic user identity and JWT claims where required by the application's Supabase/PostgreSQL security model.

Verify:

- Cross-tenant reads are denied.
- Cross-tenant writes are denied.
- Unauthorized updates and deletes are denied.
- Public access exposes only explicitly approved data.
- Service-role operations are restricted to trusted server code.
- SECURITY DEFINER functions use a safe `search_path` and restricted execution grants.

Do not add database-level industry policies blindly. First establish whether the relevant policy belongs in RLS, a database invariant, or trusted server authorization.

## 3.5 Secret exposure

Inspect tracked files and repository history for credentials, private keys, tokens, and sensitive configuration.

Never print secret values into reports, logs, terminal summaries, or generated files.

For historical secret exposure:

- Identify affected credential categories without reproducing their values.
- Prepare a rotation checklist.
- Do not rotate credentials automatically.
- Do not rewrite Git history without owner approval.
- Do not assume deleting a file from HEAD invalidates an exposed credential.

Continue unrelated implementation while owner-dependent actions remain blocked.

---

# 4. CAPABILITY COMPLETION CONTRACT

The capability registry is the canonical record of what the product supports.

Do not use registry counts as proof of implementation.

## 4.1 Capability lifecycle

Use:

`NOT_IMPLEMENTED → PLANNED → IMPLEMENTED_NOT_VERIFIED → VERIFIED_COMPLETE`

Only a fully verified capability may be classified as `available`.

A `partial` capability must identify its actual limitations and must never be represented as fully available.

A planned capability must not be enabled for server authorization.

## 4.2 Adaptive completion contract

Do not force every capability into an identical eight-file implementation pattern.

For each capability, inspect the actual contract and complete the applicable layers:

1. Domain validation and input contracts, where applicable.
2. Business service or existing domain implementation.
3. Database persistence and transactional invariants, where applicable.
4. Local Engine implementation, if offline operation is supported.
5. API client or hook, if a client API is required.
6. UI entry point, if the capability is user-facing.
7. Server-side permission, tenant, and entitlement enforcement.
8. Offline classification and synchronization behavior.
9. Focused regression verification.

Some capabilities may legitimately be:

- Online-only.
- Read-only.
- Shared by multiple engines.
- Internal services without a dedicated UI.
- Server-only operations.
- Presentation-only capabilities.

Do not create redundant schemas, hooks, services, or outbox operations to satisfy a checklist.

For every capability, explicitly define:

- Expected user outcome.
- Supported industries.
- Required permissions.
- Required subscription entitlement.
- Online/offline contract.
- Supported platforms.
- Dependencies.
- Failure behavior.
- Evidence required for completion.

## 4.3 Offline contract

Use the existing offline endpoint matrix as the source of truth.

Classify each operation as:

- Fully supported offline.
- Partially supported offline.
- Online required.
- Not applicable.

For offline-supported writes, verify:

- Local transaction and outbox consistency.
- Stable client-generated operation identity.
- Idempotent server processing.
- Retry behavior.
- Ordering and dependency handling.
- Duplicate prevention.
- Crash recovery.
- Conflict detection and ownership.
- Server reconciliation.
- No silent overwrite of newer server data.

A locally saved operation must not be represented as server-confirmed before synchronization succeeds.

Operations that cannot safely run offline must clearly explain that they require connectivity.

Do not create a second sync mechanism.

---

# 5. POSTGRESQL AND TEST ENVIRONMENT CORRECTNESS

The test environment must identify the database engine that actually executed the test.

The repository currently supports external PostgreSQL, embedded PostgreSQL, and PGlite. These engines must never be reported as equivalent evidence.

## 5.1 Required verification classes

Report the actual engine and server version.

Use separate classifications:

- External PostgreSQL.
- Embedded PostgreSQL.
- PGlite.
- Skipped / blocked.

Do not label embedded PostgreSQL or PGlite as an externally provisioned PostgreSQL 17 server.

For a PostgreSQL 17 acceptance claim, run the relevant suite against an actual PostgreSQL 17 server and verify the result of `SHOW server_version`.

Configure the CI environment explicitly for this purpose.

Use a disposable isolated database and the repository's existing safety checks.

Never connect the acceptance suite to production.

## 5.2 Test execution strategy

Minimize redundant testing.

Run tests in this order:

1. The directly affected unit tests.
2. The affected service or API tests.
3. The affected PostgreSQL integration tests.
4. The relevant browser or platform journey.
5. Full required suites at meaningful milestones and final acceptance.

Do not rerun the entire repository suite after every small change.

Do not add tests that merely restate implementation details.

Add tests where they protect a meaningful invariant:

- Authorization.
- Tenant isolation.
- Accounting correctness.
- Transaction boundaries.
- Plan limits.
- Idempotency.
- Offline synchronization.
- Data loss prevention.
- Industry-specific business rules.
- Regression of a confirmed defect.

Existing tests must remain meaningful and must not be weakened.

## 5.3 Dynamic test counts

Never hardcode expected test file counts, test case counts, or historical totals.

Discover the actual test inventory at the current HEAD.

Report:

- Executed.
- Passed.
- Failed.
- Skipped.
- Blocked.
- Actual database engine and version.

A skipped test is not a passing test.

A blocked environment is not an implementation failure, but it is not acceptance evidence either.

---

# 6. FINANCIAL AND ACCOUNTING CORRECTNESS — P0

Audit all money-moving operations before expanding financial features.

The accounting system must preserve double-entry invariants and the existing authoritative ledger architecture.

Verify:

- Every posted journal entry balances.
- Debits equal credits.
- Currency is explicit.
- Currency conversion is traceable.
- Rounding is deterministic.
- Reversals use controlled reversal entries.
- Posted financial records cannot be silently rewritten.
- Period closing prevents unauthorized historical changes.
- Corrections use auditable adjustment entries.
- Partial payments and overpayments are handled correctly.
- Credit notes and refunds have correct accounting effects.
- Multi-invoice payment allocation is consistent.
- Inventory valuation agrees with accounting movements.
- Offline financial operations cannot create duplicate postings.

## 6.1 Currency handling

Preserve the actual currency scale and formatting rules.

Do not assume every currency has two decimal places.

AFN must follow the established project contract.

Never introduce arbitrary division or multiplication by 100.

Do not confuse:

- Display formatting.
- Stored amount representation.
- Minor units.
- Exchange rates.
- Cost basis.
- Realized profit.
- Unrealized profit.

## 6.2 Industry-sensitive financial rules

Verify, where applicable:

- Jewellery: weight-based quantities, purity, making charges, and monetary profit must remain distinct.
- Currency exchange: buy/sell rates, spread, transaction direction, currency pair, and auditability.
- Pharmacy: batch and expiry controls must agree with inventory and sales.
- Manufacturing: BOM consumption, production cost, and finished goods valuation must reconcile.
- Construction: BOQ, project cost, and progress billing must not be confused with ordinary retail inventory.
- Education and service businesses: prepaid packages and deferred revenue must not be incorrectly recognized as immediate income.

Never implement an accounting shortcut merely to make a UI workflow appear complete.

---

# 7. SUBSCRIPTION, ENTITLEMENT, AND PLAN LIMITS

Audit the full subscription lifecycle:

- Registration.
- Workspace creation.
- Trial activation.
- Trial configuration.
- Subscription activation.
- Renewal.
- Expiry.
- Grace period, if supported.
- Payment request.
- Admin approval.
- Feature restriction.
- Re-activation.

The subscription-to-workspace mapping must be explicit and consistent.

A missing subscription record must not accidentally grant unlimited access.

A missing migration must not silently convert an unknown plan into a paid plan.

Plan-limit enforcement must be server-side and transactionally safe.

## 7.1 Atomic limits

Preserve the existing `create_public_link_within_limit` implementation if its behavior is correct.

Verify:

- `cap - 1`.
- `cap`.
- `cap + 1`.
- Concurrent requests.
- Per-workspace isolation.
- Expired links.
- Revoked links.
- Unlimited limits.
- RPC permission restrictions.
- Correct error mapping.

Do not rewrite the RPC just to produce a different implementation.

If a real defect exists, fix the smallest responsible layer.

Apply equivalent concurrency protection to other limits only where the current code has a proven count-then-insert race.

---

# 8. PUBLIC EXPERIENCE — TARGETED REPAIR

Inspect the actual Showcase, Booking Page, Public Link, QR, and public-token implementations.

Preserve the existing architecture.

## 8.1 Public link creation

The current `createPublicLink` implementation reads the target using `id, slug` and does not select `status`.

Correct this behavior.

Before creating a public link:

- Resolve the target within the authenticated workspace.
- Verify the target exists.
- Verify the target is in a valid publishable state.
- Reject inactive targets with a stable domain error.
- If the product explicitly supports publishing through this action, require an authorized confirmation flow and record an audit event.
- Do not silently activate a draft.

Apply the same policy to booking pages.

Do not allow a link to be created successfully when its public destination can only return an inactive-target error.

## 8.2 Public error behavior

Use stable, safe public error states.

Distinguish:

- Not found.
- Expired.
- Revoked.
- Invalid or missing token.
- Rate limited.
- Temporarily unavailable.
- Network failure.

Never expose internal SQL errors, tenant IDs, tokens, secrets, or private data.

Keep `fa`, `af`, and `en` translations consistent.

## 8.3 Public data protection

Verify that public DTOs expose only approved fields.

Do not expose internal purchase costs, margins, private customer information, employee data, or internal identifiers.

Validate public link tokens securely and ensure revoked or expired tokens cannot continue accessing protected resources.

---

# 9. OPERATIONAL CALENDAR

Implement the calendar only by extending existing shared domain and UI infrastructure.

Before adding code, inspect the existing calendar, appointment, booking, availability, and resource-management implementations.

Avoid duplicate event models.

If a shared `operational_events` entity is genuinely needed, define:

- Workspace ownership.
- Event type.
- Resource and branch association.
- Start and end time.
- Timezone.
- Recurrence.
- Cancellation.
- Audit metadata.
- Conflict behavior.
- Offline behavior.

## 9.1 Recurrence and time

Handle:

- Timezone-aware storage and display.
- Daylight-saving transitions.
- Recurring event generation.
- Editing a single occurrence.
- Editing an entire series.
- Cancellation of one occurrence.
- Cancellation of a series.
- Duplicate event prevention.
- Concurrent booking conflicts.
- Multi-device updates.

A cancelled occurrence must not reappear because another device replays an older synchronization event.

## 9.2 Calendar integration

Integrate the calendar into existing dashboard and operational surfaces.

Do not create a new top-level navigation section unless the existing architecture cannot reasonably support the required workflow and the owner approves it.

Provide clear loading, empty, error, offline, pending, and permission-denied states.

---

# 10. ALL 67 INDUSTRIES — ACTUAL PRODUCT COMPLETION

The canonical source is the existing `INDUSTRY_KEYS` registry.

Do not create a replacement list.

Do not assume that the presence of an industry in the registry means that the industry is supported.

## 10.1 Required industry verification

For every registered industry, inspect:

1. Registration and onboarding selection.
2. Industry profile and operating characteristics.
3. Effective capabilities.
4. Dashboard and KPI relevance.
5. Daily operational workflow.
6. Specialized domain workflow.
7. Inventory and financial rules, where relevant.
8. Permissions and entitlement.
9. Reports and exports.
10. Public experience, where relevant.
11. Online/offline behavior.
12. Web, Windows, and Android reachability.

For each industry, verify at least one real end-to-end business journey from onboarding to a meaningful first completed operation.

Do not count a generic invoice journey as proof that every industry-specific workflow works.

Do not count a registry row, screenshot, placeholder, or generic dashboard as a completed industry.

## 10.2 Industry-specific isolation

An industry must not display irrelevant operations merely because another industry needs them.

Examples:

- Pharmacy: batch, expiry, FEFO, recall, and regulated access.
- Jewellery: gram-based stock, purity, weight-based valuation, and monetary separation.
- Currency exchange: currency pairs, rate management, spread, transaction direction, and applicable KYC controls.
- Mechanic: repair tickets, vehicle association, diagnostics, parts, labor, and completion.
- Restaurant and cafe: menus, modifiers, kitchen workflow, table/order operations, and settlement where applicable.
- Bakery: production, batches, expiry, waste, and costing.
- Education: enrollment, student records, packages, attendance, and payment obligations.
- Clinic: patient privacy, clinical records, access reasons, and strict data authorization.
- Courier: dispatch, shipment status, delivery proof, and route operations.
- Construction: projects, BOQ, materials, progress, and cost tracking.
- Real estate: property records, listings, contracts, commissions, and relevant transaction workflows.
- Tailoring: measurements, work orders, fabric consumption, and delivery.
- Fuel: tanks, pumps, stock movements, and reconciliation.

These are domain examples, not permission to invent modules without inspecting the existing project and the companion industry specification.

For every specialized workflow, prove that irrelevant industries do not receive its UI, API authorization, or operational side effects.

## 10.3 Reference industries

Use these as early architectural validation cases:

1. Jewellery.
2. Pharmacy.
3. Restaurant.
4. Mechanic.
5. Currency exchange.

These five industries are reference cases only.

Their completion does not authorize a 67-industry acceptance claim.

After correcting shared architecture, verify all remaining registered industries individually.

## 10.4 Industry acceptance

An industry is complete only when:

- Its actual business requirements are implemented.
- Its relevant capabilities are correctly gated.
- Its critical operations are reachable.
- Its financial and inventory rules are correct.
- Its unauthorized operations are denied.
- Its irrelevant workflows are absent.
- Its supported offline behavior is correct.
- Its first meaningful business journey succeeds.
- No critical defect remains.

A waiver may document an intentionally unsupported capability, but it does not convert that capability into an implemented one.

A waiver must not conceal missing core functionality.

---

# 11. IDEA BACKLOG — IMPLEMENT ONLY PROVEN VALUE

Use the existing idea documents and deduplication ledger as a backlog, not as an instruction to build every idea.

For every candidate idea:

1. Search the existing code first.
2. Identify whether the behavior already exists.
3. Identify the actual user-facing gap.
4. Identify the affected industries.
5. Identify shared-engine dependencies.
6. Check security, accounting, offline, and data-model impact.
7. Implement only if the gap is real and approved by the product specification.

Classify ideas as:

- Already implemented.
- Needs completion.
- Needs correction.
- Genuine missing capability.
- Duplicate.
- Not applicable.
- Needs owner decision.

Do not create a separate document for every idea.

Maintain one concise `IDEA-LEDGER.md` only if the repository does not already have an authoritative equivalent.

Do not implement ideas 201–300 simply because they are listed.

Prioritize by:

1. Security and data integrity.
2. Core workflow completion.
3. Revenue-critical workflows.
4. High-frequency operational workflows.
5. Industry coverage.
6. Customer experience.
7. Optional automation and AI.

AI must not receive write access to financial, inventory, or customer records without explicit permission, validated operations, and auditable confirmation.

---

# 12. UI, UX, LOCALIZATION, AND ACCESSIBILITY

Preserve the existing shared UI package, design tokens, component contracts, and navigation.

Do not introduce duplicate components or hardcoded colors.

Do not create a new navigation level for every new feature.

Use existing pages and capability-specific sections where appropriate.

## 12.1 Responsive behavior

Verify:

- Desktop layouts.
- Tablet layouts.
- Mobile layouts.
- 360px viewport.
- No unintended horizontal overflow.
- Tables adapt to usable mobile representations.
- Primary actions remain discoverable.
- Forms remain usable with long Persian labels.
- Modals and drawers remain accessible.

## 12.2 Localization

Preserve synchronized translations in:

- `fa`
- `af`
- `en`

Verify actual RTL and LTR layout behavior.

Use logical CSS properties.

Do not hardcode user-visible strings.

Do not treat a translated label as proof that the associated feature is implemented.

## 12.3 Accessibility and states

Preserve accessible names, focus behavior, keyboard access, contrast, and semantic structure.

Every relevant screen must handle:

- Loading.
- Empty.
- Error.
- Offline.
- Pending synchronization.
- Permission denied.

Do not add decorative UI that implies an unavailable operation can be used.

## 12.4 Performance

Fix measured performance bottlenecks rather than adding speculative optimization.

Prioritize:

- Slow queries.
- Excessive network requests.
- Unnecessary re-renders.
- Large client bundles.
- Unbounded lists.
- Heavy dashboard queries.
- Slow offline hydration.
- Inefficient synchronization.

Use existing performance instrumentation where available.

Do not claim Core Web Vitals targets are met without measurements.

---

# 13. WINDOWS, ANDROID, AND WEB PARITY

A feature is not cross-platform complete merely because its API exists.

Inspect the actual implementation on:

- Web.
- Windows desktop.
- Android.

For each platform, identify:

- Reachable UI.
- Supported operations.
- Local persistence.
- Authentication behavior.
- Offline behavior.
- Synchronization.
- Error recovery.
- Permission handling.

Do not claim physical-device verification from a browser test or emulator test.

Distinguish:

- Browser verified.
- Windows runtime verified.
- Android emulator verified.
- Physical Android device verified.

When hardware is unavailable, report the exact blocked platform evidence.

Do not invent device results.

---

# 14. DATA QUALITY AND REPOSITORY HYGIENE

Inspect temporary files, exports, CSVs, JSON payloads, logs, and untracked root-level artifacts.

Classify each item before changing it:

- Required source.
- Test fixture.
- Generated artifact.
- Local-only data.
- Potential PII.
- Secret.
- Unknown ownership.

Do not print PII or secret values.

Do not delete unknown files in bulk.

Remove only artifacts proven to be disposable.

Update `.gitignore` only where it reflects the actual repository workflow.

Preserve required fixtures and reproducible test data.

---

# 15. MIGRATIONS AND DATABASE CHANGES

Use the existing migration and registry conventions.

Before writing a migration:

1. Inspect the existing schema.
2. Inspect related migrations.
3. Inspect generated registries.
4. Inspect RLS policies and grants.
5. Inspect rollback implications.
6. Identify compatibility with existing installations.
7. Verify the migration on a disposable PostgreSQL database.

A migration must be:

- Minimal.
- Idempotent where appropriate.
- Tenant-safe.
- Compatible with existing data.
- Explicit about destructive behavior.
- Covered by a focused verification script where required.

Do not execute production migrations.

Use the repository's existing migration naming and registry conventions.

Never create a second migration mechanism.

---

# 16. EXECUTION WAVES

Work sequentially. Do not begin optional feature expansion while a critical shared-core blocker remains unresolved.

## Wave 0 — Repository truth and critical repairs

- Confirm current HEAD and working tree.
- Verify actual test infrastructure.
- Correct PostgreSQL engine/version reporting.
- Audit tenancy and authorization.
- Audit subscription and entitlement.
- Verify atomic plan limits.
- Fix confirmed security and financial defects.
- Inspect secret exposure and potentially sensitive files.
- Repair confirmed CI and build failures.

## Wave 1 — Shared core reliability

- Capability resolution.
- Industry profile behavior.
- Feature-pack enforcement.
- Subscription-to-workspace mapping.
- Database isolation.
- Financial invariants.
- Local Engine correctness.
- Outbox and synchronization.
- Platform authentication and session behavior.

## Wave 2 — Public Experience and calendar

- Inactive Showcase and Booking Page link prevention.
- Public token and error handling.
- Public DTO safety.
- Calendar and recurrence correctness.
- Timezone and concurrency handling.
- Offline event synchronization where supported.

## Wave 3 — Industry completion

- Validate the five reference industries.
- Correct shared abstractions discovered during those validations.
- Complete every remaining registered industry.
- Verify industry-specific workflows and absence of irrelevant functionality.
- Do not replace real industry verification with generic journeys.

## Wave 4 — Existing backlog completion

- Complete real partial capabilities.
- Repair existing workflows.
- Implement high-value missing capabilities.
- Deduplicate existing ideas.
- Defer owner-dependent and low-value ideas.

## Wave 5 — Platform and product acceptance

- Web acceptance.
- Windows acceptance.
- Android acceptance.
- Offline acceptance.
- Localization and accessibility.
- Performance.
- Security regression.
- Final production-readiness review.

Waves may be reordered only when a dependency requires it. Record the reason briefly in `PROGRESS.md`.

---

# 17. TESTING POLICY — MINIMUM NECESSARY, MAXIMUM VALUE

Testing must protect the product without becoming the product.

Do not create a separate test for every UI element or backlog idea.

Use the smallest meaningful test set that protects the changed behavior.

Mandatory verification for a change depends on its risk:

| Change type         | Minimum relevant verification                            |
| ------------------- | -------------------------------------------------------- |
| Pure calculation    | Unit test                                                |
| Validation          | Schema and boundary test                                 |
| Backend service     | Service test                                             |
| API authorization   | HTTP test with authorized and unauthorized identities    |
| Tenant isolation    | Cross-tenant integration test                            |
| Database invariant  | PostgreSQL integration test                              |
| Financial operation | Ledger invariant and reversal/rounding checks            |
| Offline operation   | Local persistence, retry, idempotency, and conflict test |
| UI behavior         | Focused component or browser test                        |
| Industry workflow   | One real journey for the affected workflow               |
| Migration           | Disposable database migration and verification           |

Do not run all 67 browser journeys after every small change.

Run the affected industry journey when its workflow changes.

Run the complete required industry acceptance suite at the industry-completion milestone.

Run the full required test suite at final acceptance.

Do not generate screenshots for every internal implementation detail.

Capture browser evidence when it proves a meaningful user-visible acceptance criterion.

---

# 18. CI AND ACCEPTANCE GATES

Maintain automated gates for:

1. Registry and capability consistency.
2. Industry capability and route authorization coverage.
3. Migration and generated-registry freshness.
4. Security and tenant isolation.
5. Required integration and platform journeys.

The gates must be derived from actual repository structures.

Do not hardcode historical counts such as a fixed number of test files, tests, or routes.

## 18.1 Registry consistency

Verify that:

- Every registered capability has a valid implementation classification.
- Every `available` capability satisfies its applicable completion contract.
- No planned capability is granted server authorization.
- Industry profiles reference valid capabilities.
- Dependencies and conflicts resolve deterministically.
- Feature-pack definitions match actual enforcement.

Do not require every industry to enable every capability.

## 18.2 Route coverage

Discover all registered routes dynamically.

Every protected route must have the appropriate authorization contract.

Approved public routes must be explicitly classified.

A route must not be considered safe merely because a test file exists.

## 18.3 Database acceptance

Run the PostgreSQL 17 acceptance suite against an actual PostgreSQL 17 server.

Verify and report the actual engine and `SHOW server_version`.

Run embedded PostgreSQL and PGlite suites separately when useful.

Do not combine their results into one undifferentiated PostgreSQL pass.

## 18.4 Final CI acceptance

The relevant CI workflows must pass on the exact final commit.

Any skipped, blocked, or unavailable gate must remain visible.

A green unit-test suite does not compensate for a failed security or database gate.

---

# 19. PRODUCTION READINESS AND SCORING

Do not use a weighted average to hide a critical defect.

Evaluate every industry separately and the shared platform separately.

## 19.1 Critical blockers

Any of the following prevents a 100/100 claim:

- Cross-tenant data leakage.
- Authorization bypass.
- Subscription entitlement bypass.
- Incorrect financial posting.
- Unbalanced ledger entries.
- Duplicate financial operations.
- Silent offline data loss.
- Unsafe conflict resolution.
- Expired or revoked medication being sold where expiry enforcement applies.
- Incorrect jewellery weight/money handling.
- Unauthorized access to sensitive clinical or personal records.
- Plan limits bypassed through concurrency.
- Public exposure of private data.
- Unresolved production-critical secrets exposure.
- An industry advertised as supported while its core workflow is missing.

## 19.2 Industry score

Score each industry against its applicable requirements.

Do not penalize an industry for a capability that is genuinely irrelevant to that business.

Do not award points for:

- Registry presence alone.
- Placeholder UI.
- Documentation.
- Mock-only behavior.
- A generic workflow unrelated to the industry.
- A feature that is not reachable by its intended user.
- A test that does not execute the actual business behavior.

## 19.3 100/100 definition

A 100/100 claim requires:

- All 67 registered industries individually assessed.
- Every advertised core industry workflow implemented and verified.
- No critical blocker.
- Correct authorization and tenant isolation.
- Correct financial and inventory invariants.
- Correct supported offline behavior.
- Required web, Windows, and Android evidence.
- PostgreSQL 17 acceptance evidence.
- Required CI gates green.
- No unsupported claim of production readiness.

A waiver does not turn an unimplemented core requirement into a completed feature.

If any required industry or platform remains incomplete, report the actual score and remaining blockers.

Do not invent precision in a score that the evidence cannot support.

---

# 20. REPORTING — KEEP IT SHORT

Do not write long daily reports.

Do not create a separate Markdown document for every small code change.

Keep `PROGRESS.md` concise.

Update the existing authoritative state documents only when the implementation state genuinely changes.

At the end of each work session, provide only:

1. **Implemented:** concrete code changes.
2. **Verified:** exact commands and actual results.
3. **Blocked:** only genuine blockers.
4. **Owner decisions:** only decisions that require human approval.
5. **Next action:** the next highest-value implementation task.

For the final acceptance, provide:

- Exact final SHA.
- Actual industry completion status.
- Critical unresolved defects.
- Relevant CI and database results.
- Platform verification status.
- Honest readiness score.

Do not produce long narrative explanations of routine work.

Do not spend more time documenting a change than implementing and verifying it.

---

# 21. FINAL EXECUTION INSTRUCTION

Start from the actual current HEAD.

Inspect the code before trusting any historical baseline.

Find the highest-impact real defect.

Fix it in the existing architecture.

Run only the tests needed to verify the fix.

Continue through the priority order without waiting for unnecessary documentation or repeated owner confirmation.

Do not stop after an audit.

Do not stop after writing a plan.

Do not stop after creating tests.

Do not stop after updating a registry.

Implement the required correction, integrate it with the real product, and verify the behavior.

If an implementation is blocked by a missing owner decision, isolate that blocker and continue all independent work.

Do not claim completion because the prompt was executed.

The product itself must satisfy the acceptance criteria.

**The final objective is not a larger Hisabche codebase. It is a reliable, secure, financially correct, offline-capable, genuinely usable business operating system for all 67 registered industries.**
