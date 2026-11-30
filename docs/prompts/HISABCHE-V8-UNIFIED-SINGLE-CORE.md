# HISABCHE V8 — UNIFIED SINGLE-CORE, 67-INDUSTRY & PRODUCTION-GRADE EXECUTION PROMPT

## 1 Canonical Core · Existing Capability Engines · 67 Personalized Experiences · Standards-Backed 3-Truth Accounting · Scale-Safe · Real PG17

**Mode:** Source-first · Implementation-mandatory · Single-core · Standards-backed · Resumable by Wave
**Repository:** `hamednourzaei/hisabche`
**Core Mandate:** Deliver 67 genuinely specialized, secure, financially sound, and scale-safe business operating experiences on ONE canonical architecture — without forking the core, inventing duplicate resolvers/packs, or faking test/production readiness.

---

# 0. REPOSITORY GOVERNANCE, HARD CONSTRAINTS & ANTI-SHORTCUT RULES

## 0.1 Source-of-Truth Hierarchy (Read BEFORE any edit)

1. `AGENTS.md` and `CLAUDE.md`
2. `.claude/accounting-integrity/00-SPEC.md` and `.claude/db-integrity/00-SPEC.md`
3. `.agents/skills/hisabche-double-entry-ledger/SKILL.md` & `references/posting-invariants.md`
4. Live source code, SQL migrations/functions, and executed tests.

When documentation and code disagree, investigate and record the truth; NEVER pick the optimistic claim. Repository rules in `AGENTS.md` override any conflicting line here.

## 0.2 Hard Prohibitions

- **Git & Live Safety:** NO `git commit`, `git push`, `git reset`, destructive checkout, `git stash`, rebase, deploy, Production DB writes/DDL, or reading/printing `.env*` / secrets. Preserve all pre-existing uncommitted/untracked files.
- **Single-Core Law (Zero Parallel Architectures):** NEVER create a second API framework, monetary ledger, costing engine, inventory engine, gold/metal schema, unit engine, sync engine, per-industry page tree, or duplicate `IndustryExperienceResolver` / duplicate Feature Pack registry. Extend ONLY the existing canonical owners:
  - _Registries:_ `INDUSTRY_KEYS` (exact 67), `INDUSTRY_OPERATOR` (exact 11), `industry-profiles.ts`, `operational-dna.ts`, `business-capabilities.ts` (`CAPABILITIES`, `ENGINES`), `feature-packs.ts` (exact 7 technical packs), `offline-endpoint-matrix.ts`.
  - _Security:_ `profile-capability.middleware.ts`, `workspace-profile.ts`, `authorize.middleware.ts`, `workspace.middleware.ts`, `use-business-profile.ts`.
  - _Accounting & Precision:_ `backend/src/services/accounting/*`, `accounting.domain.ts`, `money.ts`, `invoice-math.ts`, `packages/formatting`, `money-units.ts`.
  - _Inventory, Units & Costing:_ `packages/validation/src/schemas/costing.domain.ts`, `costing.service.ts`, `unit-conversion.domain.ts`, `product-units.service.ts`, `roll-cutting.service.ts`.
  - _Specialized Packs:_ `metal-rates.*`, `exchange.*`, `operations.routes.ts`, `repair.*`, `roll-cutting.*`, `variant.*`, `manufacturing.*`, `vertical-ops.*`, `packages/local-engine/src/routes/table-service.ts`.
- **Stack & Docs Discipline:** Do NOT upgrade Expo SDK 51 / RN 0.74, enable RN New Architecture, introduce Redis/Prisma, or run prohibited builds. Never manually edit script-generated `docs/industries/*` READMEs (update source & run canonical generator if permitted).
- **Exact Runtime Locales & Keys:** Use the repository's actual locale IDs (`fa`, `af`, `en`) — do NOT hardcode literal `fa-IR`/`fa-AF` into runtime lookup code if the codebase keys on `fa`/`af`. Never add invented keys (e.g., `goldSeller`, `ironSeller`) to `INDUSTRY_KEYS`; map subtypes to existing canonical keys (`jewellery`, `hardware`, `buildingMaterials`, etc.) via onboarding/profile config.
- **Mutation Hygiene:** For every added/modified mutating route, update `backend/src/utils/concurrency-safety-map.ts`, maintain `reversal-ledger.test.ts`, and register any new custom header in `backend/src/index.ts` `allowedHeaders`. Follow `AGENTS.md` edit discipline (read fully → one consolidated write per file → verify).

