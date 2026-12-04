# HISABCHE — APPROVAL PROMPT v2.0

**300 Ideas × Existing Shared Cores × Current-UI Compression — Duplicate-Free Execution Prompt**

Basis: fresh clone `5d5e5e0` ("fixed adminpanel324"), verified 2026-12-04. Scanned: all 137 backend routes, full `packages/ui` tree, ideas 1–100 (owner batch 1), 101–200 (audit batch 2), 201–300 (owner batch 3).

Purpose: every idea must (a) attach to an existing shared core, (b) compress into the current UI, (c) carry an honest status tag, (d) never duplicate another idea or an existing capability. No implementation before the owner signs §8. The agent never pushes, never runs anything against production, and implements only what this prompt authorizes.

- **pinned_commit:** `5d5e5e06`
- **pinned_date:** `2026-12-03`
- **status:** `AWAITING_OWNER_SIGNATURE` (§8 unsigned — no wave may start)

---

## §0 · Compression Rule (mandatory filter, applied to every idea before build)

```text
Q1. Can the idea reuse one of the 22 existing engines (ENGINES in business-capabilities.ts)
    or one of the cross-cutting cores in §2?
      → YES: extend that engine (add fields/routes/views) — never rebuild.
      → NO : NEEDS_OWNER_DECISION — justify a new engine in writing first.
Q2. Does the idea fit inside one of the 10 canonical UI surfaces in §3?
      → YES: add it as a tab / view / column / field / action inside that surface.
      → NO : NEEDS_OWNER_DECISION — justify a new top-level section first.
Q3. Does the idea apply to all 67 industries, or only some?
      → ALL : no gating.
      → SOME: profileAllowsCapability gating in API + Local Engine + UI, default OFF.
Q4. Does it duplicate another idea or existing code? Check §1 ledger first.
      → DUPLICATE: use the canonical target; the merged ID is never built separately.
```

## §1 · Duplicate Elimination Ledger (the no-duplicate guarantee)

### 1.1 Cross-batch merges — these 21 IDs from 201–300 are NEVER built separately

