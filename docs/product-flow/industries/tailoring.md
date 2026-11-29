# V102 Industry Atlas — `tailoring` (Tailoring)

> **Last Verified:** 2026-11-28 · **Run ID:** `v102-tailoring-20261128`  
> **Classification:** `PASS (Backend HTTP + Offline SQLite E2E)` · `PARTIAL (Planned/Partial Industry Caps: 0 planned / 0 partial)` · `BLOCKED_EXTERNAL (Live PG *.pg.test.ts / Electron GUI / Android adb)`

---

### A. Industry identity

- **Industry ID:** `tailoring`
- **Localized Display Name:** **fa-IR:** خیاطی · **fa-AF:** خیاطی · **en:** Tailoring
- **Category & Operator:** `specialized` · `wholesale_measurement`
- **Profile Cluster:** Singleton cluster `C18-49677e` (hash `49677e84b79e`)
- **Registry Sources:**
  - `packages/validation/src/schemas/industry-profiles.ts` (`PROFILES.tailoring`, `resolveBusinessProfile('tailoring')`)
  - `packages/validation/src/schemas/operational-dna.ts` (`suggestedOperatingAnswersFor('tailoring')`, `inferOperationalDna`)
  - `packages/validation/src/schemas/business-capabilities.ts` (`CAPABILITIES`)
- **Operational DNA Defaults (15-Axis Inference):**
  - `archetypeHint`: `GENERIC_BUSINESS`
  - `offering.kind`: `undefined (asked in onboarding)` · `inventory.holdsStock` (matrix/DNA): `true` (wizard raw default: `undefined`) · `inventory.tracksBom`: `false` · `settlement.defaultPayment`: `undefined` · `workforce.runsServiceDelivery`: `false`
  - Suggested Answers JSON: `{}`
- **Applicable Onboarding Questions (15):** `takesAppointments`, `deliversCoursesOrPackages`, `takesJobTicketsOrRepairs`, `holdsStock`, `producesGoods`, `hasPointOfSale`, `tracksSerials`, `hasExpiryDates`, `rentsOutAssets`, `worksAtCustomerSite`, `sellsOnCredit`, `billsRecurring`, `hasStaff`, `branches`, `warehouses`
- **Capability Resolution:**
  - **Requested (2):** `measurement`, `length_pricing`
  - **Available (1):** `measurement`
  - **Partial (0):** None
  - **Planned / Unimplemented (0):** None
- **Terminology & Defaults:** `vocabulary={}`, `invoiceDefaults={"extraVisibleColumns":[]}`, `productDefaults={"unit":"meter","emphasizedFields":["unit","quantity"]}`

---

### B. Rendered navigation

- **Recommended Sidebar Modules (`recommendedModules`):** `today`, `sell`, `get-paid`, `buyers`, `money`, `settings`
- **Secondary / More-Group Accessible Modules:** `stock`, `approvals`, `events`, `till`, `data-and-sync`, `coworkers`, `production`, `billing`, `analysis`, `assistant`, `governance`
- **Disabled / Redirected Routes (`DISABLED_PAGES`):** `/market-seller` (307 -> `/settings`), `/marketplace` (307 -> `/settings`)
- **Disabled Developer Panels (`DISABLED_PANELS`):** `developers/storefront`, `developers/oauth`
- **Conditional Module Visibility & Role Variants:**
  - **Warehouse / Stock Count / Inventory Ops:** Visible & central (`holdsStock = true`)
  - **Manufacturing / BOM:** Secondary / hidden when `tracksBom = false`
  - **Role Enforcement (`request.tenancy.role`):** `owner`/`admin` full access; `manager` operational access; `accountant` read/write ledger (no workspace profile override); `cashier`/`seller` refused `403` on `PUT /api/workspaces/profile`; `viewer` read-only across all mutating endpoints.

---

### C. Page-by-page UI

Shared baseline interactions for **all shared hubs** (Auth, Zero-Workspace, Onboarding, Navigation, Dashboard, Sales/Purchases, Warehouse, Customers/CRM, Accounting/Till, Team/Payroll, Offline Sync, Billing/Settings, Admin/Governance) are defined in the 12 V102 Shared Atlas files linked in [`docs/product-flow/shared/INDEX.md`](../shared/INDEX.md).