## 0.3 Two-Tier Execution Mandate (Zero Loopholes)

- **Tier A — Mandatory Code Implementation (NEVER dodge with `NEEDS_OWNER_DECISION`):**
  Real PG17 test harness extension, `REQUESTED` authorization fix, ALL missing route profile gates, `vertical-ops` domain RBAC + per-record `PATCH` check, 3 confirmed UI query leaks, SQL `/100.0` currency precision fix, deterministic idempotency payload-hash check, Clinic RBAC/patient/UI hardening, Pharmacy atomic batch-dispensing transaction, Restaurant canonical server/UI/outbox integration, and verified invariants across the 11 flagship workflows.
- **Tier B — Legitimate `NEEDS_OWNER_DECISION` ONLY:**
  Genuine commercial/tax/legal policy choices (e.g., unconfigured tax base formula, legacy `declared: false` cutoff date, `installments` core-vs-specialized ownership). Even for Tier B, implement the safe configurable mechanism + safe default and log the policy item.
- **UI Testability Hygiene:** Strict TS (no `any`, `@ts-ignore`, `eslint-disable`), design tokens only, zero hardcoded strings (`fa`, `af`, `en`), no unrelated drive-by refactors. Add stable `data-testid` attributes to all newly touched forms, dialogs, Radix `SelectField` triggers, and `DataTable` rows so Playwright tests never break across locales.

## 0.4 Consistent Sequential Wave Schedule (Strictly Waves 0 → 7 — Zero Cyclic Dependencies)

Execute strictly in order **0 → 1 → 2 → 3 → 4 → 5 → 6 → 7**. Pass each Exit Gate and update `PROGRESS.md` (modified files, exact commands, exit codes, pass/fail/skip, next checkpoint) before advancing. Parallel read-only subagents may audit independent domains, but **strictly one write owner per file** with central integration review.

| Wave            | Scope                                                                                                                                                                   | Mandatory Exit Gate                                                                                                          |
| :-------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| **Wave 0**      | Git baseline + Exact 67 Registry + **Real PG17 Harness (`real-postgres.ts`)** + Deterministic Synthetic Seed/Boundary Matrix                                            | External disposable PG17 opt-in working (Prod/Supabase hard-refused, `SHOW server_version` printed) + `PROGRESS.md` baseline |
| **Wave 1 (P0)** | Security, Capability Gates (`REQUESTED` split, ALL routes, `vertical-ops` RBAC & `PATCH`) + 3 UI Query Leaks (OWASP API1/API5)                                          | All HTTP security/isolation tests + UI zero-unexpected-403 tests PASS on real PG                                             |
| **Wave 2 (P0)** | Standards-Backed 3-Truth Accounting Core (IAS 2, IAS 21, IFRS 15, ISO 4217, SQL `/100.0`, Largest-Remainder rounding, FIFO/AVCO/Standard, Bazaar Core & Jalali)         | SQL reconciliation invariants + currency scale + reversal + concurrency lock tests PASS on real PG                           |
| **Wave 3 (P1)** | 12-Axis Industry Experience Coverage Contract on EXISTING Registries (zero parallel resolver; `data-testid` contract)                                                   | All 67 `INDUSTRY_KEYS` mapped across all 12 axes with zero cross-industry clutter & zero fake KPIs                           |
| **Wave 4 (P1)** | 11 Flagship Market Verticals (Deep Tier-A Completion + Real PG & Playwright E2E Proof)                                                                                  | All 11 flagship workflows pass UI→API→PG reload + accounting/stock invariants + negative tests                               |
| **Wave 5 (P2)** | Remaining 56 Industries (8 Execution Cohorts only — NOT runtime packs) + Canonical `INDUSTRY-67-MASTER-MATRIX.md` update                                                | All 67 industries audited, isolated, and honestly classified with zero generic clones                                        |
| **Wave 6 (P2)** | Scale/Performance Guardrails + Offline/Sync (`local-engine`, Outbox, Idempotency Hash, Poison-Pill) + Multi-Locale (`fa`, `af`, `en`) + Responsive (`375px` & `1366px`) | Index/query checks + local-engine sync/conflict/poison-pill tests + 3-locale & responsive Playwright PASS                    |
| **Wave 7 (P3)** | Full Quality Gates (`typecheck`, `lint`, `*.pg.test.ts`, Playwright, `git diff --check`) + Migration Hygiene + Split Release Decision                                   | `SPECIALIZED-E2E-EXECUTION-REPORT.md` + `PROGRESS.md` + Persian Final Report delivered                                       |