| Merged ID | Reason (verified)                                                                                    | Canonical target  |
| --------- | ---------------------------------------------------------------------------------------------------- | ----------------- |
| 203       | 113 already covers customer and product duplicate merge; AI detection = enhancement of 113           | 113               |
| 208       | Auto re-order draft from purchase pattern = 199; one-click repeat = 198                              | 198/199           |
| 223       | Loyalty tiers (bronze/silver/gold) = VIP auto-tier idea on existing loyalty-credit.routes.ts         | 119               |
| 233       | Market-basket (Apriori) = basket analysis 178                                                        | 178               |
| 235       | Cash forecast already exists: intelligence-forecast.routes.ts = "N3 — cash forecast"                 | exists (N3) + 129 |
| 236       | Price sensitivity = price-change simulator 171                                                       | 171               |
| 237       | Branch performance comparison = branch comparison 173                                                | 173               |
| 238       | Seasonal sales forecast = demand-forecast family 204                                                 | 204               |
| 248       | Commission automation = commission engine 104                                                        | 104               |
| 250       | Auto backup → snapshots are explicitly "not a backup"; restore family = 165                          | 165               |
| 254       | Document/invoice data extraction = OCR assistant 201                                                 | 201               |
| 259       | Multimedia attachments = internal attachments 162 / customer documents 115                           | 162/115           |
| 263       | Shared notes on records already exist: notes.routes.ts + entity-notes.tsx; sharing enhancement → 153 | 153               |
| 267       | Team calendar = operational_events with event_type: team_meeting in the Wave-1 calendar              | Wave 1            |
| 269       | Periodic performance review forms = employee scorecard 152                                           | 152               |
| 271       | Custom fields already exist: custom-fields.routes.ts (file-type = enhancement via 170)               | exists            |
| 274       | Report builder already exists: custom-reports.routes.ts (Capability #145)                            | exists            |
| 275       | Custom dashboard already exists: page-customizer.tsx, global-page-customizer.tsx, custom-kpis.tsx    | exists            |
| 280       | Custom translations = 169 on existing translate.routes.ts                                            | 169               |
| 291       | Sandbox already exists: sandbox.routes.ts implements create + reset                                  | exists            |
| 298       | Business scenario simulation = cash what-if 129 + price simulator 171                                | 129/171           |

### 1.2 Kept pairs with mandatory cross-references (related, not duplicates)

210↔243 (compute reorder point → automate PO: one pipeline, two stages) · 226↔200 (customer wishlist vs staff POS favorites — same pattern, different actor) · 225↔149 + batch1#39 (225 = generic complement engine; 149 = in-cart substitute; batch1#39 toys = a gating instance of 225) · 231↔176 (cohorts feed repeat-rate targets) · 234↔109 (journey timeline is the data source for channel attribution) · 239↔107/108 (campaign ROI joins playbooks + discount effectiveness) · 244↔124 (approval engine rule vs expense use-case) · 245↔196↔161 (retention policy → archive automation → trash/recovery) · 212↔128 (standard accounting formats extend the accountant pack) · 242↔114 (AR reminders complement the customer statement) · 204↔175 (demand forecast feeds days-of-stock targets).

### 1.3 Corrections to draft v1.0 (verified, must be respected)

| Draft claim        | Verified fact                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 201–300: "~95 GAP" | After ledger §1.1: 21 merged, 8 already exist in code (235, 240 — business-health-panel.tsx exists, 263, 271, 274, 275, 280, 291), 13 NEEDS_OWNER (217, 218, 219, 220, 253, 256, 292, 293, 295, 296, 297, 299, 300), 10 deferred (281–290, low regional sales priority — owner may re-prioritize), ~48 in-scope (≈24 GAP, ≈15 flesh-out, ≈9 RE-VERIFY). Final counts lock in IDEA-LEDGER.md at execution. |
| Wave A "27 ideas"  | The draft's own list contains 34 IDs. Count corrected to 34.                                                                                                                                                                                                                                                                                                                                              |
| Wave B "31 ideas"  | The draft's own list contains 42 IDs. Count corrected to 42.                                                                                                                                                                                                                                                                                                                                              |
| Wave D "15 ideas"  | The draft's own list contains 17 IDs. Count corrected to 17.                                                                                                                                                                                                                                                                                                                                              |

> **Session 0 re-check (this clone):** §5 actually enumerates 33 IDs for Wave A
> and 53 for E1–E7, and two more capabilities already ship (178, 231). The
> machine ledger in `docs/product/IDEA-LEDGER.md` is authoritative over the
> prose counts. See its §2.

## §2 · Shared-Core Attachment Map (every idea lands here — 22 engines + cross-cutting cores)

Existing paths are from the verified clone; each line lists the idea IDs that MUST extend it (not rebuild it).

| #     | Core (engine)                                                                                                                                                                                                          | Existing backend · UI                                                                                                                                                 | Attached ideas                                                                                                                                                 |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `sales_invoice`                                                                                                                                                                                                        | `invoice.service.ts` · `ui/invoice-builder`, `invoices`                                                                                                               | 101, 105, 127, 133, 198, 199, 200 · 201 (OCR→draft), 241 (auto-send), 242 (reminder seq.)                                                                      |
| 2     | `inventory_catalog`                                                                                                                                                                                                    | `inventory.service.ts` · `ui/warehouse`                                                                                                                               | 137–150, 152 · 210 (reorder point), 226 (wishlist source), 243 (auto-PO)                                                                                       |
| 3     | `appointments_resources`                                                                                                                                                                                               | `appointment.routes.ts`, `capacity.routes.ts` · `ui/service-delivery`                                                                                                 | 116, 132, 33, 47, 64 · 249 (auto-reserve), 267→Wave 1                                                                                                          |
| 4     | `work_orders_repair`                                                                                                                                                                                                   | `vertical-ops.service.ts` · `ui/extended-ops`                                                                                                                         | 33, 61 · 232 (service churn), 252 (WO docs)                                                                                                                    |
| 5     | `projects_time`                                                                                                                                                                                                        | `project.routes.ts` · `ui/projects` (projects surface exists)                                                                                                         | 29, 64 · 265 (simple PM = flesh-out)                                                                                                                           |
| 6     | `production_bom`                                                                                                                                                                                                       | `manufacturing.routes.ts` · `ui/manufacturing`                                                                                                                        | 4, 30                                                                                                                                                          |
| 7     | `delivery_logistics`                                                                                                                                                                                                   | `delivery.service.ts` · `ui/service-delivery`                                                                                                                         | 51, 54, 121 · 247 (branch/channel sync), 218→owner                                                                                                             |
| 8     | `costing_ledger`                                                                                                                                                                                                       | `accounting.service.ts`, `inventory-costing.routes.ts` · `ui/accounting`                                                                                              | 123–136, 128 · 212 (standard formats), 245 (archive exec.)                                                                                                     |
| 9     | `workforce_payroll`                                                                                                                                                                                                    | payroll services · `ui/team-and-payroll`, `ui/timesheets`                                                                                                             | 103, 104, 151, 152, 154 · 268 (leave), 269→152                                                                                                                 |
| 10    | `approvals_workflow`                                                                                                                                                                                                   | `workflow.routes.ts`, `rules.routes.ts` · `ui/approvals`, `ui/workflow`                                                                                               | 155, 160 · 244 (rule-based approvals), 273, 277                                                                                                                |
| 11    | `exchange`                                                                                                                                                                                                             | `exchange.routes.ts` · `ui/exchange`                                                                                                                                  | 131                                                                                                                                                            |
| 12    | `vertical_ops` (13 record types)                                                                                                                                                                                       | `vertical-ops.routes.ts` · `ui/extended-ops`                                                                                                                          | 10, 43, 229 (realEstate tour record) · 281–290 (sustainability records — deferred)                                                                             |
| 13–22 | remaining engines (`sales_orders`, `procurement`, `quality_claims`, `contracts_recurring`, `assets_rental`, `agriculture_livestock`, `forecast_insights`, `pricing_rates`, `deposits_installments`, `package_credits`) | verified in registry                                                                                                                                                  | 204/210 attach to `forecast_insights`; 224 to `pricing_rates`+promotions; 223→119 to `package_credits`/loyalty-credit                                          |
| C1    | AI platform                                                                                                                                                                                                            | `ai.routes.ts`, `ai-chat.routes.ts`, `ai-pipeline.routes.ts`, `admin-ai.routes.ts` · `ui/ai`, `dashboard/ai-insights.tsx`                                             | 201, 202, 204, 205, 206, 207, 209, 210, 232 (253 = owner/deferred NLP)                                                                                         |
| C2    | Customer portal & engagement                                                                                                                                                                                           | `customer-portal.routes.ts`, `engagement.routes.ts` (`/p/:slug/*`) · `ui/engagement`, `ui/public-experience`                                                          | 115, 118, 120, 186 · 221, 222, 226, 225 (display), 227, 228, 229, 230                                                                                          |
| C3    | Rules & automation                                                                                                                                                                                                     | `rules.routes.ts`, `automation.routes.ts` · `ui/work-queue`                                                                                                           | 241–249 family, 273, 277, 264 (targeted notifications on `notification.routes.ts`)                                                                             |
| C4    | Integrations & platform                                                                                                                                                                                                | `admin-gateways.routes.ts`, `odata.routes.ts`, `mcp.routes.ts`, `developer.routes.ts`, `sync.routes.ts`, `email-otp.routes.ts`, `payments.routes.ts`, `tax.routes.ts` | 211 (gateways exist — extend), 212, 213 (public docs/sandbox on developer routes), 214, 215, 216 · 166 (webhooks), 260 (export formats), 217–220 = NEEDS_OWNER |
| C5    | Operational calendar (Wave 1 prerequisite)                                                                                                                                                                             | new core per `HISABCHE-OPS-CAL-10OF10.md`                                                                                                                             | 116, 132, 33, 47, 64 · 249, 267                                                                                                                                |

## §3 · Current-UI Compression Map (10 canonical surfaces — nothing new at top level)

| Surface                                      | Existing components                                                                                                                                          | New ideas compress as                                                                                                                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. `/dashboard`                              | `DashboardView` (SegmentedControl chart \| funnel, lines 804–810), `DashboardRegistry.ts`, `business-health-panel.tsx`, `ai-insights.tsx`, `custom-kpis.tsx` | third view `schedule` (Wave 1 calendar) · AI forecast cards (204, 232) · target progress bars (103) · health retag (240 = flesh-out of existing panel)                                                        |
| 2. `/invoices`                               | `InvoiceBuilderContainer`, `SalesOrdersContainer`, `invoice-detail`                                                                                          | quotes tab (101) · drafts tab (199) · repeat action (198) · allocation modal (127) · OCR import button (201) · auto-send toggle (241) · reminder sequence (242)                                               |
| 3. `/customers`                              | `CustomersHubContainer`, CRM panel (interactions/tasks exist)                                                                                                | statements (114) · tickets (118/221) · tier field (119/223) · attachments (115) · wishlist view (226) · cohort view (231) · deal stages (102) · review forms (152/269)                                        |
| 4. `/operations`                             | `vertical-ops`, `manufacturing`, `delivery` containers                                                                                                       | production schedule (4, 30) · milestones (29) · delivery board/queue (51, 54, 121, 247) · auto-reserve (249)                                                                                                  |
| 5. `/warehouse`                              | `WarehouseDetailContainer`, inventory, `cycle-count`                                                                                                         | traceability (138) · consignment (139) · transfers (140) · FEFO sort (144) · markdown (148) · data-quality (150) · label print (137) · reorder-point panel (210/243) · price history (142)                    |
| 6. `/accounting`                             | `AccountingPage`, bank view (statement import exists)                                                                                                        | checks (123) · expenses approval (124) · petty-cash (125) · close-period (126) · accountant pack (128/212) · in-transit (135) · fee auto-expense (134) · bank matching (130)                                  |
| 7. `/analysis`                               | `AnalysisPage` (six engine read-side exists), `custom-reports`                                                                                               | 171, 172, 173, 174, 175, 176, 177, 178, 179, 180 · 231, 234, 239 · merged 233/236/237/238 land here                                                                                                           |
| 8. `/settings`                               | `SettingsPage`, `PlanLimitsPanel`, permissions views                                                                                                         | integrations tab (211, 212, 213, 166, 260) · data retention (196) · devices/sessions (194) · branding (279) · print templates (276) · field-level roles (278) · form builder (272)                            |
| 9. Public `/p/:slug/*`, storefront, showcase | `public-experience`, storefront, marketplace routes                                                                                                          | ratings (222) · complements (225) · wishlist (226) · compare (227) · video (228) · 360 tour (229) · seat/table pick (230) · brochure PDF (181) · QR source (182) · promo banner (183) · listing quality (187) |
| 10. Admin panel                              | 13+ `admin-*.routes.ts`                                                                                                                                      | gateway/provider configs (211) · public API program (213) · feature-flag experiments (292, 293, 297 → owner) · roadmap/feedback (295, 296 → owner) · usage metrics (110)                                      |

Rule: an idea requiring an 11th top-level surface or a new sidebar section = NEEDS_OWNER_DECISION. Parallel component families are forbidden; reuse `SegmentedControl`, tabs, `DashboardRegistry`, `page-customizer`.

## §4 · Industry Gating (compact rules, full matrix generated per idea spec)

| Group              | Industries (registry keys)                                                                                                                                      | Applies to                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| G0 all             | all 67                                                                                                                                                          | 101, 105, 123–128, 152, 160, 161–170, 179, 180, 194–197, 201, 241–246, 251–258, 260–264 |
| G1 time-based      | education, clinic, barber, beautySalon, repairs, mechanic, transport, freightTransport, passengerTransport, courier, consulting, photography, wedding, security | Wave-1 calendar surfaces, 116, 132, 249, 267                                            |
| G2 batch-sensitive | pharmacy, dairy, grocery, spices, cosmetics, fruitVegetable, butcher, bakery                                                                                    | 138, 144, 41–43 surfaces, 201 (inbound lots)                                            |
| G3 multi-branch    | any workspace with >1 branch (runtime check)                                                                                                                    | 140, 147, 173, 184, 135, 247                                                            |
| G4 regulated       | currencyExchange, jewellery, realEstate, pharmacy                                                                                                               | 219, 256 (owner), 10, 43                                                                |
| G5 public-facing   | any workspace with an active storefront/showcase                                                                                                                | 221–230, 181–187                                                                        |

Default OFF; enabled via `profileAllowsCapability` in API + Local Engine + UI simultaneously; server-side enforcement is the source of truth. The 10×10 sample matrix in draft §3 remains valid as an illustration; the full matrix ships inside each per-idea spec doc.

## §5 · Execution Waves (corrected counts; strict order; ≤10 ideas per run-batch; full PG suite green between waves)

| Wave     | Content                                                                                                                                                                                                                                                   | Ideas                                            | Prerequisite                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------- |
| 0        | Strict test gates T0–T6: reproduce suite, fix role `"anon" does not exist` + `permission denied for table omega_fraud_scans` via role bootstrap (SQL in master spec §W0/T1), atomic plan-limit lock + concurrency test, CI green on all 4 workflows       | master spec §W0                                  | —                                                                |
| C        | Operational calendar (10/10 design)                                                                                                                                                                                                                       | Wave-1 calendar + 116, 132, 267, 249 attach here | Wave 0                                                           |
| A        | Flesh-out existing (cheapest, infra exists) — 34 ideas: 102, 107, 115, 116, 118, 120, 121, 129, 130, 132, 136, 141, 144, 146, 151, 153, 156, 157, 158, 168, 169, 170, 174, 175, 176, 178, 183, 185, 186, 187, 193, 195, 197                               | §G/§2/§3                                         | Wave 0 (C for 116/132/129-pairing items where calendar-attached) |
| B        | Light GAP, no DB migration — 42 ideas: 101, 103, 104, 106, 108, 109, 111\*, 112, 113, 117, 119, 122, 125, 128, 134, 135, 142, 143, 148, 150, 152, 154, 159, 160, 161, 162, 163, 167, 171, 172, 177, 179, 180, 181, 182, 188, 189, 192, 194, 198, 199, 200 | §2/§3                                            | Wave 0                                                           |
| D        | Heavy GAP with migrations (file + VERIFY + PENDING HUMAN CONFIRMATION) — 17 ideas: 123, 124, 126, 127, 131, 133, 137, 138, 139, 140, 145, 147, 164, 165\*, 166, 184, 196\*                                                                                | §2/§3                                            | Wave 0                                                           |
| E1       | AI on existing AI routes: 201, 202, 204, 205, 206, 207, 209, 210, 232                                                                                                                                                                                     | core C1                                          | Waves 0, A                                                       |
| E2       | Automation on rules/automation engine: 241, 242, 243, 244, 245, 246, 247, 249                                                                                                                                                                             | core C3                                          | Wave 0, C (249)                                                  |
| E3       | CX portal & public: 221, 222, 225, 226, 227, 228, 229, 230                                                                                                                                                                                                | core C2                                          | Wave 0                                                           |
| E4       | Analytics: 231, 234, 239 (+ merged 233/236/237/238 via canonicals)                                                                                                                                                                                        | `/analysis`                                      | Wave 0                                                           |
| E5       | Team & knowledge: 251, 252, 255, 257, 258, 260, 261, 262, 264, 265, 266, 268, 270                                                                                                                                                                         | cores C3/C5, notes, HR                           | Wave 0                                                           |
| E6       | Personalization enhancements: 272, 273, 276, 277, 278, 279 (271, 274, 275, 280, 291 = already exist; only ledger note)                                                                                                                                    | `/settings`, existing engines                    | Wave 0                                                           |
| E7       | In-scope integrations: 211, 212, 213, 214, 215, 216                                                                                                                                                                                                       | core C4                                          | Wave 0                                                           |
| excluded | NEEDS_OWNER: 217, 218, 219, 220, 253, 256, 292, 293, 295, 296, 297, 299, 300 · deferred: 281–290 · merged: §1.1 (21) · exists: 8                                                                                                                          | —                                                | owner decision                                                   |

\* = carries NEEDS_OWNER_DECISION flag (111 in-app upgrade path, 165 restore infra, 196 retention policy): spec written, build only after owner sign-off.

## §6 · Per-Idea Acceptance — an idea becomes VERIFIED_COMPLETE only when ALL hold

1. **Core reuse:** extends an existing engine/core from §2 (never a new engine) — reviewer greps for the attached paths.
2. **UI compression:** lives inside a §3 surface as tab/view/field/column/action (never a parallel component or new top-level section).
3. **Gating:** `profileAllowsCapability` enforced in API + Local Engine + UI; default OFF; server-side check is authoritative.
4. **Tests:** unit + HTTP on real PostgreSQL 17 (`openRealDatabase()` / `HISABCHE_TEST_PG_URL`), tenancy + permission tests, no weakened assertions, every remaining skip has a written reason.
5. **Evidence:** SHA + test counts + exit codes + screenshots in `e2e-evidence/<idea>/` for desktop/tablet/mobile; engine version printed.
6. **i18n:** `fa`/`af`/`en` added simultaneously; Dari copy reviewed, not copied from Iran-Persian; RTL + 360px no horizontal scroll.
7. **Offline:** if the industry needs it — outbox + client-id + conflict resolution; local ≠ accepted-on-server; per the local-engine contract.

Status ladder per idea: `NOT_IMPLEMENTED → PLANNED → IMPLEMENTED_NOT_VERIFIED → VERIFIED_COMPLETE` (`BLOCKED` / `NEEDS_OWNER_DECISION` branch off). Claims never exceed evidence.

## §7 · Hard Prohibitions

No push / no PR / local commit only · no production DDL · never touch `.env*` (history contains leaked secrets: 02dbc66, c95f6e2, f9a3e68 — rotation is owner-only) · never weaken or skip tests to go green · PGlite never substitutes real PostgreSQL · no new engine, no new top-level route/section, no parallel component family without NEEDS_OWNER_DECISION · all documents SHA-pinned and re-pinned at session end (`IDEA-LEDGER.md`, `PROGRESS.md`, `PROJECT_STATE.md`) · replace the stale `docs/prompts/HISABCHE-100-MASTER-PROMPT.md` in the first commit · every PASS/VERIFIED_COMPLETE claim carries fresh reproducible evidence.

## §8 · Owner Approval Block (execution starts only after this is signed)

```text
HISABCHE — OWNER APPROVAL — Idea Catalog 1–300, Compression Plan v2.0

I have reviewed the 300-idea catalog, the duplicate ledger (§1), the core-attachment
map (§2), the UI compression map (§3), and the waves (§5), and I approve:

[ ] Wave 0  — strict test gates first (PG suite green, CI green, atomic plan-limit)
[ ] Wave C  — operational calendar (10/10 design)
[ ] Wave A  — flesh-out existing (34 ideas)
[ ] Wave B  — light GAP (42 ideas, incl. flagged 111)
[ ] Wave D  — heavy GAP with migrations (17 ideas, incl. flagged 165, 196)
[ ] Wave E1–E7 — batch 201–300 in-scope (~48 ideas post-dedup)
[ ] Merges in §1.1 accepted (21 IDs folded into canonical targets)
[ ] Excluded set accepted: 13 NEEDS_OWNER + 10 deferred (281–290) + 8 already-exist

Rejected ideas (IDs + reason): ______________________________
Re-prioritized ideas (IDs + wave): ___________________________
Owner decisions released today (111 / 165 / 196 / 217–220 / 253 / 256 / 292–300):
_____________________________________________________________
Date: ____________   Signature: ____________
```

## §9 · Output After Signature (docs/ write plan)

```text
docs/
├── prompts/HISABCHE-MASTER-EXECUTION-PROMPT.md          (this file — supersedes v4.0 FINAL)
├── product/
│   ├── IDEA-LEDGER.md                                   (1–300: id · title · core · surface · wave · status · evidence · date)
│   ├── ideas/NNN-<slug>.md                              (per executed idea: core, paths, gating, acceptance, status)
│   ├── HISABCHE-OPS-CAL-10OF10.md
│   ├── HISABCHE-IDEAS-1-100-BATCH1.md
│   └── HISABCHE-IDEAS-101-200-BATCH2.md
└── architecture/industry/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md
```

Every per-idea doc contains: title & category · attached core (§2 row) · UI surface & compression shape (§3 row) · backend/validation/api/ui paths · industry gating group · acceptance checklist (§6) · status ladder entry. The ledger is append-log; nothing is rewritten from scratch; documents are re-pinned to the worked SHA at every session end.

---

# Annex A — Session 0 findings (appended by the agent; NOT part of the signed text above)

These are measurements taken against `5d5e5e06` before any wave started. They
correct the prose above where it disagrees with the clone, and they are the
reason several §9 artifacts exist in a different shape than the tree shows.

## A.1 Verified facts

| Claim                         | Result  | How it was checked                                                                                                           |
| ----------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 22 existing engines           | **22**  | `packages/validation/src/schemas/business-capabilities.ts` — keys at lines 94–373                                            |
| `operational_events` exists   | **no**  | no reference under `backend/src`; absent from `docs/registry/db-schema.md`                                                   |
| 178 basket analysis exists    | **yes** | `backend/src/services/operations/core-ops-extensions.service.ts` → `computeMarketBasketCrossSell`; `GET /api/ops/cross-sell` |
| 231 cohorts exists            | **yes** | `backend/src/routes/analysis.routes.ts:L144` → `GET /api/analysis/cohorts`                                                   |
| 235 cash forecast exists      | **yes** | `backend/src/routes/intelligence-forecast.routes.ts:L22` → `GET /api/intelligence/cash-forecast`                             |
| 240 business health exists    | **yes** | `packages/ui/src/components/ui/dashboard/business-health-panel.tsx`                                                          |
| 263 notes exist               | **yes** | `backend/src/routes/notes.routes.ts` + `packages/ui/src/components/ui/entity-notes.tsx`                                      |
| 271 custom fields exist       | **yes** | `backend/src/routes/custom-fields.routes.ts`                                                                                 |
| 274 report builder exists     | **yes** | `backend/src/routes/custom-reports.routes.ts`                                                                                |
| 275 custom dashboard exists   | **yes** | `packages/ui/src/components/ui/page-customizer.tsx` + `global-page-customizer.tsx`                                           |
| 280 custom translations exist | **yes** | `backend/src/routes/translate.routes.ts`                                                                                     |
| 291 sandbox exists            | **yes** | `backend/src/routes/sandbox.routes.ts`                                                                                       |
| 119 loyalty credit exists     | **yes** | `backend/src/routes/loyalty-credit.routes.ts`                                                                                |

## A.2 Count corrections (the ledger is authoritative)

- Wave A: §5 lists **33** IDs (prose says 34); after 178 is reclassified as
  existing, **32** build rows remain.
- Wave E1–E7: §5 lists **53** IDs (prose says "~48"); after 231 is reclassified,
  **52** build rows remain.
- §1.3 says "8 already exist"; the clone shows **10** (178 and 231 also ship).
- **10 IDs have no bucket at all**: 105, 110, 114, 149, 155, 173, 190, 191, 224, 294. Each is either scheduled nowhere or named only as a cross-reference. They
  are listed as `NEEDS_OWNER_DECISION (unclassified)` and must be placed before
  their wave can be considered complete.

## A.3 Document map (what §9 asks for vs what exists)

| §9 path                                                                       | State                                                                                                                                                                       |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/prompts/HISABCHE-MASTER-EXECUTION-PROMPT.md`                            | **this file**                                                                                                                                                               |
| `docs/prompts/HISABCHE-100-MASTER-PROMPT.md`                                  | replaced by a superseded stub pointing here                                                                                                                                 |
| `docs/product/IDEA-LEDGER.md`                                                 | generated by `node scripts/product/idea-ledger.mjs`                                                                                                                         |
| `docs/product/ideas/`                                                         | `README.md` (template + status ladder); per-idea specs are created **when a wave is signed** — none exist yet because §8 is unsigned                                        |
| `docs/product/HISABCHE-OPS-CAL-10OF10.md`                                     | written (Wave C design, not built)                                                                                                                                          |
| `docs/product/HISABCHE-IDEAS-1-100-BATCH1.md`                                 | **missing** — owner catalog not in the repo; nothing to transcribe                                                                                                          |
| `docs/product/HISABCHE-IDEAS-101-200-BATCH2.md`                               | **missing** — same; batch 2 IDs are carried in the ledger instead                                                                                                           |
| `docs/architecture/industry/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md` | not duplicated — the canonical text already lives at `docs/prompts/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md`; a second copy would violate the no-duplicate-doc rule |

## A.4 Wave 0 (T0–T6) status at this commit

Wave 0 was executed in the previous session and committed by the owner as
`a83d9e06` ("fixed adminpanel323"). The evidence is re-run and recorded in
`PROGRESS.md` §"Execution plan v2.0". Summary: T1 role bootstrap, T2 atomic
plan-limit RPC, T3 authorization/CORS/panel guards, T4 web layout restore, T6
registry pins. CI workflow execution remains local-only (`BLOCKED_EXTERNAL`).