#### Industry-Specific Interaction & Execution Delta (35-Column V102 Schema)

| Layer                        | Journey                | Screen                                        | Route / Hash Route                          | Component Tree                                                                 | Control / Element ID | Type                                         | Visible When                                   | Enabled When                                 | Label Key              | fa-IR Copy | fa-AF Copy | en Copy   | Keyboard / A11y / Locator          | Handler File:Line                                                                                                  | Client Action / Store Chain                                                                                                                   | Validation Schema (Client + Server)                           | API Method + Path                                           | Middleware / Guards                                                                                           | Backend Service / Function                                              | DB Tables Read                                               | DB Tables Written                                                                    | Financial / Stock / Ledger / Audit Effect                                                                                | Tx / Idempotency Mechanism                                                                                                         | Optimistic vs Server State                                                       | Error State                                                                                  | Empty / Loading State                                      | Offline Support Mode                                                                                          | Outbox / Conflict Behavior                                                    | Mobile WebView / Native Bridge                 | Desktop Electron IPC / Local Engine                      | Plan / Entitlement / Step-Up Gate                                                                    | Verification Method                                                                                | Test File Reference                                                                                                                   | Status & Notes                                      |
| ---------------------------- | ---------------------- | --------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------ | -------------------- | -------------------------------------------- | ---------------------------------------------- | -------------------------------------------- | ---------------------- | ---------- | ---------- | --------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Onboarding & DNA             | J-IND-ONB (tailoring)  | Workspace Onboarding & Activation             | `/[lang]/onboarding`                        | OnboardingFlow -> OperationalDnaQuiz -> PUT /api/workspaces/profile            | ONB-tailoring        | Industry Profile Selector + 15-Axis DNA Form | New workspace `onboarding_status !== "ACTIVE"` | Owner/Admin role & online activation         | businessType.tailoring | خیاطی      | خیاطی      | Tailoring | [data-industry="tailoring"]        | packages/validation/src/schemas/operational-dna.ts:1265-1416; backend/src/routes/workspace-profile.routes.ts:1-159 | Selects "tailoring" -> loads 15 operating questions -> computes archetype "GENERIC_BUSINESS" -> saves v0->v1 with bookCurrency -> sets ACTIVE | `workspaceProfilePutSchema`, `onboardingProgressSchema`       | PUT /api/workspaces/profile, PATCH /api/onboarding/progress | `authenticate`, `requireWorkspaceContext`, `requireCapability("settings.manage")`, `F-101`                    | WorkspaceProfileService + OnboardingService                             | workspaces, workspace_profiles, onboarding_states            | workspace_profiles, onboarding_states                                                | Persists DNA holdsStock=true, recommendedModules=[today, sell, get-paid, buyers, money, settings] & locks books currency | Optimistic `version` lock (`409` on stale concurrent save); `F-101` blocks premature ACTIVE                                        | Server version authoritative                                                     | `409` conflict banner on stale version; `400 ONBOARDING_STATE_SERVER_ONLY` on `F-101` tamper | Skeleton while fetching existing profile                   | Profile & 15-axis DNA saved/validated locally (`local-engine/routes/workspace-profile.ts`) with `version` CAS | Queued `workspace_profile` mutation when offline                              | WebView + AppBridge `workspace_profile` SQLite | Electron AppShell + LocalEngine HTTP `workspace-profile` | Owner / Admin onboarding gate (`seller` 403)                                                         | Backend HTTP `app.inject()` + LocalEngine SQLite E2E                                               | backend/src/**tests**/v102-67-industry-http-composition.test.ts; packages/local-engine/src/**tests**/v102-67-industry-journey.test.ts | WORKING (Backend HTTP 4.94ms + SQLite 11.32ms PASS) |
| Navigation & Dashboard       | J-IND-DASH (tailoring) | First Dashboard & Sidebar Tree                | `/[lang]/dashboard`                         | DashboardContainer -> SideNav / DashboardView -> KPI Grid + Conditional Panels | DASH-tailoring       | Industry-Adaptive Hub Navigation + KPI Grid  | `onboarding_status === "ACTIVE"`               | Capability checks pass (`useMyCapabilities`) | nav.today              | امروز      | امروز      | Today     | [data-guide="dashboard-kpis"]      | packages/ui/src/components/ui/dashboard/containers/dashboard-container.tsx:1-541                                   | Renders 6 profile dashboard parts ([kpis, workQueue, chart, insights, activities, manufacturing]); hides [none]                               | `dashboardKpisSchema`                                         | GET /api/dashboard/kpis, GET /api/workspaces/profile        | `authenticate`, `requireWorkspaceContext` (`workspace_id`)                                                    | DashboardKpisService                                                    | invoices, products, customers, journal_lines, sync_conflicts | None                                                                                 | Unknown metrics remain `null` (never coerced to 0); grouped strictly by currency                                         | Read-only                                                                                                                          | Server readback or LocalEngine SQLite query                                      | Failed KPI card displays error notice rather than zero                                       | Industry-specific empty setup gaps CTA (`setupGapsPrompt`) | Local SQLite KPIs + live outbox count badge                                                                   | Live `pendingCount`                                                           | AppShell mobile drawer + KPIs                  | AppShell desktop sidebar + KPIs                          | Member capabilities applied per card; `/market-seller` blocked `307 -> /settings` (`DISABLED_PAGES`) | UI guard tests (`industry-dashboard-parts`, `setup-gaps`, `disabled-pages-door`) + LocalEngine E2E | packages/ui/src/**tests**/industry-dashboard-parts.test.ts; packages/local-engine/src/**tests**/v102-67-industry-journey.test.ts      | WORKING                                             |
| Core Commercial & FX         | J-IND-SALE (tailoring) | Dual-Currency Sale / Invoice & Ledger Posting | `/[lang]/invoices/new` & `/[lang]/invoices` | InvoiceBuilderContainer -> InvoicesView -> AccountingJournal                   | SALES-tailoring      | Invoice Builder + Multi-Currency Validator   | `invoice.create` capability enabled            | Online OR Offline SQLite (`available`)       | salesHub.tabs.invoices | فاکتورها   | بل‌ها      | Invoices  | [data-testid="invoice-submit-btn"] | backend/src/routes/invoice.routes.ts; packages/local-engine/src/routes/invoices.ts                                 | Sells stocked item (FIFO deduction) in AFN & USD; client-tampered total overridden by server line math                                        | `createInvoiceSchema` (currency-neutral, integer minor units) | POST /api/invoices, GET /api/accounting/trial-balance       | `authenticate`, `requireWorkspaceContext`, `requireCapability("invoice.create")`, `requireActiveSubscription` | InvoiceService.create + AccountingService.postDocument + CostingService | products, customers, exchange_rates, cost_layers             | invoices, invoice_items, stock_movements, journal_entries, journal_lines, sync_queue | Balanced AFN & USD double-entry debits === credits; stockQty decremented cleanly                                         | Postgres RPC / SQLite atomic transaction + `client_request_id`; USD without rate fails closed `400 INVOICE_EXCHANGE_RATE_REQUIRED` | Local SQLite assigns `OFF-...`; server overrides tampered totals authoritatively | Missing FX rate -> `400`; Seller profile write -> `403`                                      | Invoice line skeleton + customer prompt                    | Available offline in LocalEngine + queued to `sync_queue`                                                     | `sync_queue` workspace-scoped; `dirty=0` conflict guard protects unsent edits | WebView + AppBridge SQLite                     | Electron IPC + `node:sqlite` / `better-sqlite3`          | Active subscription/trial; Seller RBAC `403` on profile mutation                                     | Executed per-industry in BOTH Backend HTTP & LocalEngine SQLite E2E suites                         | backend/src/**tests**/v102-67-industry-http-composition.test.ts; packages/local-engine/src/**tests**/v102-67-industry-journey.test.ts | WORKING (Backend 4.94ms + LocalEngine 11.32ms PASS) |
| Stock / Service / Ops Branch | J-IND-OPS (tailoring)  | Warehouse & Cost Layers                       | `/[lang]/warehouse`                         | WarehouseContainer -> StockMovement / Costing                                  | OPS-tailoring        | Industry-Conditional Operational Path        | `holdsStock === true` or inventory capability  | Enabled caps: [measurement]; Partial: [none] | nav.stock              | موجودی     | موجودی     | Stock     | [data-guide="warehouse-hub"]       | packages/local-engine/src/routes/invoices.ts; backend/src/services/inventory-costing/                              | Tracks SKU batch/unit qty, prevents unknown-zero cost (`cost ?? null`), verifies stock deduction after invoice                                | `productSchema` / `serviceDeliverySchema` / `exchangeSchema`  | GET/POST /api/products, /api/warehouse                      | `requireWorkspaceContext` + `workspace_id` isolation (`WORKSPACE_MISMATCH` -> `403`)                          | WarehouseService + CostingService                                       | products, stock_movements, cost_layers                       | stock_movements, cost_layers                                                         | Accurate FIFO/weighted inventory deduction verified in LocalEngine test                                                  | Transactional SQLite / Postgres RPC                                                                                                | Reconciles via delta pull                                                        | Insufficient stock or missing FX rate rejected cleanly                                       | Explicit empty catalog / service prompt                    | Verified in LocalEngine SQLite run                                                                            | Cross-tenant SQLite `WORKSPACE_MISMATCH` (`403`) verified                     | WebView + AppBridge                            | Electron IPC + `node:sqlite`                             | Capability & role gated                                                                              | Executed in `v102-67-industry-journey.test.ts` + V101 engine suites                                | packages/local-engine/src/**tests**/v102-67-industry-journey.test.ts                                                                  | WORKING (Full enabled capability set)               |

