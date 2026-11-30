# HISABCHE V8 — RUN-TO-COMPLETION EXECUTION DIRECTIVE

## Resume From Current Working Tree · Complete Waves 1–7 · No Unnecessary Stops

**Execution Mode:** Autonomous · Source-First · Implementation-Mandatory · Sequential Waves · Evidence-Driven · Resumable  
**Repository:** `hamednourzaei/hisabche`  
**Canonical Specification:** `docs/prompts/HISABCHE-V8-UNIFIED-SINGLE-CORE.md`  
**Execution Plan:** `docs/prompts/HISABCHE-V8-EXECUTION-STEPS.md`  
**Current Checkpoint:** Wave 1 — requested-capability classification and server-gate implementation completed, pending full Wave 1 completion and verification.

---

# 0. PRIMARY DIRECTIVE — DO NOT STOP BETWEEN WAVES

Continue execution from the **actual current working tree**, not from the beginning and not from assumptions.

Your responsibility is to implement and verify the remaining V8 scope through Wave 7.

The previous execution has already:

- Classified all 78 requested-only capability connections.
- Promoted 45 evidence-supported connections.
- Kept 33 connections restricted.
- Introduced `enabledCapabilitiesForTypes()`.
- Introduced server/presentation capability surfaces.
- Hardened the server capability middleware.
- Added the missing warranty-claim profile gate.
- Added 67-industry isolation tests.
- Regenerated canonical industry documentation.
- Updated `PROGRESS.md`.
- Passed targeted validation and backend tests, with known outstanding validation failures.

**Do not recreate, revert, duplicate, or blindly repeat these changes.** Inspect the current implementation and verify it against the requirements below.

## 0.1 Mandatory Run-to-Completion Rule

You MUST continue automatically:

`Wave 1 → Wave 2 → Wave 3 → Wave 4 → Wave 5 → Wave 6 → Wave 7`

After a wave passes its exit gate:

1. Update `PROGRESS.md`.
2. Record exact evidence and remaining limitations.
3. Move directly to the next wave.
4. Do not ask the owner whether to continue.

Do not stop because:

- A wave is complete.
- A report or matrix has been generated.
- A test suite has pre-existing failures.
- A feature is partially implemented.
- An optional policy question exists.
- A migration requires human execution.
- A real external PostgreSQL instance is unavailable.
- A platform-specific test cannot run in the current environment.

Instead, classify the affected item, complete all independent work, and continue.

## 0.2 Only Legitimate Reasons to Stop

Stop only when:

- A destructive or irreversible operation would be required.
- A required action could affect Production or real customer data.
- A decision requires choosing a legally binding, tax, accounting, or commercial policy that cannot safely be represented through an existing configurable mechanism.
- Repository integrity or security cannot be preserved without explicit owner authorization.

In these cases:

- Do not perform the risky operation.
- Implement all safe independent work.
- Record the exact blocker as `NEEDS_OWNER_DECISION`, `PENDING_HUMAN_CONFIRMATION`, or the appropriate status.
- Continue to the next independent task.

**A blocker in one feature must never block unrelated work.**

---

# 1. EXECUTION GOVERNANCE

Before editing:

1. Read `AGENTS.md`, `CLAUDE.md`, applicable accounting/database specifications, and the canonical V8 prompt.
2. Inspect `git status --short`, branch, HEAD, and existing uncommitted changes.
3. Read the current `PROGRESS.md` and the latest capability audit.
4. Inspect the actual source and tests for every previously claimed completion.
5. Establish a baseline of existing failures before attributing failures to this execution.

Never overwrite or discard existing user changes.

### Hard prohibitions

- No commit, push, reset, rebase, stash, deployment, or destructive checkout.
- No Production DB writes or DDL.
- Never read or print `.env*`, secrets, credentials, or connection strings.
- Never run destructive commands against an externally supplied database.
- No Redis, Prisma, duplicate API framework, duplicate ledger, duplicate inventory/costing engine, duplicate sync engine, or parallel industry resolver.
- No Expo SDK 51 / React Native 0.74 upgrade or New Architecture activation.
- No unrelated refactoring.
- No fabricated tests, mocked claims presented as real PG evidence, or invented completion reports.

