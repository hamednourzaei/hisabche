# HISABCHE — V2 SPECIALIZED WORKFLOW E2E COMPLETION

## Based on the 2026-11-30 67-Industry Verification Matrix

You are continuing work on the existing Hisabche repository.

The repository already has:

- 67/67 generic industry journeys passing.
- Industry isolation unit coverage across 67 industries and 54 capabilities.
- A passing browser isolation journey for mechanic, currencyExchange, and clinic at surface/gating level.
- PostgreSQL 17.12 integration evidence.
- Existing industry registry, capability gates, backend routes, UI components, and local-engine workflows.

The missing work is NOT another generic industry test.

The missing work is positive, complete, browser-driven E2E verification of specialized business workflows that already exist in the source code.

Read and use this report as the initial gap specification:

`docs/industry-audit/67-Industry Verification Matrix.md`

If the exact filename differs, locate the existing report by its title. Do not create a duplicate report.

The report is historical evidence, not the source of truth. Revalidate every claim against the current source code and current Git state.

---

# 0. NON-NEGOTIABLE CONSTRAINTS

- Inspect the repository, current branch, commit SHA, and Git status first.
- Source code is the source of truth.
- Reuse existing Playwright, journey server, PostgreSQL harness, authentication, workspace fixtures, and cleanup utilities.
- Do not create a second E2E framework.
- Do not duplicate domain services or business logic.
- Do not replace real UI interactions with mocked API responses.
- Do not perform the main business operation through direct HTTP when the user-facing UI is the subject of the test.
- Use API/database access only for setup and independent verification where appropriate.
- Use disposable test workspaces and synthetic data.
- Never access or modify Production data.
- Never run Production migrations.
- Do not weaken existing tests or suppress unexpected failures.
- Do not introduce Redis, Prisma, another sync engine, or parallel architecture.
- Do not upgrade Expo/RN or enable New Architecture.
- No commit, push, or deployment.
- Do not read or print secrets or `.env` contents.

Use the current repository conventions and minimum necessary changes.

---

# 1. REVALIDATE THE EXISTING GAP MATRIX

Inspect:

- `packages/validation/src/schemas/industry-profiles.ts`
- `packages/validation/src/schemas/business-capabilities.ts`
- `packages/validation/src/schemas/operational-dna.ts`
- `backend/src/middleware/profile-capability.middleware.ts`
- `packages/validation/src/__tests__/industry-isolation-67.test.ts`
- `apps/web/e2e/journey-industries.spec.ts`
- `apps/web/e2e/journey-isolation-locales.spec.ts`
- All relevant existing UI, backend, service, repository, and local-engine implementations.

Rebuild the coverage matrix from current source.

For each capability distinguish:

1. Enabled and usable.
2. Requested-only but usable.
3. Partial with explicit limitations.
4. Planned or unavailable.
5. No owning industry.
6. Implemented only in local-engine.
7. Implemented in backend but not connected to a user-facing UI.
8. Implemented in UI but missing a complete backend workflow.

Do not infer positive workflow support from:

- A capability key.
- A visible tab.
- A mounted dashboard card.
- A passing isolation test.
- An HTTP 200 response.
- A unit test.

A positive workflow requires actual user interaction and a persisted domain result.

---

# 2. IMPLEMENT THESE PRIORITY WORKFLOWS

## A. MECHANIC — `work_queue_sla`

Existing source references from the previous matrix:

- `backend/src/routes/repair.routes.ts`
- `backend/src/services/repair/repair-ticket.service.ts`
- `backend/src/routes/service-delivery.routes.ts`
- `packages/ui/src/components/ui/business-packs/repair-tickets-section.tsx`
- Actual dashboard repair board.

Inspect current implementations before writing selectors or assertions.

Required positive browser journey:

1. Authenticate a mechanic workspace.
2. Verify its active industry profile.
3. Open the actual repair ticket board.
4. Create a synthetic repair ticket through the UI.
5. Enter valid customer and repair information.
6. Save and retrieve the created ticket.
7. Perform every valid supported state transition through the actual UI.
8. Add labor, parts, or service entries only if implemented.
9. Complete the repair using the actual completion action.
10. Reload and verify persisted final state.
11. Verify customer, workspace, ticket status, and supported financial relationships.
12. Verify invalid transitions are rejected.
13. Verify repeated submission does not create duplicate tickets or duplicate financial effects.

Do not invent lifecycle states.

If warranty claims are only partially implemented, test only their real supported scope and report the limitation separately.

## B. CURRENCY EXCHANGE — `currency_exchange`

Existing source:

- `backend/src/routes/exchange.routes.ts`
- `packages/ui/src/components/ui/till/containers/till-container.tsx`
- Actual FX service and transaction persistence.