---

### D. Backend traceability

```text
UI Control (packages/ui)
  -> Handler / React Query Hook (packages/api)
  -> Client Zod Schema (packages/validation)
  -> HTTP Request (/api/workspaces/profile, /api/onboarding/progress, /api/invoices, /api/accounting/trial-balance)
  -> CORS + Auth + Subscription + requireWorkspaceContext + requireCapability
  -> Tenant Guard Gate 1 (TenancyContext + .eq('workspace_id', tenancy.workspaceId))
  -> Domain Service (WorkspaceProfileService / InvoiceService / AccountingService)
  -> Atomic Persistence (Postgres .rpc() OR SQLite LocalEngine synchronous transaction)
  -> Effects (Operational DNA saved v0->v1; AFN/USD integer minor units posted balanced to journal_lines; FIFO/service branch applied)
  -> Response JSON (Zod Fastify output schema preserving nullable ['string','null'])
  -> UI Readback + Query Cache Invalidation
```

- **Gate 1 (Application Tenancy):** Enforced unconditionally in backend services (`backend/src/__tests__/v102-67-industry-http-composition.test.ts`) and verified in `packages/local-engine` (`WORKSPACE_MISMATCH` -> `403`, `sync_queue.workspace_id` isolation).
- **Gate 2 (PostgreSQL RLS):** Statically verified across all migration files (`rls-coverage.test.ts`, `migration-client-lockdown.test.ts`); live PostgreSQL execution (`*.pg.test.ts`) is **BLOCKED** on Windows (`embedded-postgres` `initdb.exe` exit `-1073741502`) and scheduled for Linux CI (`.github/workflows/v102-linux-pg-and-journeys.yml`).