---

# 1. WAVE 0 — BASELINE, REAL PG17 HARNESS & DETERMINISTIC TEST DATA CONTRACT

1. **Baseline & Registry Audit:** Inspect Git branch/HEAD/working tree, locate canonical audit docs (`docs/industry-audit/INDUSTRY-67-MASTER-MATRIX.md`, `INDUSTRY-DEFECT-REGISTER.md`, `CROSS-INDUSTRY-ISOLATION-MATRIX.md` — never create competing matrices). Verify `INDUSTRY_KEYS` has exact 67 unique keys mapped to 11 `OPERATOR_KEYS` and 7 technical `FEATURE_PACKS`.
2. **Fix `backend/src/__tests__/helpers/real-postgres.ts` FIRST (Before Wave 1!):**
   - Preserve existing embedded PostgreSQL and `PGLITE_DIR` compatibility fallback.
   - Add explicit external disposable PostgreSQL opt-in: `HISABCHE_TEST_PG_URL` + `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1` (from process env only; NEVER read `.env`).
   - **Hard Safety Guard:** Parse URL; refuse any Supabase/production/pooler host or non-test DB name; never log credentials; never drop externally supplied DB automatically; execute `SHOW server_version` and print exact engine + version. NEVER label PGlite as PostgreSQL 17. Report `BLOCKED_EXTERNAL` if external PG is unavailable.
3. **Establish Deterministic Synthetic Test Data & Boundary Matrix (Reused in Waves 1–6):**
   - **Tenants:** `WS_A` (primary industry under test) vs `WS_B` (cross-tenant isolation target).
   - **Roles:** `owner`, `cashier` (`invoice.*` only), `practitioner` (`clinical.*`), `pharmacist` (`pharmacy.*`), `technician` (`repair.*`).
   - **Numeric & Temporal Boundaries:** 0-decimal (`AFN`, `IRT`, `IRR`), 2-decimal (`USD`), 3-decimal (registry-supported e.g., `KWD`/`OMR`); precision edges (`1 mg` gold, `0.25 m` fabric, `qty = 1` concurrent race); Jalali leap-year boundary (`Esfand 29/30`) & UTC/Tehran midnight rollover; synthetic PHI only.

---

# 2. WAVE 1 (P0) — SECURITY, CAPABILITY GATES & UI QUERY ISOLATION (OWASP API1 / API5)

1. **Keep 7 Auth Layers & Capability Dimensions Independent:**
   Never flatten `business-capabilities.ts` (`available | partial | planned`), `industry-profiles.ts` (`capabilities` vs `requestedCapabilities`), workspace entitlement, `OFFLINE_ENDPOINT_MATRIX`, and auth layers (`Auth → Workspace → Tenant Isolation → Role RBAC → Industry Capability → Record-Level Auth → Online/Offline Policy`) into one enum.
2. **Fix `REQUESTED` Leak (`industry-profiles.ts:1198-1240`):**
   - Align comments, `profileAllowsCapability()`, and `profile-capability.middleware.ts`: `requestedCapabilities` MUST NOT authorize API access (`403 { code: "CAPABILITY_NOT_ENABLED", capability, state: "REQUESTED" }`) unless explicitly activated via existing workspace entitlement.
   - **Impact Audit First:** Audit all 67 profiles (especially `mechanic` where `capabilities: []` & `requestedCapabilities: ['work_queue_sla', 'warranty_claims']`, `fabric` `roll_cutting`, `dairy` `batch_expiry`) so proven active features are properly classified without breaking live workflows.
   - **Legacy `declared: false` Workspaces:** Preserve backward compatibility for genuine legacy rows, persist `declared: true` on new onboarding, audit undeclared rows read-only, and **fail closed (`500/503`) on DB lookup errors** (never confuse a DB error with legacy `declared: false`).