Follow the repository's existing migration and test policies exactly.

---

# 2. FIRST ACTION — VERIFY THE PREVIOUS CHECKPOINT

Inspect these files and the current diff:

- `packages/validation/src/schemas/industry-profiles.ts`
- `packages/validation/src/index.ts`
- `backend/src/middleware/profile-capability.middleware.ts`
- `backend/src/routes/quality.routes.ts`
- `packages/validation/src/__tests__/industry-isolation-67.test.ts`
- `backend/src/__tests__/industry-isolation-http.test.ts`
- `docs/industry-audit/CAPABILITY-REQUESTED-IMPACT-AUDIT.md`
- `PROGRESS.md`

Verify:

1. Exactly 67 canonical industry keys remain.
2. Exactly 78 original requested-only connections are accounted for.
3. Exactly 45 promotions and 33 remaining restricted connections are supported by the current audit.
4. All 33 remaining requested-only connections are denied at server authorization boundaries.
5. Presentation compatibility does not grant backend authorization.
6. No route can bypass the canonical server capability middleware.
7. The warranty-claim gate is correctly enforced on every relevant method.
8. No generated document was manually modified.
9. Existing tests and fixtures have not been weakened to manufacture a passing result.
10. The two reported `migrations-ledger` failures are independently reproduced and classified.

If the actual source differs from the previous report, source wins. Correct the audit and implementation before proceeding.

Do not change the established 45/33 classification without new code evidence.

---

# 3. WAVE 1 — FINISH ALL P0 SECURITY WORK

The previous implementation is only a partial Wave 1 completion.

Finish every remaining Wave 1 requirement from the canonical V8 prompt.

## 3.1 Complete Route-Gate Inventory

Audit every route declaration and HTTP method under `backend/src/routes/`.

At minimum, complete:

- `operations.routes.ts`
- `project.routes.ts`
- `quality.routes.ts`
- `order-deposit.routes.ts`
- `installments.routes.ts`
- `vertical-ops.routes.ts`
- All warranty-related routes.

For each route, record:

- HTTP method and exact path.
- Workspace/tenant isolation.
- Existing role permission.
- Required industry capability, if any.
- Whether the feature belongs to shared core.
- Positive authorization test.
- Negative authorization test.
- Cross-tenant test.

Use the current capability audit as the classification baseline.

### Mandatory operation gates

Implement the missing gates only where source evidence confirms the domain ownership:

- `/batches*`, `/expiry`, `/lot-trail`, recall, plan-issue and issue → `batch_expiry`.
- `/serials*`, issue, hold, release-expired, return and holds → `serialized_items`.
- Project-specific timesheet operations → `project_costing`.
- Timesheet configuration, billing preview and profitability → `timesheet_billing`, with its required project-costing dependency.
- Budgets remain shared core and must not receive an arbitrary industry gate.

Do not mechanically apply these mappings if the current route semantics prove a different owner. Document any necessary correction.

**Do not activate `batch_expiry` merely by changing a registry entry.** First complete its actual server authorization, domain behavior and relevant PostgreSQL tests.

## 3.2 Complete Vertical Operations RBAC

Inspect the actual vertical-ops state machine, permission registry and role-management UI.

Implement:

- Exact domain permissions for each record capability.
- Workspace-scoped record lookup before authorization.
- Exact record `capability_key` authorization.
- Role permission validation.
- Valid state-transition enforcement.
- Mandatory access reason where the domain requires it.
- Audit events without exposing protected metadata.
- Cross-tenant `404` behavior.
- Unauthorized same-tenant `403` behavior.

Never replace exact authorization with a broad any-of capability check.

Preserve invoice permissions for ordinary billing. Do not allow invoice permissions to authorize clinical, pharmacy, or other protected operational records.

## 3.3 Complete Frontend Query Isolation