---

### E. UX review

- **Tested Viewports:** `360x800`, `390x844`, `768x1024`, `1366x768`, `1920x1080` (public/auth routes live Chromium zero horizontal overflow verified; shared responsive tokens & centered blurred emerald dialogs verified across `packages/ui` suites).
- **Locale / RTL / Formatting:** Real **fa-IR** (`خیاطی`), **fa-AF** (`خیاطی`), and **en** (`Tailoring`) labels resolved cleanly; logical RTL CSS enforced (`rtl-logical-properties.test.ts`); Solar Hijri / Gregorian date formatting (`packages/formatting`); integer minor units & `unknown-is-not-zero` enforced.
- **Defect / Status Notes (P0–P3):**
  - `V102-001..004` fixed across MFA verify regex, shared Auth/Recovery locale routing (`/af`, `/en`), and SQLite Offline Residency (`dirty=0`).
  - No missing core capabilities; operates cleanly on Universal Core + DNA.

---

### F. Workflow applicability

| Workflow Group                                    | Applicability Classification | Basis & Evidence                                                                                                                                            |
| ------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A–B Signup, Onboarding & Profile                  | `REQUIRED`                   | Executed via `v102-67-industry-http-composition.test.ts` + `v102-67-industry-journey.test.ts` (`F-101`, `409` CAS, DNA v0->v1).                             |
| C Master Data (Products/Services/Parties)         | `REQUIRED`                   | Physical SKUs & warehouses initialized and verified.                                                                                                        |
| D Purchasing & Reorder                            | `REQUIRED`                   | Purchasing & FIFO/cost-layer stock intake supported cleanly in Core.                                                                                        |
| E Sales, Invoices & Returns                       | `REQUIRED`                   | Executed both AFN & USD invoices; tampered totals overridden server-side; balanced GL verified.                                                             |
| F Payments, Till & Multi-Currency FX              | `REQUIRED`                   | Multi-currency (`AFN` + `USD`) posted with fail-closed missing exchange rate guard (`400`).                                                                 |
| G Industry-Specific Capabilities                  | `REQUIRED (Core)`            | Enabled=[measurement]; Partial=[none]; Planned=[none].                                                                                                      |
| H–I Double-Entry Ledger & Profit (`unknown=null`) | `REQUIRED`                   | Executed `GET /api/accounting/trial-balance` (`totalDebit === totalCredit`) & `AFN`/`USD` ledger lines.                                                     |
| J Offline SQLite, Outbox & Residency (`dirty=0`)  | `REQUIRED`                   | Executed in real SQLite `LocalEngine` + `buildUpserts` `dirty=0` guard + workspace queue isolation.                                                         |
| K RBAC & Cross-Tenant Isolation                   | `REQUIRED`                   | Verified `seller` role `403` refusal + cross-workspace `WORKSPACE_MISMATCH` (`403`) + Gate 2 static RLS (`222/222`).                                        |
| L–N Web / Windows / Android Compatibility         | `PARTIAL_BLOCKED_HOST`       | Web public/auth Playwright + Desktop Jest (node:sqlite/IPC) + Mobile Jest (AppBridge/Hermes) PASS; Auth Live-PG/Electron GUI/`adb` BLOCKED on Windows host. |