3. **Close ALL Missing Server-Side Profile Gates (OWASP API5 — BFLA):**
   Audit every route file under `backend/src/routes/` (GET, POST, PUT, PATCH, DELETE):
   - `operations.routes.ts:301-725`: `/batches*`, `/expiry`, `/lot-trail`, recall, plan-issue, issue → `batch_expiry`; `/serials*`, issue, hold, release-expired, return, holds → `serialized_items`; `/timesheets/:projectId`, `POST /timesheets` → `project_costing`; `/timesheets/config`, `billing-preview`, `profitability` → `timesheet_billing` (requires `project_costing`); `/budgets*` → **NO industry gate (Shared Core)**.
   - Re-audit & gate: `project.routes.ts`, `quality.routes.ts`, `order-deposit.routes.ts`, warranty-claims routes; inspect `installments.routes.ts` (keep shared if cross-industry or log `NEEDS_OWNER_DECISION` with code evidence).
4. **Harden `vertical-ops.routes.ts:24-91` (OWASP API1 — BOLA & PHI Isolation):**
   - Replace generic `invoice.read`/`invoice.create` with canonical domain permissions registered in the existing RBAC registry & role UI (`clinical.read`, `clinical.write`, `health_data.audit`, `pharmacy.prescription.write`, `pharmacy.dispense`). Cashier retains billing (`invoice.*`) and gets `403 PERMISSION_DENIED` on `clinical_record`.
   - On `PATCH /api/vertical-ops/:id`: fetch by `(id, workspace_id)` FIRST (`404` if missing — never leak cross-tenant existence), read `record.capability_key`, verify BOTH exact profile capability AND exact domain role permission for THAT key, validate transition & `metadata.accessReason`.
5. **Fix 3 Confirmed Frontend Query Leaks:**
   - `use-business-profile.ts:34-52`: Explicitly model `auth_loading | workspace_unresolved | profile_loading | loaded_declared | loaded_undeclared | migration_fallback | error`; scope React Query keys by `workspaceId` so switching workspaces never leaks cached data.
   - `vertical-ops-panel.tsx:69-77`: Gate query hooks with `enabled` so zero requests fire before profile settles or when returning `null`.
   - `gold-rate-board-panel.tsx:53-55` & `business-packs.ts:698-715`: Resolve gold KYC threshold ownership properly so a `jewellery` workspace without FX fires **0** requests to `/api/fx/settings` (zero _unexpected_ 403s during normal UI; keep _expected_ 403s asserted in negative tests).

---

# 3. WAVE 2 (P0) — STANDARDS-BACKED 3-TRUTH ACCOUNTING CORE

Enforce ONE accounting core separating and mathematically reconciling **Three Independent Truths**:

1. **Truth 1 — Monetary Double-Entry Ledger (`journal_entries`, `journal_lines`, `accounting_post_journal_entry`):**
   - Balanced in book currency (`SUM(debit) === SUM(credit)`), immutable posted entries, atomic commit with source doc, reversals only, zero blind cross-currency summing, unknown cost is NEVER `0`.
   - **ISO 4217 Precision & SQL `/100.0` Audit:** Inspect `FRACTION_DIGITS`, `money.ts`, `invoice-math.ts`, `money-units.ts`, and **`docs/journal-lines-currency-memorandum-01-migration.sql` (line ~123 `/100.0`)**. Prove with PG tests across 0-decimal (`AFN`, `IRT`, `IRR`), 2-decimal (`USD`), and 3-decimal currencies. Enforce **zero hidden 10× `IRT`↔`IRR` conversion**.
   - **Largest-Remainder Rounding Policy:** Apply deterministic rounding + exact allocation (Largest-Remainder method) for bill splitting (`splitTableBill`) and multi-line invoice tax/discount allocation so line totals ALWAYS sum to header total and `original + reversal === 0`.
2. **Truth 2 — Quantity & Commodity Subledger (IAS 21 Non-Monetary Obligations + IFRS 15 Agency Split):**
   - Reuse `product_units`, `unit-conversion.domain.ts`, `stock_movements`. NEVER write physical weights/meters/liters into monetary debit/credit columns.
   - **IAS 21 Non-Monetary Invariant:** Customer/supplier physical commodity obligations (e.g., `3,000mg` 18K gold owed, `4` returnable dairy drums) remain fixed in physical quantity/purity regardless of market price fluctuations; mark-to-market monetary value is a separate rate-snapshotted projection. Extend existing party-ledger/inventory schema cleanly via additive migration if physical obligation tracking is missing.
   - **IFRS 15 Principal vs. Agent Invariant:** Consigned goods (e.g., Car Gallery consignment) belong to the owner, NOT dealer inventory assets; dealer recognizes ONLY commission revenue + owner payable.
   - **Dual-UOM / Catch-Weight:** Only where domain-configured (Iron branches + weighbridge kg; Fabric rolls + meters; Dairy containers + liters/kg with product-specific density — never assume 1:1; Gold piece count + `metal_net_weight_mg`).