Verify and fix the three confirmed query-leak areas:

- `use-business-profile.ts`
- `vertical-ops-panel.tsx`
- `gold-rate-board-panel.tsx` and `business-packs.ts`

Requirements:

- Explicit settled profile states.
- Workspace-scoped query keys.
- No industry-dependent request before the active workspace profile is resolved.
- No request from an undeclared or unauthorized capability.
- No unnecessary FX settings request from a jewellery-only workspace.
- No hidden reliance on a presentation-only capability decision for server authorization.

Preserve valid shared-core queries.

## 3.4 Wave 1 Exit Gate

Do not mark Wave 1 complete until:

- Every route family has an audited method-level authorization matrix.
- Missing gates are implemented.
- `vertical-ops` exact record RBAC and PATCH authorization are tested.
- All three UI query leaks are fixed.
- Positive, negative, and cross-tenant tests pass.
- Existing valid workflows do not produce unexpected 403 responses.
- TypeScript and targeted lint checks pass.

If Real PG17 is unavailable, execute every available safe test and classify the real-PG gate as `BLOCKED_EXTERNAL`. Continue to Wave 2.

---

# 4. WAVE 2 — COMPLETE THE THREE-TRUTH ACCOUNTING CORE

Follow the complete Wave 2 specification in the canonical V8 prompt.

This is mandatory implementation work, not documentation-only work.

Audit and implement:

1. Monetary double-entry ledger.
2. Quantity and commodity obligations subledger.
3. Inventory valuation and costing.

Verify existing ownership before introducing any schema or domain changes.

### Mandatory areas

- Currency precision for 0-, 2- and 3-decimal currencies.
- SQL `/100.0` and all related scale assumptions.
- No implicit IRT/IRR 10× conversion.
- Deterministic Largest-Remainder allocation.
- FIFO, AVCO and Standard costing preservation.
- Stock mutation paths using the canonical costing engine.
- Physical commodity balances independent of monetary balances.
- IAS 2 normal vs abnormal wastage.
- IAS 21 non-monetary quantity obligations.
- IFRS 15 owned vs consigned inventory and commission treatment.
- Deposits, checks and post-dated instruments.
- Jalali date boundaries and UTC/local midnight handling.
- Idempotency same-key/different-payload rejection.
- Reversal and concurrency invariants.

### SQL `/100.0` policy

Do not blindly replace `/100.0`.

Trace:

- Storage scale.
- Currency scale metadata.
- SQL function input/output contracts.
- Application conversion.
- Existing historical data assumptions.

Implement a compatible correction and tests only after proving the intended scale.

### Migration policy

If a migration is required:

- Follow `AGENTS.md`.
- Create the required migration, verification SQL and real PostgreSQL tests.
- Never apply it to Production.
- Never silently include an unrelated pre-existing untracked migration in a new change.
- Preserve the existing `accounts-role-union` file and report its ledger impact without altering ownership.

### Wave 2 Exit Gate

Require executable tests for:

- Journal balance.
- Currency scale.
- Reversal.
- Largest-Remainder conservation.
- Commodity quantity conservation.
- Stock movement reconciliation.
- Cost-layer reconciliation.
- Abnormal spoilage accounting.
- Consignment accounting.
- Concurrent stock mutation.

Continue even if external PG17 is unavailable, but do not claim the PG17 gate passed.

---

# 5. WAVE 3 — ALL 67 INDUSTRIES, 12-AXIS COVERAGE

Use existing canonical registries only.

For all 67 industry keys, audit the 12 axes from V8:

1. Terminology.
2. Onboarding.
3. Navigation and direct URL access.
4. Dashboard and real KPIs.
5. Catalog attributes.
6. Invoice/POS behavior.
7. Specialized workflows.
8. Three-truth accounting.
9. Reports and printing.
10. Role and record authorization.
11. Offline/platform policy.
12. Cross-industry isolation.

For each industry and axis, provide source-backed evidence and one exact classification:

- `VERIFIED_CONFIGURED`
- `VERIFIED_SHARED_BY_DESIGN`
- `NOT_APPLICABLE_WITH_REASON`
- `PARTIAL`
- `NOT_IMPLEMENTED`
- `NEEDS_OWNER_DECISION`

Do not confuse configuration with a complete implementation chain.

A capability marked `available` must have the complete chain required by the existing registry contract.

A `partial` capability must expose its actual limitations and must not be presented as production-complete.

Do not promote a capability because a UI component or local-engine route exists in isolation.

### Anti-clone requirements

- No cosmetic-only industry specialization.
- No unrelated modules or fields in an industry's UI.
- No fake KPIs or fabricated operational data.
- No arbitrary zero values when data is missing.
- Correct loading, empty, unavailable and error states.
- Direct URL access must follow the same authorization policy as navigation.

Regenerate generated documents only through their canonical scripts.

### Wave 3 Exit Gate

All 67 industries must have 12-axis classifications, with evidence references and honest gaps.

Proceed to Wave 4 without waiting for owner approval.

---

# 6. WAVE 4 — COMPLETE THE 11 FLAGSHIP INDUSTRIES

Implement the mandatory Tier-A requirements from V8.

Do not build parallel engines. Reuse existing domain services, APIs, schemas, UI contracts and local-engine architecture.

Complete the following:

1. Jewellery / Gold.
2. Currency Exchange.
3. Apparel / Footwear.
4. Hardware / Iron.
5. Dairy.
6. Fabric / Fabric Rolls.
7. Mechanic / Repair.
8. Car Dealer / Gallery.
9. Clinic.
10. Pharmacy.
11. Restaurant / Cafe.

For every workflow, verify the real chain:

`UI → API → Authentication → Workspace Isolation → Domain Validation → PostgreSQL Transaction → Accounting/Inventory Effects → Reload → Reconciliation`

Add negative tests for unauthorized roles, invalid transitions, duplicate requests, cross-tenant access and invalid stock/quantity conditions.

## 6.1 Mandatory Feature-Specific Work

### Jewellery

- Preserve existing metal weight and purity fields.
- Verify rate snapshots, making charges, buyback, melt and KYC.
- Prove physical gold obligations do not change when the market rate changes.
- Keep monetary debt separate from gold-weight debt.

### Currency Exchange

- Verify buy/sell/opening/remittance flows.
- Enforce server-side KYC thresholds.
- Preserve online-only transaction confirmation.
- Verify idempotency mismatch and reversal behavior.

### Apparel

- Verify independent size/color SKU stock.
- Verify atomic variant exchange and correct COGS.

### Hardware

- Verify configured dual-UOM and weighbridge flows.
- Do not assume nominal weight equals actual weight.
- Separate cutting charges from inventory COGS where the existing accounting contract requires it.

### Dairy

- Complete batch/expiry behavior only when the actual chain is implemented.
- Preserve product-specific density.
- Keep returnable containers independent from dairy stock and revenue.
- Verify abnormal spoilage accounting.

### Fabric

- Complete roll cutting, shade/dye-lot, decimal length and remnant behavior.
- Reject over-cutting atomically.

### Mechanic

- Verify the existing repair-ticket state machine.
- Link parts to canonical inventory/costing.
- Prevent duplicate invoice/payment effects.

### Car Dealer

- Verify VIN-level identity, reservation and trade-in.
- Separate owned inventory from consignment.
- Ensure consignment never inflates dealer-owned inventory.

### Clinic

- Complete clinical RBAC, practitioner workflow, patient linkage and access auditing.
- No PHI in logs or generic errors.
- Cashier billing must remain possible without clinical record access.

### Pharmacy

- Verify actual prescription and insurance-claim implementation.
- Complete atomic prescription dispensing against batches, stock and COGS.
- Enforce expiry, locking, idempotency and reversal.

### Restaurant / Cafe

- Complete canonical server-side table-service integration.
- Preserve the existing local-engine ownership.
- Reuse canonical sales-order, inventory and payment services.
- Implement idempotent outbox enqueue.
- Do not create a second sales/payment/ledger engine.