Required positive browser journey:

1. Authenticate a `currencyExchange` workspace.
2. Open the real till exchange tab.
3. Configure or retrieve test rates using the supported application mechanism.
4. Enter a supported currency pair and amount.
5. Verify the displayed conversion against actual domain rounding rules.
6. Execute the supported trade confirmation flow online.
7. Verify the persisted trade.
8. Verify actual cash/balance/ledger effects.
9. Reload and verify persistence.
10. Verify duplicate confirmation and idempotency behavior where implemented.
11. Verify another industry cannot access or execute the trade.

Respect `FX_TRADE_CONFIRMATION_ONLINE_ONLY`.

Do not claim offline trade confirmation.

Do not invent accounting posting rules or expected table names.

## C. CLINIC — `clinical_record` and `health_data_access`

Existing source:

- `backend/src/routes/vertical-ops.routes.ts`
- `backend/src/schemas/specialized-vertical-ops.ts`
- Actual clinical vertical operation definition.
- Actual clinic UI and API hooks.
- `backend/src/routes/appointment.routes.ts`
- `backend/src/routes/service-delivery.routes.ts`

Required positive browser journey:

1. Authenticate a clinic workspace.
2. Open the actual clinical operations panel.
3. Create or select a fictional test patient through supported UI.
4. Open the real clinical record form.
5. Enter schema-valid synthetic clinical data.
6. Save the record.
7. Retrieve it through the UI.
8. Reload and verify persistence.
9. Verify allowed roles can read it.
10. Verify unauthorized roles cannot read or modify it.
11. Verify another workspace cannot access it.
12. Verify non-clinic profiles cannot use the clinical capability.

Never use real patient information.

Never log clinical payloads.

A visible `clinical_record` panel is not proof of clinical record creation.

## D. PHARMACY — prescription, dispensing, and batch traceability

Existing source:

- `packages/validation/src/schemas/industry-profiles.ts`
- `packages/validation/src/schemas/business-capabilities.ts`
- `backend/src/routes/vertical-ops.routes.ts`
- Actual pharmacy definitions in `specialized-vertical-ops.ts`
- `backend/src/routes/operations.routes.ts` batch endpoints.
- `backend/src/routes/product-units.routes.ts`
- Actual pharmacy UI and local/inventory hooks.

First discover the exact vertical keys, payload schemas, validation rules, and persistence behavior.

Required positive journey:

1. Authenticate a pharmacy workspace.
2. Create a synthetic medicine/product through the real product UI.
3. Receive a valid synthetic batch through the supported inventory workflow.
4. Set a valid expiry date.
5. Create a synthetic prescription through the actual UI.
6. Save and retrieve the prescription.
7. Open the dispensing workflow.
8. Dispense the prescribed quantity.
9. Verify the prescription/dispensing state.
10. Verify inventory quantity and batch traceability.
11. Reload and verify persistence.
12. Verify expired and insufficient-stock rejection where implemented.
13. Verify duplicate dispensing cannot deduct stock twice.
14. Verify cross-industry and cross-workspace access is denied.

Verify:

- No negative inventory.
- No duplicate stock deduction.
- Correct batch reference.
- Correct workspace ownership.
- Correct prescription-to-dispensing relationship.
- Existing inventory source of truth remains authoritative.

Do not invent a prescription endpoint or insurer approval workflow.

If insurance claims are partial, test only the implemented scope.

## E. RESTAURANT — local table service and online production

Existing source:

- `packages/local-engine` table-service implementation.
- `backend/src/routes/manufacturing.routes.ts`
- Actual BOM and production services.
- Actual restaurant and manufacturing UI.
- Capability registry and limitations.

IMPORTANT:
The previous matrix explicitly states `table_service` has no backend route and exists in local-engine only.

Do not create a backend endpoint just for the test.

### Table service workflow

1. Authenticate a restaurant workspace.
2. Open the actual table-service UI.
3. Create/select a supported table.
4. Open an order.
5. Add real menu items through the UI.
6. Persist using the actual local-engine.
7. Verify local database state.
8. Reload/reinitialize using the supported local lifecycle.
9. Verify order and table state remain consistent.
10. Test offline behavior.
11. Verify sync behavior only if the existing implementation supports it.

### BOM and production workflow

1. Inspect actual restaurant capability resolution and manufacturing limitations.
2. Create/select ingredients and finished product using real UI.
3. Create a recipe/BOM if the capability is usable for the restaurant profile.
4. Verify ingredient quantities and units.
5. Start production through the real UI.
6. Complete production if supported.
7. Verify ingredient consumption and finished product stock.
8. Verify insufficient stock and invalid quantity rejection where implemented.
9. Reload and verify persistence.