3. **Truth 3 — Multi-Method Inventory Valuation & Costing (IAS 2):**
   - Preserve ALL 3 existing methods (`fifo`, `avco`, `standard`) in `packages/validation/src/schemas/costing.domain.ts` & `costing.service.ts`.
   - Route EVERY stock-mutating flow (sales, returns, repair parts, pharmacy dispensing, dairy production/spoilage, fabric cutting, transfers, adjustments, opening stock) through this single costing engine.
   - **IAS 2 Waste Rule:** Normal production wastage may allocate per product contract; **abnormal spoilage/shrinkage** MUST expense immediately to Spoilage Expense GL (never inflate remaining unit cost). Re-verify all open items in `.claude/accounting-integrity/00-SPEC.md`.
4. **Mandatory SQL Reconciliation Invariants (Prove in `.pg.test.ts`):**
   - `SUM(journal_lines.debit) - SUM(journal_lines.credit) = 0` per posted `journal_entry_id`.
   - `product_stock_balance == SUM(stock_movements.base_qty)` per `(workspace_id, warehouse_id, product_id, variant_id)`.
   - `SUM(active_batches.remaining_qty) == product_batch_stock` and `SUM(active_rolls.remaining_m) == product_roll_stock`.
   - `SUM(cost_layers.remaining_value) == Inventory GL Account balance` (within documented rounding tolerance).
   - `party_commodity_balance == SUM(commodity_movements.qty)` independently of `party_monetary_balance`.
5. **Shared Bazaar Core & Idempotency Standard:**
   - Verify existing Checks/Post-Dated Instruments, Customer Credit Limits, Deposits, and **Jalali (`fa`/`af`)** date input/display/filtering (ISO storage, zero midnight/leap-year off-by-one drift).
   - **Strict Idempotency (`readClientRequestId()` / `Idempotency-Key`):** Same key + same payload hash → return existing result idempotently; same key + **different payload hash** → reject `409 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`.

---

# 4. WAVE 3 (P1) — 12-AXIS INDUSTRY EXPERIENCE CONTRACT (ON EXISTING REGISTRIES)

Do NOT create a parallel `IndustryExperienceResolver` or second Feature Pack system. Use the **12-Axis Coverage Contract** to verify and extend the EXISTING canonical owners (`industry-profiles.ts`, `operational-dna.ts`, `business-capabilities.ts`, `feature-packs.ts`, `packages/i18n`, `packages/ui`) across all 67 `INDUSTRY_KEYS`:

1. **Domain Terminology (`fa`, `af`, `en`)** | 2. **Industry Onboarding** (only active workflow steps) | 3. **Navigation & Direct URL Isolation** (`CapabilityUnavailable`, never broken empty screens) | 4. **Real Domain Dashboard KPIs** (bounded queries, zero fake zeros, distinct Empty vs. Error states) | 5. **Catalog & Product Attributes** (relevant units/fields only) | 6. **Shared Spreadsheet-Style Invoice/POS Columns** (keyboard-first, live column totals, industry columns only) | 7. **Specialized Workflow Modules** (strictly matching enabled `capabilities`) | 8. **3-Truth Accounting Binding** | 9. **Reports & Print Profile** (`80mm` thermal POS vs `A4/A5` trade invoice vs service receipt) | 10. **Role & Record RBAC** | 11. **Offline/Platform Policy** (`OFFLINE_ENDPOINT_MATRIX`) | 12. **Cross-Industry Isolation**.

Classify every axis per industry using exact statuses: `VERIFIED_CONFIGURED | VERIFIED_SHARED_BY_DESIGN | NOT_APPLICABLE_WITH_REASON | PARTIAL | NOT_IMPLEMENTED | NEEDS_OWNER_DECISION`. Enforce the **Anti-Clone Rule**: never disguise generic clones with cosmetic label/color tweaks.

---

# 5. WAVE 4 (P1) — 11 FLAGSHIP MARKET VERTICALS (TIER-A COMPLETION + PG17 E2E)

