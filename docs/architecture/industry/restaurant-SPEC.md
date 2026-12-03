# Reference Industry SPEC — `restaurant` (رستوران)

- **Commit SHA:** `ab1ca7024bd1254cbd58290979ff3067dfaa98b6`
- **Status:** `BLOCKED`
- **Showcase Profile:** `packages/validation/src/schemas/showcase-profiles.ts` (`sensitivityClass: 'standard'`, `allowedLayouts: ['menu', 'grid']`)

## A) Dashboard KPIs

- Active occupied tables & open table sessions — `backend/src/routes/table-service.routes.ts`, `packages/local-engine/src/routes/table-service.ts`
- Daily covers / orders / average ticket — `invoices` + `orders`
- Food cost vs revenue margin — `AccountingService.getProfitReport`
- Upcoming table/group reservations — `public-experience.routes.ts` / `booking_pages`

## B) Daily Operations

1. Open table session (`POST /api/table-service/sessions`) with guest count (`table-service-container.tsx`).
2. Add menu items / modifiers; route to kitchen / transfer tables if needed.
3. Close & bill session into `InvoiceService.create` + payment (`table-service-money.test.ts`).
4. Publish QR digital menu (`layout: 'menu'`) with `modifiers` and `allergens`, hiding `kitchen_internal` and `recipe_cost`.

## C) Specialized Engines (from the 20 Shared Engines)

- ERP: #1 Identity & Workspace, #2 Customer & CRM, #3 Product & Catalog, #4 Sales & Order, #5 Inventory, #7 Operations (`table-service`), #8 Booking & Capacity, #9 Finance & Accounting, #10 Analytics & Reporting. Public: #11 Public Catalog (QR menu), #14 QR & Access, #16 Reservation Interface, #17 Communication.

## D) Inventory / Accounting Rules

- Recipe / BOM deduction via `manufacturing` / `costing`; minor-unit integer totals (`table-service-money.test.ts`). Double-entry ledger posting on settled bill (`ledger.postDocument`).

## E) Forbidden Capabilities

- `prescription_drug`, `patient_phi`, `clinical_record`, `currency_exchange`, `gold_operations`, `vehicle_repair`. Public showcase forbids `kitchen_internal`, `recipe_cost`.

## F) Reports

- Table Service Session & Turnover Report (`table-service.routes.ts`)
- Profit & Margin Report (`AccountingService.getProfitReport`)
- Inventory Waste & Cold Storage Logs (`/api/ops/cold-storage-logs`)

## G) Online / Offline Behavior

- Offline (`packages/local-engine`): `table-service.ts`, `invoices.ts`, `payments.ts`, `products.ts`. Online-only: `public-links`, public reservation approvals (`/api/bookings/:id/approve`).

## H) Permissions

- `PERMISSION_MODULES`: `invoices`, `payments`, `inventory`, `publicExperience` (`booking.approve`, `showcase.manage`).

## I) Signup → Onboarding → First Real Operation

- `signup` → `onboarding` (`industryKey: 'restaurant'`) → create menu item + table → open table session → add item → close & settle bill.

## J) E2E Test Plan (PostgreSQL + Browser)

- PostgreSQL 17: `backend/src/__tests__/restaurant-tables-01.pg.test.ts`
- Browser: `apps/web/e2e/journey-industries.spec.ts` on `localhost:3039`

## K) Visual Evidence Plan

- Desktop (`1366x768`), Tablet (`768px`), Mobile (`360px` RTL/LTR) screenshots under `e2e-evidence/restaurant/`.

## L) Score & Remaining Gaps

| Category                     |     Max |  Score |
| ---------------------------- | ------: | -----: |
| Registration & onboarding    |       5 |      5 |
| UI specificity & terminology |      10 |      9 |
| Core daily operations        |      20 |     18 |
| Specialized engines          |      15 |     14 |
| Inventory / resources        |      10 |      8 |
| Finance & accounting         |      10 |      9 |
| Reporting                    |       5 |      4 |
| Permissions & security       |      10 |      9 |
| Offline & sync               |       5 |      3 |
| Public engagement            |       5 |      4 |
| E2E proof                    |       5 |      0 |
| **Total**                    | **100** | **83** |
