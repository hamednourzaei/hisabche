# Reference Industry SPEC — `jewellery` (طلا و جواهر)

- **Commit SHA:** `5d5e5e06b1ca6ffd2d039f8dab6a1cd544780332`
- **Status:** `BLOCKED`
- **Showcase Profile:** `packages/validation/src/schemas/showcase-profiles.ts` (`sensitivityClass: 'dual_unit'`)

## A) Dashboard KPIs

- Daily gold/metal rate (9/14/18/21/22/24k) — `metal_rates` (`backend/src/routes/metal-rates.routes.ts`, `packages/local-engine/src/routes/metal-rates.ts`)
- Physical vs system weight variance (`gold_location_reconciliations`: `showcase` vs `safe`, in milligrams `*_mg`)
- Sales revenue & gross margin (minor-unit integer money, separated from weight) — `AccountingService.getProfitReport`
- Active buyback / melt-scrap / consignment weight balances (`gold_operations`)

## B) Daily Operations

1. Set daily karat rate (`metal-rates.routes.ts`).
2. Receive or manufacture gold pieces with independent `weight_mg`, `karat`, and `making_charge_minor`.
3. Sell via `InvoiceService.create` with gold snapshot pricing (weight and money never mixed).
4. Record scrap buyback / melt-scrap (`gold_operations`) and reconcile `showcase` vs `safe` weights.
5. Publish public showcase (`grid` / `catalog`) showing `weightGrams`, `purity`, `makingCharge`, `stoneSpec` while hiding `cost_basis` / `gold_margin`.

## C) Specialized Engines (from the 20 Shared Engines)

- ERP: #1 Identity & Workspace, #2 Customer & CRM, #3 Product & Catalog, #4 Sales & Order, #5 Inventory, #6 Procurement, #9 Finance & Accounting, #10 Analytics & Reporting. Public: #11 Public Catalog, #14 QR & Access, #17 Communication.

## D) Inventory / Accounting Rules

- Dual-unit invariant (CRITICAL): Weight (`weight_mg`, integer milligrams) and money (integer minor units) are stored and accounted independently; never summed or converted implicitly into a single scalar. Costing via FIFO/AVCO (`services/inventory-costing`); double-entry ledger via `ledger.postDocument` / `reverseDocument`.

## E) Forbidden Capabilities

- `prescription_drug`, `patient_phi`, `clinical_record`, `fx_trade_book`, `driver_pii`, `table_service`, `recipe_bom` (enforced via `profileAllowsCapability` + `SHOWCASE_PROFILES.jewellery`).

## F) Reports

- Profit & Margin Report (`AccountingService.getProfitReport`)
- Gold Location Reconciliation Report (`gold_location_reconciliations`)
- Inventory Valuation & Cost Trail (`GET /api/inventory/cost-trail/:consumerType/:consumerId`)

## G) Online / Offline Behavior

- Offline (`packages/local-engine`): `metal-rates.ts`, `invoices.ts`, `payments.ts`, `accounting.ts` with transactional outbox (`CLOUD → HYDRATING_TO_DEVICE → DEVICE → RETURNING_TO_CLOUD → CLOUD`). Online-only: `public-links`, server-finalized gold reconciliations.

## H) Permissions

- `PERMISSION_MODULES`: `invoices`, `payments`, `accounting`, `inventory`, `costing`, `parties`, `reports`, `publicExperience`. Public showcase hides `cost_basis`, `gold_margin`, `supplier_invoice`.

## I) Signup → Onboarding → First Real Operation

- `signup` → `onboarding` (`industryKey: 'jewellery'`, books currency) → `metal-rates` setup → create gold product (`weight_mg`, `karat`) → `InvoiceService.create` cash sale → ledger post + receipt.

## J) E2E Test Plan (PostgreSQL + Browser)

- PostgreSQL 17: `backend/src/__tests__/gold-01.pg.test.ts`
- Browser: `apps/web/e2e/journey-industries.spec.ts` on `localhost:3039`

## K) Visual Evidence Plan

- Desktop (`1366x768`), Tablet (`768px`), Mobile (`360px` RTL/LTR) screenshots under `e2e-evidence/jewellery/`.

## L) Score & Remaining Gaps

| Category                     |     Max |  Score |
| ---------------------------- | ------: | -----: |
| Registration & onboarding    |       5 |      5 |
| UI specificity & terminology |      10 |      8 |
| Core daily operations        |      20 |     17 |
| Specialized engines          |      15 |     13 |
| Inventory / resources        |      10 |      9 |
| Finance & accounting         |      10 |      9 |
| Reporting                    |       5 |      4 |
| Permissions & security       |      10 |      9 |
| Offline & sync               |       5 |      3 |
| Public engagement            |       5 |      4 |
| E2E proof                    |       5 |      0 |
| **Total**                    | **100** | **81** |