Respect `PRODUCTION_BATCH_ONLINE_ONLY`.

If restaurant's requested-only capability is denied by the current middleware or is not actually usable, do not bypass the gate. Identify the source-level contradiction and report it as a product defect or owner decision.

---

# 3. EXPAND TO OTHER INDUSTRIES FROM THE MATRIX

The five workflows above are the priority set, not permission to ignore other existing specialized workflows.

After completing the five priority workflows, inspect all remaining capabilities and implement positive E2E tests for every complete usable workflow with a real UI and persistence path.

Use the actual matrix and registry order.

At minimum investigate:

- Grocery / fruit / dairy / spices: batch expiry, lot traceability, FEFO where implemented.
- Jewellery: gold purity, making charges, gold trade.
- Watches / electronics / appliances: serial registration, issue, warranty.
- Clothing / shoes / toys / furniture: variants.
- Fabric / fabricRoll / timber / glass / carpet: length, area, roll cutting.
- Construction / consulting: project costing and timesheet billing.
- Manufacturing / bakery / restaurant / cafe: BOM, production, quality inspection.
- Auto parts / car dealer: vehicle fitment and serial workflows.
- Barber / beautySalon / photography / wedding: resource capacity and bookings.
- Optician: optical prescription and lens order.
- Agriculture / livestock: crop cycle and livestock register.
- Transport / freight / passenger / courier: fleet dispatch and delivery proof.
- Travel agency: travel booking and supplier settlement.
- Real estate: asset rental and recurring contracts.
- Printing: print job lifecycle.
- Education: package credits and consumption.
- Laundry: laundry item tracking.
- Repairs: repair ticket lifecycle.
- Security: recurring contracts.

For each capability:

- Verify actual owner industries.
- Verify actual enabled/requested status.
- Verify UI.
- Verify backend/local-engine implementation.
- Verify positive workflow.
- Verify persistence.
- Verify negative cross-industry access.
- Preserve partial limitations.

Do not force all 67 industries to have unique features. Some are correctly generic by design.

Do not invent features for the four generic-only profiles:
`retail`, `wholesale`, `kitchenware`, `other`.

Their existing generic workflow is the promised scope unless source or owner decisions say otherwise.

---

# 4. FIX SERVER-SIDE PROFILE GATE GAPS DISCOVERED IN THE MATRIX

The previous matrix identifies several routes that are role-gated but do not have profile-capability middleware.

Investigate the current source for:

- Batch expiry and batch operations.
- Serialized item issue.
- Project costing.
- Installments.
- Deposits liability.
- Asset rental.
- Tiered pricing.
- Quality inspection and warranty operations where applicable.

Relevant route families include:

- `operations.routes.ts`
- `project.routes.ts`
- `order-deposit.routes.ts`
- `installments.routes.ts`
- `finance-ops.routes.ts`
- `price-lists.routes.ts`
- `quality.routes.ts`

For every route:

1. Identify the capability that owns it.
2. Identify all valid industry owners.
3. Determine whether the route is shared core functionality or industry-specific.
4. Check whether server-side profile authorization is required.
5. Add the canonical existing profile middleware only when the source/domain contract requires it.
6. Preserve role-based authorization as a separate additional security check.
7. Add positive owner tests.
8. Add negative non-owner tests.
9. Verify unauthorized requests do not mutate data.

Do not indiscriminately add capability gates to generic shared endpoints.

Do not weaken backward compatibility for profiles that are intentionally undeclared.

Do not make an industry capability usable merely to make a test pass.

If the registry and backend disagree about whether a requested-only capability should be allowed, stop and document the exact discrepancy rather than silently changing the product contract.

---

# 5. TEST ARCHITECTURE

Use existing Playwright and journey infrastructure.

Suggested test file only if no existing suitable file exists:

`apps/web/e2e/journey-specialized-workflows.spec.ts`

Organize tests by domain workflow, not by arbitrary UI component.

Each workflow must:

- Use real Chrome.
- Use real product UI.
- Use real Fastify backend where online.
- Use real PostgreSQL in the existing disposable test harness.
- Use actual local-engine for offline-only functionality.
- Use real authentication and workspace profile.
- Verify persisted domain state independently.
- Clean up through the existing test lifecycle.

Do not create a second server or a second database harness.

Do not use arbitrary sleeps.

Reuse the existing request pacer.

Do not run high-volume tests concurrently under the same rate-limit identity.

Do not disable rate limiting.

---

# 6. DATA INTEGRITY AND ISOLATION

For each positive workflow verify:

- Correct workspace ID.
- Correct tenant ownership.
- Correct domain record relationships.
- Valid state transitions.
- No duplicate record.
- No duplicate financial posting.
- Correct inventory movements.
- Correct batch/serial references.
- Correct ledger/balance effect when applicable.
- Idempotency behavior where supported.
- Persistence after reload.
- No partial mutation after denied operations.