If a complete feature cannot safely be completed due to a genuine external dependency, finish the safe internal implementation, add tests, document the exact blocker and continue.

### Wave 4 Exit Gate

All 11 workflows must have evidence-backed implementation status, with real PG and Playwright evidence where the environment supports it.

No feature may be called production-ready solely because unit tests pass.

---

# 7. WAVE 5 — REMAINING 56 INDUSTRIES

Process every remaining industry key in eight execution cohorts as specified in V8.

For each industry:

- Audit all 12 axes.
- Verify its actual domain-specific workflow.
- Remove irrelevant industry UI and query behavior.
- Preserve shared-core features.
- Enforce backend authorization.
- Verify onboarding, direct routes, dashboard, invoice, reports and offline policy.
- Add meaningful positive and negative tests.
- Document actual limitations.

Do not create new runtime packs for execution cohorts.

Do not omit less prominent industries such as stationery, toys, gift shops, printing, photography, laundry, education, wedding, security, consulting or `other`.

Do not claim all 56 are complete if they are only classified.

### Wave 5 Exit Gate

Every one of the 67 canonical keys must have an evidence-backed matrix entry.

---

# 8. WAVE 6 — SCALE, OFFLINE, LOCALIZATION AND RESPONSIVE UX

Implement and verify:

- Tenant-first composite indexes where justified.
- Bounded dashboard queries.
- Keyset pagination for large datasets.
- N+1 query prevention.
- Correct row-level locking or optimistic concurrency.
- Atomic local write and outbox enqueue.
- Bounded replay.
- Idempotent replay.
- Conflict handling.
- Poison-pill quarantine.
- No server-data deletion during local garbage collection.
- `OFFLINE_ENDPOINT_MATRIX` compliance.
- Correct online-only and deferred-sync behavior.
- `fa`, `af`, `en` locale correctness.
- RTL for Persian/Dari and LTR for English.
- Persian/Latin digit handling.
- Jalali date boundaries.
- 375px mobile and 1366px desktop layout.
- Compact laptop-friendly dashboards and cards.
- No horizontal overflow.
- No raw i18n keys.

Do not upgrade the mobile stack.

Run the existing relevant tests and add missing tests to the existing test architecture.

### Wave 6 Exit Gate

Record exact automated evidence for sync, conflict, poison-pill, concurrency, localization and responsive behavior.

---

# 9. WAVE 7 — FULL VERIFICATION AND RELEASE DECISION

Run the repository-approved quality gates:

- TypeScript checks.
- ESLint.
- Relevant unit and domain tests.
- Real PostgreSQL tests.
- HTTP authorization and tenant isolation tests.
- Accounting reconciliation tests.
- Playwright E2E.
- Local-engine tests.
- Migration verification.
- Generated-document freshness.
- `git diff --check`.
- Final `git status --short`.

Run tests in a resource-aware sequence. Do not launch conflicting test suites against the same disposable database simultaneously.

For each command, record:

- Exact command.
- Working directory.
- Exit code.
- Passed count.
- Failed count.
- Skipped count.
- Database engine/version when relevant.
- Whether failure is pre-existing or introduced by this execution.

Never relabel PGlite or embedded PostgreSQL as PostgreSQL 17.

If real PG17 is unavailable, mark the gate `BLOCKED_EXTERNAL`; do not fabricate it.

Do not spend the entire execution trying to repair unrelated pre-existing test failures. Investigate them, fix them if within scope and safe, otherwise document the exact root cause and continue.

---

# 10. AUTONOMOUS DECISION POLICY

Do not ask the owner routine implementation questions.

Use this decision hierarchy:

1. Existing canonical implementation and tests.
2. Existing `AGENTS.md` and domain specifications.
3. Existing database schema and migration history.
4. Existing shared-core ownership.
5. Industry-specific configuration and capability metadata.
6. Conservative, reversible implementation with explicit limitations.