Read existing schemas & state machines FIRST (reuse exact column/enum names), implement missing Tier-A gaps, and prove `Real UI → Real API → PG17 Transaction → Reload → SQL Reconciliation → Negative & Isolation Tests`:

1. **Gold / Jewellery (`jewellery`):** Reuse `metal_net_weight_mg`, `metal_purity_karat`, `metal-rates` (24K/18K-750/Mesghal `4.608`), making charge, rate snapshot, second-hand buyback, KYC, melt/scrap, workshop issue/return/wastage, location reconciliation. Prove **IAS 21** gold-weight debt (`3,000mg` 18K + `50,000 IRT`) stays unchanged in grams after a +15% rate jump. Do NOT invent tax base if unconfigured (use config or log `NEEDS_OWNER_DECISION`).
2. **Currency Exchange (`currencyExchange`):** Reuse `/till?tab=exchange`, `fx_rate_board`, `fx_settings`, `readClientRequestId()`. Keep FX board separate from invoice rates. Verify Buy/Sell/Opening/Remittance (`حواله` — hawala transfer), 6-dec `parseRate` (Persian digits), spread & same-as-book guards, **server-enforced KYC threshold**, Online-Only confirmation, idempotency payload-hash check, and reversal.
3. **Apparel & Footwear (`clothing`, `shoes`):** Reuse `variant.routes.ts` & `product_units`. `Size × Color` independent SKU/stock, pack/dozen conversion, atomic variant exchange (`M/Blue` → `L/Blue`) with exact per-variant COGS.
4. **Hardware / Iron Trade (`hardware`, `buildingMaterials` — NO invented `ironSeller` key):** Reuse `product_units` & canonical inventory. Dual measurement (branch count + nominal weight + actual weighbridge kg/ton where configured), bill on measured weight, log scale variance, separate cutting fee from steel COGS.
5. **Dairy (`dairy`):** Reuse `product_units`, `batch_expiry` (complete honest FEFO scope), `manufacturing` where supported. Product-specific liter↔kg density (never hardcode 1:1), scale barcode where present, **IAS 2** abnormal spoilage GL, returnable container obligation (`دبه/سبد` — churn/basket) completely isolated from milk stock/revenue.
6. **Fabric (`fabric`, `fabricRoll`):** Reuse `roll-cutting.routes.ts` & `roll-cutting.service.ts` (fix `roll_cutting` profile classification honestly). Roll (`طاقه` — bolt), shade/dye-lot, width, decimal meters (`0.25m`), cutting, **remnant (`ته‌طاقه` — remnant bolt end)** tracking, over-cut rejection (`400 INSUFFICIENT_ROLL_LENGTH`).
7. **Mechanic & Repair (`mechanic`, `repairs`):** Reuse canonical `repair-tickets.ts` State Machine (server-enforced `409 INVALID_STATE_TRANSITION`), vehicle/device identity, canonical inventory/costing deduction for parts, labor/technician assignment, linked Invoice & Payment without double-charge.
8. **Car Dealer / Gallery (`carDealer`):** Reuse `serialized_items`. Unique VIN/chassis/plate/year/mileage; **IFRS 15** Owned vs. Consignment (`فروش امانی` — consignment sale = commission revenue + owner payable ONLY, zero inventory inflation); per-VIN capitalized reconditioning; reservation/deposit lock (`409 VEHICLE_RESERVED`); atomic Trade-In (`معاوضه` — exchange).
9. **Clinic (`clinic`) — Mandatory Tier-A Implementation:** Dedicated clinical RBAC (`clinical.read/write`, `health_data.audit`), validated patient linkage (`party_id`), practitioner/consultation & dedicated Clinic UI via `packages/ui`, mandatory `accessReason` audit log, zero PHI in logs/errors. Cashier accesses billing (`200`), gets `403` on clinical records.
10. **Pharmacy (`pharmacy`) — Mandatory Tier-A Implementation:** Inspect actual `insurance_claims` state first (verify if complete, downgrade/hide ONLY if incomplete). Wire Prescription → Dispensing → canonical Batch + Inventory + Costing inside **ONE atomic PostgreSQL transaction/RPC** (expiry check, `SELECT ... FOR UPDATE` stock check, batch deduction, COGS, idempotency, atomic reversal).
11. **Restaurant & Cafe (`restaurant`, `cafe`) — Mandatory Tier-A Implementation:** Preserve boundary (`table-service` owns areas, tables, occupancy, KDS stages, Largest-Remainder bill split; canonical sales-order/payment core owns money & stock). Add canonical PG migration + Fastify `/api/table-service/*` gated by `table_service` + Web/App UI via `packages/ui` + idempotent outbox enqueue in `packages/local-engine/src/routes/table-service.ts`.