For each workflow, use at least one non-owner industry workspace and verify:

- UI hidden.
- Direct route blocked.
- Backend denies mutation.
- No protected data returned.
- No database mutation occurred.

Expected 403 responses must match the exact expected error code and scenario.

Unexpected 403, 428, 429, 5xx, or browser errors remain failures.

---

# 7. LOCALE AND RESPONSIVE COVERAGE

Use existing locale tests and helpers.

For representative specialized workflows verify:

- `fa-IR`
- `fa-AF`
- `en`
- RTL/LTR behavior.
- 375px mobile width.
- Desktop viewport.
- No raw i18n keys.
- No error boundaries.
- No horizontal overflow.

At least one complete positive specialized workflow must run in Persian.

Do not unnecessarily duplicate expensive data creation across locales.

---

# 8. REQUIRED EXECUTION

Run in this order:

1. Existing 67 generic industry journey.
2. Existing isolation and locale journey.
3. New mechanic positive workflow.
4. New FX positive workflow.
5. New clinic positive workflow.
6. New pharmacy positive workflow.
7. New restaurant local table-service workflow.
8. New restaurant/manufacturing BOM and production workflow where supported.
9. Remaining capability-positive workflows.
10. Cross-industry negative tests.
11. Relevant unit/integration tests.
12. Typecheck and lint affected packages.
13. `git diff --check`.

Run the complete relevant suite after any production-code change.

Do not claim a test passed unless its command was actually executed and its exit code was observed.

---

# 9. REQUIRED DELIVERABLES

Update the existing verification matrix rather than creating duplicate competing documents.

Create or update:

- `docs/industry-audit/67-Industry Verification Matrix.md`
- `docs/industry-audit/SPECIALIZED-E2E-EXECUTION-REPORT.md`
- `PROGRESS.md`

If the existing report uses a different canonical path, update that exact file.

The matrix must include one row per industry/capability ownership pair:

- Industry key.
- Capability key.
- Capability status: enabled/requested/partial.
- Source implementation path.
- UI component and route.
- Backend route/service or local-engine.
- Positive E2E test.
- Persistence verification.
- Financial/inventory invariant verification.
- Negative isolation result.
- Locale/responsive coverage.
- Limitation.
- Final status.

Allowed statuses:

- `PASS_FULL_WORKFLOW`
- `PASS_PARTIAL_WORKFLOW`
- `PASS_NEGATIVE_GATE_ONLY`
- `BLOCKED_PRODUCT_DEFECT`
- `NOT_IMPLEMENTED`
- `NOT_TESTED`
- `GENERIC_ONLY`

Never collapse these statuses into one green result.

The final report must clearly separate:

- Existing 67/67 generic journeys.
- Existing isolation E2E.
- New specialized positive E2E.
- PostgreSQL integration tests.
- Local-engine/offline tests.
- Production verification.

---

# 10. ACCEPTANCE CONDITIONS

The work is complete only when:

1. The five priority workflows have been tested to the actual limits of their current implementation.
2. The main business operations were performed through the real UI.
3. Persisted results were independently verified.
4. Accounting and inventory invariants were checked where relevant.
5. Cross-industry and cross-workspace access controls were tested.
6. No unsupported capability was fabricated.
7. The existing 67 generic journeys still pass.
8. The existing isolation and locale journey still passes.
9. No tests were skipped or weakened to achieve success.
10. Remaining product gaps are listed with exact source locations.
11. The matrix distinguishes full workflow proof from mount/gating-only proof.
12. Typecheck, lint, and relevant tests have actual execution evidence.

---

# 11. STOP CONDITIONS

Use `NEEDS_OWNER_DECISION` when:

- A business rule is absent or ambiguous.
- A financial posting rule cannot be derived from source.
- Clinical access policy is unclear.
- Capability registry semantics conflict with backend authorization.
- A requested-only capability is not safely usable.
- A destructive operation or Production access would be required.

Do not guess.

Do not commit, push, deploy, or modify Production.

---

# FINAL INSTRUCTION

Do not rewrite the generic 67-industry journey.

Do not count the existing 67/67 generic cash-sale journeys as specialized workflow proof.

Do not count board/tab/panel visibility as positive workflow completion.

The missing deliverable is actual browser-driven positive business workflow coverage for the capabilities already implemented in Hisabche.

Implement the tests, fix genuine defects only when safe and source-supported, execute them, and report exact evidence.

Final status:

- `VERIFIED`
- `VERIFIED_WITH_LIMITATIONS`
- `NOT_VERIFIED`

The status must be determined by executed evidence.