For unresolved policy choices:

- Implement a configurable mechanism when possible.
- Use the repository's safe default.
- Never invent tax/accounting/legal formulas.
- Record `NEEDS_OWNER_DECISION` with the exact decision, affected workflows, safe current behavior and source evidence.
- Continue all independent tasks.

In particular:

- Do not stop over `installments` ownership; preserve its current shared-core behavior unless source evidence proves otherwise.
- Do not stop over `table_service`; complete the safe canonical integration using the existing ownership boundary.
- Do not promote incomplete `batch_expiry`, `project_costing` or `timesheet_billing` merely to make the industry matrix look complete.
- Do not weaken authorization to avoid UI errors.
- Do not silently hide valid workflows to make negative tests pass.

**The goal is a correct system, not a green report.**

---

# 11. PROGRESS MANAGEMENT — REQUIRED AFTER EVERY CHECKPOINT

Maintain `PROGRESS.md` throughout execution.

For every completed checkpoint, record:

- Wave and task identifier.
- Actual files changed.
- Exact implementation summary.
- Commands executed.
- Exit codes and test counts.
- Known failures.
- External blockers.
- Remaining work.
- Exact next task.

Use the repository's exact status enum:

- `IMPLEMENTED_NOT_LIVE_VERIFIED`
- `BLOCKED_BY_EXISTING_SYSTEM`
- `BLOCKED_EXTERNAL_CREDENTIAL`
- `FAILED`

For individual gates, use explicit statuses such as `PASS`, `FAIL`, `SKIP`, `BLOCKED_EXTERNAL` and `PENDING_HUMAN_CONFIRMATION` where appropriate.

Never mark the whole project `VERIFIED_COMPLETE`.

Do not overwrite historical progress. Append or update the appropriate canonical checkpoint.

---

# 12. FINAL DELIVERABLES

Create or update the canonical reports required by V8, including:

- `docs/industry-audit/CAPABILITY-REQUESTED-IMPACT-AUDIT.md`
- `docs/industry-audit/INDUSTRY-67-MASTER-MATRIX.md`
- `docs/industry-audit/INDUSTRY-DEFECT-REGISTER.md`
- `docs/architecture/` canonical generated matrices, where applicable.
- `docs/SPECIALIZED-E2E-EXECUTION-REPORT.md` or the canonical report path required by the repository.
- `PROGRESS.md`

Never create competing canonical matrices.

The final Persian report must include:

1. Overall repository status and release verdict.
2. Wave 0–7 progress table.
3. Security and tenant-isolation evidence.
4. Three-truth accounting evidence.
5. Eleven flagship workflow results.
6. Exact 67-industry, 12-axis coverage counts.
7. Scale, offline/sync, localization and responsive evidence.
8. Exact test commands, database engine/version, exit codes and test counts.
9. Human/operational blockers and `NEEDS_OWNER_DECISION` items.
10. Git working-tree summary and all modified/created files.

Use `NO_GO` if any critical P0/P1 security, accounting, tenant-isolation, currency-precision, concurrency or inventory defect remains.

Use `CONDITIONAL_RELEASE_CANDIDATE` only if all machine-verifiable critical gates pass and remaining blockers are strictly external or human-operated.

---

# 13. FINAL EXECUTION COMMAND

Start now.

1. Inspect the current working tree.
2. Verify the previous Wave 1 checkpoint.
3. Complete the remaining Wave 1 tasks.
4. Continue Waves 2–7 sequentially.
5. Implement code, tests and required documentation.
6. Update `PROGRESS.md` after every checkpoint.
7. Never stop merely to report progress or ask whether to continue.
8. Never claim completion without evidence.

**Do not return a progress-only response. Do not ask for permission to proceed to the next wave. Do not stop at the end of Wave 1, Wave 2, or any intermediate wave. Continue until every safely executable task in Waves 1–7 is completed and every remaining blocker is explicitly evidenced and classified.**

When execution must finally end, deliver the complete Persian evidence-based report and the honest release verdict.