---

# 6. WAVE 5 (P2) — REMAINING 56 INDUSTRIES (8 EXECUTION COHORTS = 100% OF 67 KEYS)

Process all remaining 56 keys from `INDUSTRY_KEYS` using 8 **execution cohorts only** (never runtime packs):

1. Precious Metals & High-Value (`watches`, `giftShop`, …)
2. Financial/Wholesale Settlements
3. Food, Perishable & Measured (`grocery`, `bakery`, `butcher`, `fruitVegetable`, `nuts`, `spices`, `flowers`, …)
4. Apparel, Textile & Variants (`tailoring`, `carpet`, `cosmetics`, …)
5. Industrial, Construction & Bulk (`paint`, `timber`, `glass`, `construction`, `manufacturing`, `furniture`, `kitchenware`, `printing`, …)
6. Tech, Auto & Repair (`mobilePhones`, `computers`, `computerComponents`, `electronics`, `itServices`, `autoParts`, `homeAppliances`, …)
7. Healthcare, Education & Personal Services (`barber`, `beautySalon`, `optician`, `education`, `photography`, `laundry`, …)
8. Hospitality, Logistics, Property, Agri & Trade (`hotel`, `transport`, `freight`, `courier`, `travelAgency`, `realEstate`, `agriculture`, `livestock`, `seedsFertilizer`, `consulting`, `retail`, `wholesale`, `other`, …)

For EVERY key: verify its 12 axes, eliminate irrelevant UI/queries, enforce server `403 CAPABILITY_NOT_ENABLED` on unauthorized capabilities, preserve all 67 generic journeys, and update the single canonical `docs/industry-audit/INDUSTRY-67-MASTER-MATRIX.md`.

---

# 7. WAVE 6 (P2) — SCALE GUARDRAILS, OFFLINE/SYNC, MULTI-LOCALE & RESPONSIVE UX

1. **Scale & DB Performance Guardrails (Enforce in Code & Migrations):**
   - **Tenant-First Composite Indexes:** Every new/touched table/query uses `(workspace_id, ...)` composite indexes + partial indexes (`WHERE deleted_at IS NULL`, idempotency keys) to prevent RLS sequential scans.
   - **Concurrency Locking:** Use row-level locking (`SELECT ... FOR UPDATE`) or optimistic version checks inside PG transactions for last-stock sales, pharmacy batch dispensing, fabric roll cutting, and vehicle VIN reservation; prove zero double-spend under parallel requests.
   - **Bounded Queries & Pagination:** Dashboard KPIs use bounded indexed aggregates (zero unbounded full-table scans, zero N+1 loops); large ledgers/movements support keyset/bounded pagination.
   - **Client Code-Splitting:** Lazy-load heavy specialized vertical panels (`React.lazy` / dynamic import) so general retail users do not load FX/Gold/Clinic/Restaurant bundles.
2. **Offline, Outbox & Poison-Pill Resilience (`packages/local-engine`):**
   - Enforce `OFFLINE_ENDPOINT_MATRIX` (`OFFLINE_CAPABLE | ONLINE_ONLY | READ_ONLY_OFFLINE | DEFERRED_SYNC | LOCAL_ONLY`). Keep FX confirmation & unreserved Pharmacy dispensing `ONLINE_ONLY`.
   - Prove via automated `local-engine` tests: local write + atomic outbox enqueue → reconnect → bounded batch replay → idempotent apply → duplicate replay rejection → conflict handling → **dead-letter/poison-pill quarantine** (one bad payload must not block subsequent syncs) → zero server deletion on local GC.
3. **Localization (`fa`, `af`, `en`) & Responsive (`375×812` Mobile & `1366×768` Desktop):**
   - Playwright checks across all 3 locales: RTL (`fa`, `af`), LTR (`en`), regional vocabulary (`داروخانه/تومان` — pharmacy/toman vs `دواخانه/افغانی` — pharmacy/afghani), Persian/Latin numeral parsing, Jalali accuracy, zero raw i18n keys, zero horizontal overflow, compact laptop-friendly cards, accessible Radix modals.