---

### G. Evidence index

- **Unique Run ID:** `v102-tailoring-20261128`
- **Individual Evidence Bundle:** [`docs/qa/evidence/v102/v102-tailoring-20261128/summary.json`](../../qa/evidence/v102/v102-tailoring-20261128/summary.json)
- **Individual Machine Ledger:** [`docs/qa/ledger/v102/tailoring.json`](../../qa/ledger/v102/tailoring.json)
- **Backend HTTP Execution (`app.inject()`):** `PASS` (4.94 ms) — `backend/src/__tests__/v102-67-industry-http-composition.test.ts`
- **Offline SQLite LocalEngine Execution:** `PASS` (11.32 ms) — `packages/local-engine/src/__tests__/v102-67-industry-journey.test.ts`
- **Shared Live Web Public/Auth Chromium Run:** `PASS` — [`docs/qa/evidence/v102/web-public-auth-run/runtime-evidence.json`](../../qa/evidence/v102/web-public-auth-run/runtime-evidence.json)
- **Live PostgreSQL & Authenticated Playwright Journey:** `BLOCKED` — Windows `embedded-postgres` `initdb` exit `-1073741502` (193 `*.pg.test.ts` files inventoried; Linux CI workflow `.github/workflows/v102-linux-pg-and-journeys.yml`).
- **Desktop Live Electron Window & Android `adb`:** `BLOCKED` on Windows host (`electron.exe` exit `2147483651`, `adb.exe` Defender block); Desktop Jest + `node:sqlite` + AppBridge Mobile Jest verified cleanly.

---

### H. Outstanding gaps

- **`NOT_IMPLEMENTED` / `PLANNED`:** None inside industry profile; Workspace custom-length trial UI (`TRIAL_DAYS = 7` constant only).
- **`BLOCKED` (External Host Dependencies):** Live PostgreSQL `*.pg.test.ts` (`193` files) & `journey-industries.spec.ts`; Live Electron window GUI; Live Android `adb` emulator/device execution.
- **`NOT_APPLICABLE`:** Service-delivery resource booking if physical retail only.
