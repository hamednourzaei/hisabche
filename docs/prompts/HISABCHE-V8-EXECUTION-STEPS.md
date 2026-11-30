# HISABCHE V8 — Execution Steps (Wave 0 → Wave 7)

This file turns `docs/prompts/HISABCHE-V8-UNIFIED-SINGLE-CORE.md` into an ordered,
resumable checklist. Every wave has an exit gate; a wave is not "done" until its gate
has been run and recorded. No `git commit` / `git push` at any point.

Legend: `[ ]` pending · `[x]` done · `[~]` implemented, not live-verified · `[!]` blocked

---

## Wave 0 — Baseline, Real PG17 harness, deterministic test data

- [ ] **0.1 Preflight** — `git status --short --branch`, current HEAD, preserve all
      pre-existing modified/untracked files.
- [ ] **0.2 Registry audit** — assert `INDUSTRY_KEYS` = 67 unique, `OPERATOR_KEYS` = 11,
      `INDUSTRY_OPERATOR` covers all 67, `PACK_IDS` = 7, and every industry resolves a
      `ProfileDefinition`. Reuse `packages/validation/src/__tests__/industry-isolation-67.test.ts`
      and `feature-packs.test.ts`; do not create a second matrix.
- [ ] **0.3 Real PG17 harness** — extend `backend/src/__tests__/helpers/real-postgres.ts`:
  - keep embedded PostgreSQL and `PGLITE_DIR` fallback;
  - accept `HISABCHE_TEST_PG_URL` + `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1` (and keep
    `HISABCHE_TEST_PG_DISPOSABLE=yes` for backward compatibility);
  - hard-refuse Supabase/production/pooler hosts and non-local hosts;
  - never log credentials; never drop an externally supplied database automatically;
  - run `SHOW server_version` and expose/print engine + exact version; never label
    PGlite as PostgreSQL 17;
  - report `BLOCKED_EXTERNAL` when no engine is available.
- [ ] **0.4 Deterministic synthetic matrix** — add
      `backend/src/__tests__/helpers/v8-test-matrix.ts` exporting `WS_A` / `WS_B`,
      role fixtures (`owner`, `cashier`, `practitioner`, `pharmacist`, `technician`),
      currency boundary fixtures (`AFN`/`IRT`/`IRR` = 0, `USD` = 2, `KWD`/`OMR` = 3 —
      only where the registry supports the code), precision edges (`1 mg`, `0.25 m`,
      `qty = 1` race), and Jalali/UTC boundaries. Add
      `backend/src/__tests__/v8-wave0-contract.test.ts` proving the matrix and registry
      counts.
- [ ] **0.5 Exit gate** — run the Wave 0 tests + `tsc --noEmit` for `backend` and
      `packages/validation`; record command, exit code, pass/fail/skip in `PROGRESS.md`.
      If no external PG is declared, record `BLOCKED_EXTERNAL` honestly.

---

## Wave 1 (P0) — Security, capability gates, UI query isolation

- [ ] **1.1 Layer independence** — confirm `available|partial|planned`,
      `capabilities` vs `requestedCapabilities`, workspace entitlement, offline matrix
      and the 7 auth layers stay separate. No flattened enum.
- [ ] **1.2 REQUESTED leak** — impact-audit all 67 profiles first, then make
      `requestedCapabilities` non-authorizing unless activated by workspace entitlement;
      return `403 { code: 'CAPABILITY_NOT_ENABLED', capability, state: 'REQUESTED' }`.
      Update the guard test to the new contract (not weaker), keep legacy
      `declared: false` behavior, and fail closed on DB lookup errors.
- [ ] **1.3 Missing route gates** — audit every route file; add profile gates for
      `operations.routes.ts` (`batch_expiry`, `serialized_items`, `project_costing`,
      `timesheet_billing`), then `project.routes.ts`, `quality.routes.ts`,
      `order-deposit.routes.ts`, warranty claims; `budgets*` stays shared-core.
- [ ] **1.4 `vertical-ops` RBAC + PATCH** — replace `invoice.read/create` with domain
      permissions; on PATCH fetch by `(id, workspace_id)` first (404 cross-tenant),
      then check profile capability + domain permission + transition + `accessReason`.
- [ ] **1.5 Three UI query leaks** — `use-business-profile.ts` explicit state machine +
      workspace-scoped query keys; `vertical-ops-panel.tsx` `enabled` gates;
      `gold-rate-board-panel.tsx` / `business-packs.ts` gold-KYC ownership so a
      jewellery workspace without FX fires zero `/api/fx/settings` requests.
- [ ] **1.6 Exit gate** — HTTP security/isolation tests + UI zero-unexpected-403 tests;
      real-PG run where available; record evidence.

---

## Wave 2 (P0) — Standards-backed 3-truth accounting core

- [ ] **2.1 Truth 1** — balanced journal entries, immutable posts, reversals only,
      no cross-currency summing, unknown cost never `0`.
- [ ] **2.2 ISO 4217 / `/100.0`** — audit `FRACTION_DIGITS`, `money.ts`,
      `invoice-math.ts`, `money-units.ts`, and
      `docs/journal-lines-currency-memorandum-01-migration.sql` (~line 123); PG tests
      across 0/2/3-decimal currencies; no hidden 10× `IRT`↔`IRR`.
- [ ] **2.3 Largest-Remainder** — deterministic allocation for `splitTableBill` and
      multi-line tax/discount; line totals sum to header; `original + reversal === 0`.
- [ ] **2.4 Truth 2** — quantity/commodity subledger; IAS 21 fixed physical obligations;
      IFRS 15 principal vs agent; dual-UOM only where configured.
