# Reference Industry SPEC — `currencyExchange` (صرافی)

- **Commit SHA:** `07faf0b863391a26354add22fe715a0f12191efe`
- **Status:** `BLOCKED`
- **Showcase Profile:** `packages/validation/src/schemas/showcase-profiles.ts` (`sensitivityClass: 'kyc_restricted'`, `hidePrices: true`, `hideStock: true`, `requireAuth: true`)

## A) Dashboard KPIs

- Multi-currency cash/vault positions (grouped strictly by currency, NEVER summed across currencies) — `backend/src/routes/exchange.routes.ts`
- Active exchange rates & spreads — `packages/local-engine/src/routes/exchange-rates.ts`
- KYC / AML evaluation queue — `POST /api/fx/kyc/evaluate` (`exchange.routes.ts`)
- FX realized P&L & GL postings — `v59-1-exchange-gl-http.test.ts`

## B) Daily Operations

1. Configure currency pairs & live rates (`exchange.routes.ts`).
2. Perform customer KYC/AML check (`POST /api/fx/kyc/evaluate`) before high-value trades.
3. Execute currency exchange / hawala / remittance with immutable audit trail and GL posting (`v59-1-exchange-gl-http.test.ts`).
4. Public showcase is `list`-only and KYC-gated (`hidePrices: true, hideStock: true, requireAuth: true`), never exposing `confidential_rate`, `fx_trade_book`, or `client_kyc`.

## C) Specialized Engines (from the 20 Shared Engines)

- ERP: #1 Identity & Workspace, #2 Customer & CRM (KYC), #9 Finance & Accounting (multi-currency GL), #10 Analytics & Reporting. Public: #11 Public Catalog (restricted `list`, auth-gated), #17 Communication.

## D) Inventory / Accounting Rules

- Multi-currency invariant (CRITICAL): Never sum money across currencies; group by currency or convert at explicit rate snapshot (integer minor units with 0/2/3 decimal scale). Immutable double-entry GL posting (`ledger.postDocument` / `reverseDocument`).

## E) Forbidden Capabilities

- `prescription_drug`, `patient_phi`, `clinical_record`, `table_service`, `recipe_bom`, `vehicle_repair`, `gold_operations`. Public showcase forbids `confidential_rate`, `fx_trade_book`, `client_kyc`.

## F) Reports

- Multi-Currency Position & Cashbook (`exchange.routes.ts`)
- FX Realized Gain/Loss (`AccountingService.getProfitReport`)
- KYC / AML Compliance Audit Trail (`audit`)

## G) Online / Offline Behavior

- Sensitive online-only rule (§8): High-risk FX / KYC / remittance execution requires online server authority and permissions; offline (`packages/local-engine/src/routes/fx-trade-drafts.ts`, `exchange-rates.ts`) allows draft capture only.

## H) Permissions

- `PERMISSION_MODULES`: `accounting`, `payments`, `parties`, `reports`, `workspace`. `exchange-03-migration.sql` locked down to `service_role`.

## I) Signup → Onboarding → First Real Operation

- `signup` → `onboarding` (`industryKey: 'currencyExchange'`) → configure currencies & rates → KYC check → execute FX trade → verify multi-currency GL entry.

## J) E2E Test Plan (PostgreSQL + Browser)

- PostgreSQL 17: `backend/src/__tests__/exchange-02.pg.test.ts`, `backend/src/__tests__/exchange-03.pg.test.ts`
- Browser: `apps/web/e2e/journey-industries.spec.ts` on `localhost:3039`

## K) Visual Evidence Plan

- Desktop (`1366x768`), Tablet (`768px`), Mobile (`360px` RTL/LTR) screenshots under `e2e-evidence/currencyExchange/`.

## L) Score & Remaining Gaps

| Category                     |     Max |  Score |
| ---------------------------- | ------: | -----: |
| Registration & onboarding    |       5 |      5 |
| UI specificity & terminology |      10 |      8 |
| Core daily operations        |      20 |     17 |
| Specialized engines          |      15 |     13 |
| Inventory / resources        |      10 |      8 |
| Finance & accounting         |      10 |     10 |
| Reporting                    |       5 |      4 |
| Permissions & security       |      10 |      9 |
| Offline & sync               |       5 |      3 |
| Public engagement            |       5 |      4 |
| E2E proof                    |       5 |      0 |
| **Total**                    | **100** | **81** |