---

# 8. WAVE 7 (P3) — QUALITY GATES, MIGRATION HYGIENE & HONEST RELEASE DECISION

1. **Migration Hygiene (Per `AGENTS.md`):** Additive `docs/<name>-migration.sql` (idempotent, RLS, explicit grants/revokes, safe `search_path`, `NOT VALID` → `VALIDATE` where required) + `docs/VERIFY-<name>.sql` + `*.pg.test.ts` (run twice where required; test both allowed & refused writes). Label every new migration: `Post-migration verification query generated — PENDING HUMAN CONFIRMATION`.
2. **Mandatory Verification Suite (Record exact command, engine/version, exit code & pass/fail/skip/blocked counts):**
   - `tsc --noEmit` & ESLint on affected workspaces/files.
   - Unit + Domain + 3-Truth Accounting Invariant tests (IAS 2, IAS 21, IFRS 15, ISO 4217, Largest-Remainder).
   - Real PostgreSQL `*.pg.test.ts` (print `SHOW server_version`).
   - HTTP Security, Capability-Gate, RBAC & Cross-Tenant Isolation suite (all route families).
   - Playwright E2E (67 generic journeys preserved + 11 Flagship Verticals + Cohort isolation + 3-locale & responsive checks).
   - `local-engine` Sync/Conflict/Poison-Pill tests + `git diff --check` + `git status`.
3. **Split Release Decision (Never confuse Code Gates with Human/Ops Gates):**
   - **Machine-Verified Code Gates:** Typecheck, Lint, Real PG17, HTTP Security, 3-Truth Accounting, Scale/Concurrency Locks, 67-Industry Matrix, Playwright E2E, Local-Engine Sync.
   - **External / Human Gates (Explicitly reported as `PENDING_HUMAN_CONFIRMATION` or `BLOCKED_EXTERNAL` — do NOT fabricate execution):** Live DB migration apply, Production backup/restore rehearsal, staging load/stress test, real Windows Electron installer launch, real Android APK device test, owner business-policy sign-offs.
   - **Overall Task Status (`AGENTS.md` exact enum — NEVER `VERIFIED_COMPLETE`):** `IMPLEMENTED_NOT_LIVE_VERIFIED` | `BLOCKED_BY_EXISTING_SYSTEM` | `BLOCKED_EXTERNAL_CREDENTIAL` | `FAILED`.
   - **Release Verdict:** `NO_GO` if ANY P0/P1 security, tenant, accounting, currency-scale, concurrency, or inventory defect remains; `CONDITIONAL_RELEASE_CANDIDATE` ONLY when all machine-verifiable code gates PASS and remaining items are strictly external/human.

---

# 9. REQUIRED FINAL REPORT (RETURN IN PERSIAN)

Deliver a concise, evidence-rich Persian report covering:

1. **Overall status (`AGENTS.md`) and release verdict (`NO_GO` / `CONDITIONAL_RELEASE_CANDIDATE`)**
2. **Wave progress table (Waves 0–7) and blockers**
3. **Security and isolation report (OWASP API1/API5):** `REQUESTED` fix, all-route gates, `vertical-ops` RBAC and `PATCH`, and the 3 UI query leaks
4. **3-Truth accounting report (IAS 2 / IAS 21 / IFRS 15 / ISO 4217):** financial ledger, `/100.0` audit result, quantity/commodity subledger, costing (FIFO/AVCO/Standard), SQL reconciliation, checks/credit and Jalali calendar
5. **Results of the 11 flagship market verticals (Before → After + file path + PG17 and Playwright evidence)**
6. **12-axis coverage report for 67 industries (exact counts of `VERIFIED` / `VERIFIED_WITH_LIMITATIONS` / `NOT_VERIFIED` in the reference matrix)**
7. **Scale, Offline/Sync (including Poison-Pill and concurrency lock), multi-locale (`fa`/`af`/`en`) and Responsive report**
8. **Exact execution evidence (command, engine and PostgreSQL version, exit code, pass/fail/skip/blocked)**
9. **Remaining human/operational gates + `NEEDS_OWNER_DECISION` list**
10. **Git status (changed/created files, total file and edit counts, `git diff --check` — no commit/push)**
