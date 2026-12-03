# Reference Industry SPEC — `pharmacy` (داروخانه)

- **Commit SHA:** `ab1ca7024bd1254cbd58290979ff3067dfaa98b6`
- **Status:** `BLOCKED`
- **Showcase Profile:** `packages/validation/src/schemas/showcase-profiles.ts` (`sensitivityClass: 'phi_restricted'`)

## A) Dashboard KPIs

- Expiring & expired stock batches (FEFO alerts) — `packages/local-engine/src/routes/batches.ts`, `backend/src/routes/operations.routes.ts`
- Daily OTC & prescription dispensing volume — `invoices` + `pharmacy.dispense`
- Low-stock essential medicines — `products` (`quantity <= min_stock_level`)
- Cold-storage temperature compliance logs — `cold_storage_logs` (`backend/src/routes/vertical-ops.routes.ts`)

## B) Daily Operations

1. Receive medicine batches with `batch_number` and `expiry_date` (`batches.ts` / `operations.routes.ts`).
2. Enforce FEFO picking; block expired batches from active sale.
3. Verify prescription (`pharmacy.prescription.read`) and dispense (`pharmacy.dispense`) — separated roles in `PERMISSION_MODULES.pharmacy`.
4. Log cold-storage checks (`cold_storage_logs`).
5. Publish OTC-only public showcase (`catalog` / `list`), strictly blocking `prescription_drug`, `controlled_substance`, `batch_number`, and `patient_phi`.

## C) Specialized Engines (from the 20 Shared Engines)

- ERP: #1 Identity & Workspace, #2 Customer & CRM, #3 Product & Catalog, #4 Sales & Order, #5 Inventory (batch + expiry), #6 Procurement, #9 Finance & Accounting, #10 Analytics & Reporting. Public: #11 Public Catalog (OTC only), #14 QR & Access, #17 Communication.

## D) Inventory / Accounting Rules

- Expired drug invariant (CRITICAL): Expired batch must NEVER be sold as active. Costing via FIFO/AVCO (`services/inventory-costing`); double-entry ledger via `ledger.postDocument`.

## E) Forbidden Capabilities

- `gold_operations`, `metal_rates`, `table_service`, `vehicle_repair`, `currency_exchange`. Public showcase forbids `prescription_drug`, `controlled_substance`, `batch_number`, `patient_phi`.

## F) Reports

- Expiry & Lot Trail Report (`/api/operations/lot-trail`)
- Profit & Margin Report (`AccountingService.getProfitReport`)
- Cold Storage Compliance Logs (`/api/ops/cold-storage-logs`)

## G) Online / Offline Behavior

- Offline (`packages/local-engine`): `batches.ts`, `invoices.ts`, `payments.ts`, `products.ts`. Online-only: `public-links`, `cold_storage_logs`, cross-branch prescription audit.

## H) Permissions

- `PERMISSION_MODULES.pharmacy`: `read: ['pharmacy.prescription.read']`, `write: ['pharmacy.prescription.write', 'pharmacy.dispense']`. `PHI` isolation enforced in `SHOWCASE_PROFILES.pharmacy` (`hideStock: true`).

## I) Signup → Onboarding → First Real Operation

- `signup` → `onboarding` (`industryKey: 'pharmacy'`) → create medicine product with batch & expiry → dispense/sell non-expired batch → receipt + ledger post.

## J) E2E Test Plan (PostgreSQL + Browser)

- PostgreSQL 17: shared core PG tests
- Browser: `apps/web/e2e/journey-industries.spec.ts` on `localhost:3039`

## K) Visual Evidence Plan

- Desktop (`1366x768`), Tablet (`768px`), Mobile (`360px` RTL/LTR) screenshots under `e2e-evidence/pharmacy/`.

## L) Score & Remaining Gaps

| Category                     |     Max |  Score |
| ---------------------------- | ------: | -----: |
| Registration & onboarding    |       5 |      5 |
| UI specificity & terminology |      10 |      8 |
| Core daily operations        |      20 |     16 |
| Specialized engines          |      15 |     12 |
| Inventory / resources        |      10 |      8 |
| Finance & accounting         |      10 |      9 |
| Reporting                    |       5 |      4 |
| Permissions & security       |      10 |      9 |
| Offline & sync               |       5 |      3 |
| Public engagement            |       5 |      4 |
| E2E proof                    |       5 |      0 |
| **Total**                    | **100** | **78** |
