# Reference Industry SPEC — `mechanic` (تعمیرگاه خودرو)

- **Commit SHA:** `c7ba9a866b2123f0f78b51ae9997416e3e1c5efd`
- **Status:** `BLOCKED`
- **Showcase Profile:** `packages/validation/src/schemas/showcase-profiles.ts` (`sensitivityClass: 'standard'`, `allowedLayouts: ['booking', 'list', 'catalog']`)

## A) Dashboard KPIs

- Open repair tickets by status (`intake`, `diagnosed`, `awaiting_approval`, `in_progress`, `quality_pass`, `billed`) — `backend/src/routes/repair.routes.ts`
- Bay / resource utilization & mechanic labor hours — `service-delivery.routes.ts`
- Parts ATP reserved vs consumed — `v59-1-repair-routes-http.test.ts`
- Repair revenue & parts/labor margin — `AccountingService.getProfitReport`

## B) Daily Operations

1. Vehicle intake & repair ticket creation (`repair.routes.ts`, customer + vehicle VIN/plate).
2. Reserve spare parts (ATP reservation) and quote customer.
3. Require customer approval before parts consumption (`v59-1-repair-routes-http.test.ts`).
4. Consume parts through `costing`, record labor + quality pass, and split final bill into `InvoiceService.create` + `payments`.
5. Publish service booking page (`booking_pages`) for maintenance slots.

## C) Specialized Engines (from the 20 Shared Engines)

- ERP: #1 Identity & Workspace, #2 Customer & CRM, #3 Product & Catalog, #4 Sales & Order, #5 Inventory, #7 Operations (`repair.routes.ts` + `service-delivery`), #8 Booking & Capacity, #9 Finance & Accounting, #10 Analytics & Reporting. Public: #11 Public Catalog (services), #14 QR & Access, #16 Reservation Interface, #17 Communication.

## D) Inventory / Accounting Rules

- Spare parts reserved in ATP; consumption blocked until customer approval; consumed via `services/inventory-costing` (FIFO/AVCO). Final bill separates parts and labor lines; posted via `ledger.postDocument`.

## E) Forbidden Capabilities

- `prescription_drug`, `patient_phi`, `clinical_record`, `currency_exchange`, `gold_operations`, `table_service`. Public showcase forbids `internal_labor_cost`, `staff_payroll`.

## F) Reports

- Repair Ticket & Quality Pass History (`repair.routes.ts`)
- Parts Cost Trail (`/api/inventory/cost-trail/:consumerType/:consumerId`)
- Profit & Margin Report (`AccountingService.getProfitReport`)

## G) Online / Offline Behavior

- Offline (`packages/local-engine`): `service-delivery.ts`, `warranties.ts`, `invoices.ts`, `payments.ts`. Online-only: `public-links`, public booking approvals, server ATP parts lock.

## H) Permissions

- `PERMISSION_MODULES`: `invoices`, `payments`, `inventory`, `costing`, `parties`, `publicExperience`.

## I) Signup → Onboarding → First Real Operation

- `signup` → `onboarding` (`industryKey: 'mechanic'`) → create service + spare part → create repair ticket → reserve part → approve → consume + bill.

## J) E2E Test Plan (PostgreSQL + Browser)

- PostgreSQL 17: `backend/src/__tests__/repair-parts-01.pg.test.ts`, `backend/src/__tests__/repair-quality-01.pg.test.ts`
- Browser: `apps/web/e2e/journey-industries.spec.ts` on `localhost:3039`

## K) Visual Evidence Plan

- Desktop (`1366x768`), Tablet (`768px`), Mobile (`360px` RTL/LTR) screenshots under `e2e-evidence/mechanic/`.

## L) Score & Remaining Gaps

| Category                     |     Max |  Score |
| ---------------------------- | ------: | -----: |
| Registration & onboarding    |       5 |      5 |
| UI specificity & terminology |      10 |      8 |
| Core daily operations        |      20 |     18 |
| Specialized engines          |      15 |     14 |
| Inventory / resources        |      10 |      9 |
| Finance & accounting         |      10 |      9 |
| Reporting                    |       5 |      4 |
| Permissions & security       |      10 |      9 |
| Offline & sync               |       5 |      3 |
| Public engagement            |       5 |      4 |
| E2E proof                    |       5 |      0 |
| **Total**                    | **100** | **83** |