- [ ] **2.5 Truth 3** — FIFO/AVCO/Standard preserved; every stock mutation routed through
      the single costing engine; IAS 2 abnormal spoilage expensed immediately.
- [ ] **2.6 SQL reconciliation invariants** — journal balance, stock balance vs
      movements, batch/roll remaining vs stock, cost layers vs inventory GL, party
      commodity balance vs commodity movements.
- [ ] **2.7 Bazaar core + idempotency** — checks/PDC, credit limits, deposits, Jalali
      dates, and payload-hash idempotency (`409 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`).
- [ ] **2.8 Exit gate** — reconciliation, currency scale, reversal and concurrency-lock
      tests on real PG.

---

## Wave 3 (P1) — 12-axis coverage on existing registries

- [ ] **3.1** Freeze the 12-axis contract and exact status vocabulary.
- [ ] **3.2** Map all 67 `INDUSTRY_KEYS` across terminology, onboarding, navigation,
      dashboard KPIs, catalog, POS columns, modules, accounting binding, print profile,
      RBAC, offline policy, cross-industry isolation.
- [ ] **3.3** Anti-clone review; no cosmetic label/color clones.
- [ ] **3.4 Exit gate** — 67 × 12 matrix complete, zero fake KPIs, zero clutter.

---

## Wave 4 (P1) — 11 flagship verticals (Tier-A + PG17 E2E)

- [ ] **4.1** Jewellery (IAS 21 gold-weight invariant)
- [ ] **4.2** Currency exchange (KYC, 6-dec rates, idempotency, reversal)
- [ ] **4.3** Apparel/footwear (size × color, atomic variant exchange)
- [ ] **4.4** Hardware/building materials (dual measurement, weighbridge)
- [ ] **4.5** Dairy (density, FEFO, spoilage GL, returnable containers)
- [ ] **4.6** Fabric (rolls, remnants, over-cut rejection)
- [ ] **4.7** Mechanic/repair (state machine, parts costing, no double-charge)
- [ ] **4.8** Car dealer (IFRS 15 consignment, VIN lock, trade-in)
- [ ] **4.9** Clinic (clinical RBAC, patient linkage, accessReason, zero PHI)
- [ ] **4.10** Pharmacy (atomic prescription → batch → inventory → costing)
- [ ] **4.11** Restaurant/cafe (table-service boundary, atomic outbox)
- [ ] **4.12 Exit gate** — UI → API → PG reload → SQL reconciliation → negative/isolation.

---

## Wave 5 (P2) — Remaining 56 industries (8 execution cohorts)

- [ ] **5.1–5.8** Audit each cohort; verify 12 axes, remove irrelevant UI/queries,
      enforce `403 CAPABILITY_NOT_ENABLED`, preserve 67 generic journeys.
- [ ] **5.9** Update the single canonical
      `docs/industry-audit/INDUSTRY-67-MASTER-MATRIX.md`.
- [ ] **5.10 Exit gate** — 67/67 audited and honestly classified.

---

## Wave 6 (P2) — Scale, offline/sync, locale, responsive

- [ ] **6.1** Tenant-first composite/partial indexes; bounded KPI aggregates; keyset
      pagination.
- [ ] **6.2** Row-level locking / optimistic versions for last-stock, pharmacy batch,
      roll cutting, VIN reservation; prove no double-spend.
- [ ] **6.3** Lazy-load heavy vertical panels.
- [ ] **6.4** Offline matrix enforcement; local-engine sync, duplicate replay rejection,
      conflict handling, poison-pill quarantine, no server deletion on local GC.
- [ ] **6.5** `fa`/`af`/`en` Playwright: RTL/LTR, regional vocabulary, numeral parsing,
      Jalali accuracy, no raw keys, no overflow at `375×812` and `1366×768`.
- [ ] **6.6 Exit gate** — index checks + sync/poison-pill tests + 3-locale responsive
      Playwright PASS.

---

## Wave 7 (P3) — Quality gates, migration hygiene, release decision

- [ ] **7.1** Migrations: additive, idempotent, RLS, grants/revokes, safe `search_path`,
      `NOT VALID` → `VALIDATE`, `docs/VERIFY-*.sql`, `*.pg.test.ts` run twice, label
      `PENDING HUMAN CONFIRMATION`.
- [ ] **7.2** `tsc --noEmit`, ESLint (0 errors), domain/accounting invariants, real-PG,
      HTTP security, Playwright, local-engine, `git diff --check`, `git status`.
- [ ] **7.3** Split release decision: machine gates vs human/external gates.
- [ ] **7.4** Produce `SPECIALIZED-E2E-EXECUTION-REPORT.md`, update `PROGRESS.md`, and
      the Persian final report.

---

## Commands (from each package)

```bash
# backend
cd backend && npx tsc --noEmit
cd backend && npx vitest run src/__tests__/v8-wave0-contract.test.ts
cd backend && npx eslint src/__tests__/helpers/real-postgres.ts src/__tests__/helpers/v8-test-matrix.ts

# packages/validation
cd packages/validation && npx tsc --noEmit
cd packages/validation && npx vitest run src/__tests__/industry-isolation-67.test.ts src/__tests__/feature-packs.test.ts

# packages/ui (Wave 1)
cd packages/ui && npx tsc --noEmit
cd packages/ui && npx vitest run <touched-tests>
```

External disposable PG (opt-in, never a production/Supabase host):

```bash
HISABCHE_TEST_PG_URL=postgres://postgres:postgres@127.0.0.1:5432/postgres \
HISABCHE_ALLOW_EXTERNAL_TEST_PG=1 \
npx vitest run <file>.pg.test.ts
```

`BLOCKED_EXTERNAL` is the honest result when no disposable server is declared.
