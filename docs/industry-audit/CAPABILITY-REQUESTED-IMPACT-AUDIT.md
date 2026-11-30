# Capability `requestedCapabilities` Impact Audit (V8 Wave 1, item 1.2)

**Status:** impact audit recorded — **enforcement change PENDING OWNER DECISION**
**Date:** 2026-11-30
**Scope:** `packages/validation/src/schemas/industry-profiles.ts` (`build()` IP:848–876,
`requestedCapabilitiesForTypes` IP:1198–1211, `profileAllowsCapability` IP:1222–1239),
`backend/src/middleware/profile-capability.middleware.ts`, `packages/local-engine/src/auth.ts`,
and the 15 UI call sites of `profileAllowsCapability`.

## Why this file exists

V8 Wave 1 requires `requestedCapabilities` to stop authorizing API access
(`403 { code: "CAPABILITY_NOT_ENABLED", capability, state: "REQUESTED" }`), but the same
prompt requires an **impact audit of all 67 profiles first** so that capabilities which are
already live for a trade are reclassified instead of being switched off. This file is that
audit. No registry, gate or route was changed in this step.

## Method (measured, not estimated)

`build()` stores `requestedCapabilities = enabled ∪ override.requested`, so the gate cannot
tell "switched on" from "asked for". The split below is computed from the canonical registry:

- **enabled** = `PROFILES[key].capabilities` (authorized today, `kind === 'specialized'`).
- **requested-only** = `PROFILES[key].requestedCapabilities` minus the enabled set.
- **usable** = `isUsableCapability()` (`business-capabilities.ts`: status `available` or `partial`).

Command (temporary probe, deleted after the run):

```
cd packages/validation && npx vitest run src/__tests__/zz-cap-audit.tmp.test.ts
```

Result: **67 industries · 110 enabled attachments · 78 requested-only attachments**, and
**every one of the 78 requested-only capabilities is `usable`** (0 unusable / 0 planned).

That last number is the finding that blocks a blind tightening: today a requested-only
capability is _not_ an unimplemented wish — it is an implemented engine that the trade's
screens and routes already use through `profileAllowsCapability`. Denying them at the API
would return `403` behind screens that currently render and work for **50 of 67 trades**.

## Audit table (measured)

`enabled` = authorized today · `requested-only (usable)` = authorized today **only** through
`requestedCapabilitiesForTypes` · `requested-only (unusable)` = would be denied by any policy.

<!-- TABLE -->

| Industry             | enabled                                                                                | requested-only (usable)                                                   | requested-only (unusable) |
| -------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------- |
| `retail`             | —                                                                                      | —                                                                         | —                         |
| `wholesale`          | —                                                                                      | —                                                                         | —                         |
| `grocery`            | multi_unit                                                                             | `batch_expiry`                                                            | —                         |
| `bakery`             | —                                                                                      | `recipe_bom`, `production_batch`, `batch_expiry`                          | —                         |
| `butcher`            | measurement, multi_unit, batch_expiry                                                  | —                                                                         | —                         |
| `restaurant`         | —                                                                                      | `table_service`, `recipe_bom`, `production_batch`                         | —                         |
| `cafe`               | —                                                                                      | `table_service`, `recipe_bom`, `production_batch`                         | —                         |
| `fruitVegetable`     | measurement, multi_unit                                                                | `batch_expiry`                                                            | —                         |
| `dairy`              | batch_expiry, multi_unit                                                               | —                                                                         | —                         |
| `nuts`               | measurement, multi_unit                                                                | —                                                                         | —                         |
| `spices`             | measurement, multi_unit                                                                | `batch_expiry`                                                            | —                         |
| `jewellery`          | measurement, weight_pricing, multi_unit                                                | `gold_purity`, `making_charges`, `gold_trade`                             | —                         |
| `watches`            | measurement, multi_unit                                                                | `serialized_items`, `warranty_claims`                                     | —                         |
| `currencyExchange`   | currency_exchange                                                                      | —                                                                         | —                         |
| `clothing`           | variants                                                                               | —                                                                         | —                         |
| `fabric`             | measurement, multi_unit, length_pricing                                                | `roll_cutting`                                                            | —                         |
| `fabricRoll`         | measurement, multi_unit, length_pricing                                                | `roll_cutting`                                                            | —                         |
| `shoes`              | variants                                                                               | —                                                                         | —                         |
| `carpet`             | measurement, multi_unit, variants                                                      | `area_pricing`, `roll_cutting`                                            | —                         |
| `tailoring`          | measurement                                                                            | `length_pricing`                                                          | —                         |
| `mobilePhones`       | serialized_items, variants                                                             | `warranty_claims`, `work_queue_sla`                                       | —                         |
| `computers`          | serialized_items, variants                                                             | `warranty_claims`                                                         | —                         |
| `computerComponents` | serialized_items, variants                                                             | `warranty_claims`                                                         | —                         |
| `electronics`        | serialized_items, variants                                                             | `warranty_claims`                                                         | —                         |
| `itServices`         | —                                                                                      | `work_queue_sla`, `contracts_recurring`                                   | —                         |
| `hardware`           | measurement, multi_unit                                                                | `tiered_pricing`                                                          | —                         |
| `buildingMaterials`  | measurement, multi_unit                                                                | `tiered_pricing`, `area_pricing`                                          | —                         |
| `paint`              | measurement, multi_unit, variants                                                      | `volume_pricing`                                                          | —                         |
| `timber`             | measurement, multi_unit, length_pricing                                                | `roll_cutting`                                                            | —                         |
| `glass`              | measurement, multi_unit                                                                | `area_pricing`                                                            | —                         |
| `construction`       | measurement, multi_unit                                                                | `project_costing`, `timesheet_billing`, `deposits_liability`              | —                         |
| `manufacturing`      | multi_unit                                                                             | `recipe_bom`, `production_batch`, `quality_inspection`, `cost_allocation` | —                         |
| `autoParts`          | auto_fitments                                                                          | `warranty_claims`                                                         | —                         |
| `carDealer`          | serialized_items, auto_fitments                                                        | `warranty_claims`                                                         | —                         |
| `mechanic`           | —                                                                                      | `work_queue_sla`, `warranty_claims`                                       | —                         |
| `fuel`               | measurement, multi_unit, fuel_tank_reconciliation                                      | `volume_pricing`                                                          | —                         |
| `furniture`          | variants, multi_unit                                                                   | —                                                                         | —                         |
| `kitchenware`        | —                                                                                      | —                                                                         | —                         |
| `homeAppliances`     | serialized_items, variants                                                             | `warranty_claims`                                                         | —                         |
| `stationery`         | multi_unit                                                                             | —                                                                         | —                         |
| `toys`               | variants, multi_unit                                                                   | —                                                                         | —                         |
| `giftShop`           | multi_unit                                                                             | —                                                                         | —                         |
| `pharmacy`           | batch_expiry, multi_unit, pharmacy_prescription, pharmacy_dispensing, insurance_claims | —                                                                         | —                         |
| `cosmetics`          | batch_expiry, variants, multi_unit                                                     | —                                                                         | —                         |
| `clinic`             | clinical_record, health_data_access                                                    | `resource_capacity`                                                       | —                         |
| `barber`             | —                                                                                      | `resource_capacity`                                                       | —                         |
| `beautySalon`        | —                                                                                      | `resource_capacity`                                                       | —                         |
| `optician`           | batch_expiry, serialized_items, multi_unit, optical_prescription, lens_order           | —                                                                         | —                         |
| `agriculture`        | measurement, multi_unit, batch_expiry                                                  | `crop_cycle`                                                              | —                         |
| `livestock`          | measurement, serialized_items, multi_unit                                              | `livestock_register`                                                      | —                         |
| `seedsFertilizer`    | measurement, multi_unit, batch_expiry                                                  | —                                                                         | —                         |
| `flowers`            | multi_unit                                                                             | `batch_expiry`                                                            | —                         |
| `transport`          | multi_unit                                                                             | `fleet_dispatch`, `delivery_pod`                                          | —                         |
| `freightTransport`   | measurement, multi_unit                                                                | `fleet_dispatch`, `delivery_pod`                                          | —                         |
| `passengerTransport` | multi_unit                                                                             | `fleet_dispatch`                                                          | —                         |
| `courier`            | —                                                                                      | `fleet_dispatch`, `delivery_pod`                                          | —                         |
| `travelAgency`       | multi_unit, travel_booking, supplier_settlement                                        | `deposits_liability`, `installments`                                      | —                         |
| `realEstate`         | measurement, multi_unit                                                                | `asset_rental`, `contracts_recurring`                                     | —                         |
| `printing`           | measurement, multi_unit, print_job                                                     | `production_batch`                                                        | —                         |
| `photography`        | multi_unit                                                                             | `resource_capacity`, `deposits_liability`                                 | —                         |
| `education`          | package_credits                                                                        | `installments`                                                            | —                         |
| `laundry`            | multi_unit, laundry_item_tracking                                                      | `work_queue_sla`                                                          | —                         |
| `repairs`            | work_queue_sla                                                                         | `warranty_claims`                                                         | —                         |
| `wedding`            | —                                                                                      | `resource_capacity`, `deposits_liability`, `contracts_recurring`          | —                         |
| `security`           | multi_unit                                                                             | `contracts_recurring`                                                     | —                         |
| `consulting`         | —                                                                                      | `project_costing`, `timesheet_billing`, `contracts_recurring`             | —                         |
| `other`              | —                                                                                      | —                                                                         | —                         |

## Blast radius by capability (groups as measured, not estimated)

| capability                                    | trades that reach it through `requestedCapabilities` today                                                                 |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `batch_expiry`                                | grocery, bakery, fruitVegetable, spices, flowers                                                                           |
| `recipe_bom`                                  | bakery, restaurant, cafe, manufacturing                                                                                    |
| `production_batch`                            | bakery, restaurant, cafe, manufacturing, printing                                                                          |
| `quality_inspection`, `cost_allocation`       | manufacturing                                                                                                              |
| `table_service`                               | restaurant, cafe                                                                                                           |
| `work_queue_sla`                              | mobilePhones, itServices, mechanic, laundry                                                                                |
| `warranty_claims`                             | watches, mobilePhones, computers, computerComponents, electronics, autoParts, carDealer, mechanic, homeAppliances, repairs |
| `resource_capacity`                           | clinic, barber, beautySalon, photography, wedding                                                                          |
| `contracts_recurring`                         | itServices, wedding, security, consulting, realEstate                                                                      |
| `deposits_liability`                          | construction, travelAgency, photography, wedding                                                                           |
| `project_costing`, `timesheet_billing`        | construction, consulting                                                                                                   |
| `roll_cutting`                                | fabric, fabricRoll, carpet, timber                                                                                         |
| `gold_purity`, `making_charges`, `gold_trade` | jewellery                                                                                                                  |
| `serialized_items`                            | watches                                                                                                                    |
| `tiered_pricing`                              | hardware, buildingMaterials                                                                                                |
| `area_pricing`                                | carpet, buildingMaterials, glass                                                                                           |
| `volume_pricing`                              | paint, fuel                                                                                                                |
| `length_pricing`                              | tailoring                                                                                                                  |
| `fleet_dispatch`                              | transport, freightTransport, passengerTransport, courier                                                                   |
| `delivery_pod`                                | transport, freightTransport, courier                                                                                       |
| `crop_cycle`                                  | agriculture                                                                                                                |
| `livestock_register`                          | livestock                                                                                                                  |
| `installments`                                | travelAgency, education                                                                                                    |
| `asset_rental`                                | realEstate                                                                                                                 |

Consumer call sites that would change behaviour with the gate (all reuse the same canonical
function; none may be duplicated):

- `backend/src/middleware/profile-capability.middleware.ts:44`
- `packages/local-engine/src/auth.ts:110`
- `packages/ui`: `customers-hub-container.tsx:123`, `dashboard-container.tsx:231–270`,
  `vertical-ops-panel.tsx:46`, `till-container.tsx:361`, `manufacturing-container.tsx:57–60`,
  `warehouse-detail-container.tsx:341–414`, `agriculture-panel.tsx:43–44`,
  `finance-compliance-panel.tsx:40`, `warehouse-diagnostics-panel.tsx:38`,
  `orders-express-panel.tsx:48`, `gold-rate-board-panel.tsx:63`
- `apps/web/e2e/journey-isolation-locales.spec.ts:183`, `journey-specialized-workflows.spec.ts:141`

## What must be decided (policy, not code)

Both options honour the V8 contract that `requestedCapabilities` never authorizes. They differ
in what happens to the 78 live attachments, which is a business statement no agent may invent:

### Option A — reclassify, then tighten (recommended)

For each trade above, move the capability from `override.requested` to `override.capabilities`
(it is implemented and the trade's screens use it), then let the gate authorize only
`capabilities`. `requestedCapabilities` keeps its documented meaning (V66 §3: "needs next")
and becomes useful again: it would only ever hold capabilities that are **not** switched on.
Blast radius: registry data for 49 trades; zero behaviour change for live workflows; the
`industry-profiles.test.ts` assertions that pin `bakery.capabilities === []` and
`mechanic.capabilities === []` must be rewritten to the new truth (they currently pin the
ambiguity itself).

### Option B — tighten now, accept the denials

Change `profileAllowsCapability` to read `profile.capabilities` only and return
`state: 'REQUESTED'` from the middleware. Honest, smallest diff, but 49 trades lose API access
behind screens that still render: mechanic's repair board, fabric/timber/carpet roll cutting,
restaurant/cafe table service, clinic/salon/wedding resource capacity, transport POD/dispatch,
construction/consulting project costing, warranty claims for 10 trades, `installments` for
education and travel. That is a functional regression, not a security fix.

## Decision required (owner)

1. Approve Option A and its 49-trade reclassification list (or name the trades whose
   requested-only capability must stay off).
2. Confirm `table_service` ownership: today it is reachable only through the local engine
   (no backend route), so it cannot be enforced server-side yet.
3. Confirm `installments` (travelAgency, education): shared core or specialized capability.

## Implementation plan once decided (no code changed in this step)

1. `packages/validation/src/schemas/industry-profiles.ts`
   - `requestedCapabilitiesForTypes`: return enabled capabilities only.
   - `profileAllowsCapability`: authorize `profile.capabilities` (+ explicit activation), never
     `profile.primaryDefinition.requestedCapabilities`.
   - Keep the undeclared (`declared === false`) bypass; a DB read error must stay fail-closed
     (`workspaceProfileOf` already throws).
2. `backend/src/middleware/profile-capability.middleware.ts`: on denial, report
   `state: 'REQUESTED'` when the capability is requested-only and usable, `'DISABLED'` otherwise.
3. Registry data: apply the approved reclassification only.
4. Tests (rewrite, never weaken): `packages/validation/src/__tests__/industry-isolation-67.test.ts`
   (expected-allowed set becomes enabled-only), `industry-profiles.test.ts` (the two
   `capabilities === []` assertions), `backend/src/__tests__/industry-isolation-http.test.ts`
   (403 shape gains `state`), plus a new negative test per reclassified trade.

**Post-migration verification query generated — PENDING HUMAN CONFIRMATION.** No migration is
required for this audit step; the registry and gate changes are code-only.

---

# Owner decision executed (2026-11-30)

The owner rejected a global Option A/B switch and required a per-capability, evidence-based
classification (`VERIFIED_IMPLEMENTED` · `SHARED_CORE` · `PARTIAL_IMPLEMENTATION` ·
`REQUESTED_ONLY`). The table below is that decision, implemented in the same change.

Measurement commands: `packages/validation` registry probe (`vitest`, temporary file, deleted)
→ **78 requested-only attachments across 49 trades, all usable**; evidence sweep over
`backend/src/routes`, `backend/src/services`, `backend/src/__tests__`, `packages/local-engine/src`,
`packages/ui/src`, `packages/api/src`, `docs/*.sql`.

## Classification of the 78 requested-only attachments

| Capability                                                                | Trades                                                                                                                     | UI entry                                   | Backend route (gate)                                                                | Permission / isolation                                 | Local engine                              | DB / SQL                          | Tests                                                                | Decision                                                                  |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------- | --------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `work_queue_sla`                                                          | mobilePhones, itServices, mechanic, laundry                                                                                | dashboard open-ticket board, customers hub | `repair.routes.ts`, `service-delivery.routes.ts` (gated)                            | `requireWorkspaceContext` + repair permissions         | index + industry isolation test           | repair tickets                    | `industry-isolation-http.test.ts`                                    | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `resource_capacity`                                                       | clinic, barber, beautySalon, photography, wedding                                                                          | dashboard today-sessions, customers hub    | `appointment.routes.ts`, `salon.routes.ts`, `service-delivery.routes.ts` (gated)    | workspace + appointment permissions                    | index                                     | service resources                 | `industry-isolation-http.test.ts`, `customers-hub.test.ts`           | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `contracts_recurring`                                                     | itServices, wedding, security, consulting, realEstate                                                                      | customers hub contracts tab                | `contracts.routes.ts` (gated)                                                       | workspace + contracts permissions                      | index + offline isolation test            | contracts                         | `industry-isolation-http.test.ts`                                    | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `roll_cutting`                                                            | fabric, fabricRoll, carpet, timber                                                                                         | warehouse roll panel                       | `roll-cutting.routes.ts` (gated)                                                    | workspace + stock permissions                          | index                                     | product rolls / cut pieces        | `roll-cutting-01.pg.test.ts`, http isolation                         | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `serialized_items`                                                        | watches                                                                                                                    | invoice detail + warranties section        | `warranty.routes.ts` (gated)                                                        | workspace + invoice permissions                        | `routes/serials.ts` + identity tests      | serial numbers                    | `offline-serial-identity.test.ts`, http isolation                    | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `warranty_claims`                                                         | watches, mobilePhones, computers, computerComponents, electronics, autoParts, carDealer, mechanic, homeAppliances, repairs | invoice / warehouse warranty section       | `quality.routes.ts` `/api/warranty-claims` — **gate added in this change**          | workspace + `invoice.read/create` + profile capability | index                                     | warranty claims + ledger          | `warranty-claim-idempotency.pg.test.ts`, `quality-warranty-chain`    | **VERIFIED_IMPLEMENTED** → enabled (gate closed)                          |
| `recipe_bom`, `production_batch`, `quality_inspection`, `cost_allocation` | manufacturing                                                                                                              | manufacturing hub, warehouse tabs          | `manufacturing.routes.ts` (gated on all four)                                       | workspace + manufacturing permissions                  | index                                     | BOM / batches / costing           | `production-batch.pg.test.ts`                                        | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `crop_cycle`                                                              | agriculture                                                                                                                | agriculture panel                          | `agriculture.routes.ts` (gated) + `agriculture.service`                             | workspace + stock permissions                          | `routes/agriculture.ts` + offline test    | crop cycles                       | http isolation, `extended-local-ops`                                 | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `livestock_register`                                                      | livestock                                                                                                                  | agriculture panel                          | `agriculture.routes.ts` (gated)                                                     | workspace + stock permissions                          | index                                     | livestock register                | http isolation (no dedicated pg test → limitation)                   | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `fleet_dispatch`, `delivery_pod`                                          | transport, freightTransport, passengerTransport (`fleet_dispatch` only), courier                                           | warehouse diagnostics panel                | `transport.routes.ts` (gated) + `transport.service`                                 | workspace + transport permissions                      | index                                     | deliveries / POD                  | http isolation, `business-composition`                               | **VERIFIED_IMPLEMENTED** → enabled                                        |
| `gold_purity`, `making_charges`, `gold_trade`                             | jewellery                                                                                                                  | gold rate board, invoice weight columns    | `metal-rates.routes.ts` (gated on the three)                                        | `invoice.read/create` + stock adjust for melt/scrap    | —                                         | `metal_*` columns, rate snapshots | `gold-01.pg.test.ts`, `v59-1-gold-routes-http.test.ts`               | **VERIFIED_IMPLEMENTED** → enabled (offline limitation)                   |
| `installments`                                                            | education, travelAgency                                                                                                    | invoice installments panel, orders panel   | `installments.routes.ts` — **no profile gate (correct: shared core)**               | workspace + finance permissions                        | `routes/installments.ts`                  | `installments-01-migration.sql`   | `installments.pg.test.ts`, `installment-service`, local route guards | **SHARED_CORE** (kept out of any trade gate)                              |
| `deposits_liability`                                                      | construction, travelAgency, photography, wedding                                                                           | finance panel, orders panel                | `order-deposit.routes.ts` — no profile gate (shared core)                           | workspace + order permissions                          | —                                         | order deposits                    | `order-deposit-*.pg.test.ts` (8 files)                               | **SHARED_CORE** (kept out of any trade gate)                              |
| `batch_expiry`                                                            | grocery, fruitVegetable, spices, flowers, bakery                                                                           | warehouse batches tab                      | `operations.routes.ts` `/batches*` — **no capability gate yet**, no backend pg test | workspace + stock permissions                          | `routes/batches.ts` + identity tests      | batches / `remaining_qty`         | local-engine batch identity only                                     | **PARTIAL_IMPLEMENTATION** → stays requested, 403 `state: REQUESTED`      |
| `table_service`                                                           | restaurant, cafe                                                                                                           | orders express panel (tables)              | **none** (local engine only)                                                        | **no server authorization exists**                     | local routes only, no backend counterpart | —                                 | local only                                                           | **PARTIAL_IMPLEMENTATION** → stays requested (`PENDING` backend chain)    |
| `project_costing`, `timesheet_billing`                                    | construction, consulting                                                                                                   | finance panel (no dedicated screen)        | `operations.routes.ts` / `project.routes.ts` — **no capability gate yet**           | workspace + project permissions                        | index                                     | timesheets                        | no capability test                                                   | **PARTIAL_IMPLEMENTATION** → stays requested (`PENDING` gate + UI)        |
| `area_pricing`                                                            | carpet, buildingMaterials, glass                                                                                           | —                                          | `roll-cutting.routes.ts` (gated) only                                               | workspace + stock permissions                          | index                                     | —                                 | `pricing-engine.test.ts`                                             | **PARTIAL_IMPLEMENTATION** → stays requested                              |
| `length_pricing`                                                          | tailoring                                                                                                                  | —                                          | `roll-cutting.routes.ts` (gated) only                                               | workspace + stock permissions                          | index                                     | —                                 | `pricing-engine.test.ts`                                             | **PARTIAL_IMPLEMENTATION** → stays requested                              |
| `recipe_bom`, `production_batch` (trade-level)                            | bakery, restaurant, cafe, printing                                                                                         | manufacturing hub (generic)                | `manufacturing.routes.ts` (gated)                                                   | workspace + manufacturing permissions                  | index                                     | BOM / batches                     | engine pg test (manufacturing scope)                                 | **PARTIAL_IMPLEMENTATION** → stays requested (no trade-specific workflow) |
| `tiered_pricing`                                                          | hardware, buildingMaterials                                                                                                | —                                          | —                                                                                   | —                                                      | —                                         | —                                 | `wave1-tier-pricing.test.ts` (engine claim only)                     | **REQUESTED_ONLY** → stays requested                                      |
| `volume_pricing`                                                          | paint, fuel                                                                                                                | —                                          | —                                                                                   | —                                                      | —                                         | —                                 | —                                                                    | **REQUESTED_ONLY** → stays requested                                      |
| `asset_rental`                                                            | realEstate                                                                                                                 | —                                          | —                                                                                   | —                                                      | —                                         | —                                 | —                                                                    | **REQUESTED_ONLY** → stays requested                                      |

## What changed in code

1. `packages/validation/src/schemas/industry-profiles.ts`
   - `enabledCapabilitiesForTypes()` — the server answer (enabled only).
   - `profileAllowsCapability(..., { surface })`: `'server'` authorizes enabled capabilities only;
     `'presentation'` (default) keeps today's enabled ∪ usable-requested set, so every screen and
     the local engine keep their current workflows (no UI/offline regression).
   - Registry: the `VERIFIED_IMPLEMENTED` rows above moved from `requested` to `capabilities`.
2. `backend/src/middleware/profile-capability.middleware.ts` — passes `surface: 'server'` and adds
   `state: 'REQUESTED' | 'DISABLED'` to the 403 body. This is the only server call site.
3. `backend/src/routes/quality.routes.ts` — `/api/warranty-claims` (GET/POST) now requires
   `warranty_claims`; before this change any trade could post a warranty claim with `invoice.create`.
4. Tests updated to the new contract (never weakened):
   - `industry-isolation-67.test.ts`: server surface allows enabled only, and every requested-only
     capability is asserted **false** for all 67 trades; a second `it.each` pins the presentation
     surface (no UI regression).
   - `industry-isolation-http.test.ts`: the 67-trade HTTP loop now denies requested-only and asserts
     the `state` field.
   - `capability-composition.test.ts` / `industry-profiles.test.ts`: the jewellery fixture now states
     the truth (gold chain claimed and confessed as partial).

## Known limitations (declared, not faked)

- `batch_expiry`: backend batch endpoints still have no capability gate and no backend pg test.
- `table_service`: no backend route and no server authorization; restaurant/cafe tables run on the
  local engine only — Wave 4 item.
- `project_costing` / `timesheet_billing`: routes exist ungated and no screen consumes them.
- `area_pricing` / `length_pricing`: only the roll-cutting route consumes them.
- `installments` / `deposits_liability`: shared core, ungated by design; never add a trade gate.
- `gold_*`: no local-engine route (offline gold pricing still online-only).

## Server access before → after (all 67 trades)

`before` = every usable entry of `requestedCapabilities` (what the old gate authorized).
`after` = enabled capabilities only, as the server computes them now.
**Totals: before 188 → after 155, with 33 requested-only attachments denied** — each returns
`403 { code: 'CAPABILITY_NOT_ENABLED', capability, state: 'REQUESTED' }`.

| Trade                | before | after | denied (still requested)                                     |
| -------------------- | ------ | ----- | ------------------------------------------------------------ |
| `retail`             | 0      | 0     | —                                                            |
| `wholesale`          | 0      | 0     | —                                                            |
| `grocery`            | 2      | 1     | `batch_expiry`                                               |
| `bakery`             | 3      | 0     | `recipe_bom`, `production_batch`, `batch_expiry`             |
| `butcher`            | 3      | 3     | —                                                            |
| `restaurant`         | 3      | 0     | `table_service`, `recipe_bom`, `production_batch`            |
| `cafe`               | 3      | 0     | `table_service`, `recipe_bom`, `production_batch`            |
| `fruitVegetable`     | 3      | 2     | `batch_expiry`                                               |
| `dairy`              | 2      | 2     | —                                                            |
| `nuts`               | 2      | 2     | —                                                            |
| `spices`             | 3      | 2     | `batch_expiry`                                               |
| `jewellery`          | 6      | 6     | —                                                            |
| `watches`            | 4      | 4     | —                                                            |
| `currencyExchange`   | 1      | 1     | —                                                            |
| `clothing`           | 1      | 1     | —                                                            |
| `fabric`             | 4      | 4     | —                                                            |
| `fabricRoll`         | 4      | 4     | —                                                            |
| `shoes`              | 1      | 1     | —                                                            |
| `carpet`             | 5      | 4     | `area_pricing`                                               |
| `tailoring`          | 2      | 1     | `length_pricing`                                             |
| `mobilePhones`       | 4      | 4     | —                                                            |
| `computers`          | 3      | 3     | —                                                            |
| `computerComponents` | 3      | 3     | —                                                            |
| `electronics`        | 3      | 3     | —                                                            |
| `itServices`         | 2      | 2     | —                                                            |
| `hardware`           | 3      | 2     | `tiered_pricing`                                             |
| `buildingMaterials`  | 4      | 2     | `tiered_pricing`, `area_pricing`                             |
| `paint`              | 4      | 3     | `volume_pricing`                                             |
| `timber`             | 4      | 4     | —                                                            |
| `glass`              | 3      | 2     | `area_pricing`                                               |
| `construction`       | 5      | 2     | `project_costing`, `timesheet_billing`, `deposits_liability` |
| `manufacturing`      | 5      | 5     | —                                                            |
| `autoParts`          | 2      | 2     | —                                                            |
| `carDealer`          | 3      | 3     | —                                                            |
| `mechanic`           | 2      | 2     | —                                                            |
| `fuel`               | 4      | 3     | `volume_pricing`                                             |
| `furniture`          | 2      | 2     | —                                                            |
| `kitchenware`        | 0      | 0     | —                                                            |
| `homeAppliances`     | 3      | 3     | —                                                            |
| `stationery`         | 1      | 1     | —                                                            |
| `toys`               | 2      | 2     | —                                                            |
| `giftShop`           | 1      | 1     | —                                                            |
| `pharmacy`           | 5      | 5     | —                                                            |
| `cosmetics`          | 3      | 3     | —                                                            |
| `clinic`             | 3      | 3     | —                                                            |
| `barber`             | 1      | 1     | —                                                            |
| `beautySalon`        | 1      | 1     | —                                                            |
| `optician`           | 5      | 5     | —                                                            |
| `agriculture`        | 4      | 4     | —                                                            |
| `livestock`          | 4      | 4     | —                                                            |
| `seedsFertilizer`    | 3      | 3     | —                                                            |
| `flowers`            | 2      | 1     | `batch_expiry`                                               |
| `transport`          | 3      | 3     | —                                                            |
| `freightTransport`   | 4      | 4     | —                                                            |
| `passengerTransport` | 2      | 2     | —                                                            |
| `courier`            | 2      | 2     | —                                                            |
| `travelAgency`       | 5      | 3     | `deposits_liability`, `installments`                         |
| `realEstate`         | 4      | 3     | `asset_rental`                                               |
| `printing`           | 4      | 3     | `production_batch`                                           |
| `photography`        | 3      | 2     | `deposits_liability`                                         |
| `education`          | 2      | 1     | `installments`                                               |
| `laundry`            | 3      | 3     | —                                                            |
| `repairs`            | 2      | 2     | —                                                            |
| `wedding`            | 3      | 2     | `deposits_liability`                                         |
| `security`           | 2      | 2     | —                                                            |
| `consulting`         | 3      | 1     | `project_costing`, `timesheet_billing`                       |
| `other`              | 0      | 0     | —                                                            |

---

# Wave 1 closure — route-family gates and record-scoped vertical operations (2026-11-30)

## Families gated in this pass

| Family              | Routes                                                                                                                                                      | Gate                                                                                  | Before                         | Test                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------- |
| Batches             | `GET/POST /api/operations/batches`, `PATCH /batches/:id`, `POST /batches/:id/recall`, `DELETE /batches/:id/recall`, `/batches/plan-issue`, `/batches/issue` | `batch_expiry`                                                                        | stock permission only          | `wave1-route-gates.test.ts`       |
| Expiry / trail      | `GET /api/operations/expiry`, `GET /api/operations/lot-trail/:type/:id`                                                                                     | `batch_expiry`                                                                        | stock permission only          | same                              |
| Serials             | `GET/POST /api/operations/serials`, `/serials/issue`, `/serials/:id/hold`, `/serials/holds`, `/serials/holds/release-expired`, `/serials/:id/return`        | `serialized_items`                                                                    | stock/invoice permission only  | same                              |
| Timesheets          | `GET /api/operations/timesheets/:projectId`, `POST /timesheets`                                                                                             | `project_costing`                                                                     | report permission only         | same                              |
| Timesheet billing   | `PUT /timesheets/config`, `GET /timesheets/:projectId/billing-preview`, `GET /timesheets/:projectId/profitability`                                          | `timesheet_billing`                                                                   | report/finance permission only | same                              |
| Warranty claims     | `GET/POST /api/warranty-claims`                                                                                                                             | `warranty_claims`                                                                     | invoice permission only        | `industry-isolation-http.test.ts` |
| Vertical operations | `PATCH /api/vertical-ops/:id`                                                                                                                               | the RECORD's own `capability_key` (workspace-scoped lookup first, 404 across tenants) | any-of all 13 capabilities     | `wave1-route-gates.test.ts`       |
| Budgets             | `/api/operations/budgets*`                                                                                                                                  | **no industry gate — shared core**                                                    | unchanged                      | same                              |

Denial contract asserted in every case: `403 { code: 'CAPABILITY_NOT_ENABLED', capability, state }` where
`state` is `REQUESTED` (the trade names the need, the chain is not proven) or `DISABLED` (never asked for).

## Registry changes that follow the gates

- `batch_expiry` enabled for `grocery`, `fruitVegetable`, `spices`, `flowers` (batch family now gated;
  local-engine batch routes and tests exist; warehouse batches tab is the UI).
- `project_costing` + `timesheet_billing` enabled for `construction`, `consulting` (the `/timesheets*`
  family is gated and the timesheets screen + api hooks exist).
- `bakery` keeps `batch_expiry` **requested** on purpose: its own production chain is still unproven, and
  the negative test asserts `state: 'REQUESTED'` for it.

## Not changed, deliberately

- `project.routes.ts` billing preview (project hub): its consumer is the project screen; gating it needs a
  capability decision for `projects`, recorded below rather than guessed.
- `order-deposit.routes.ts` and `installments.routes.ts`: shared core, no industry gate by design.
- Vertical operations domain permission split (`clinical.read/write`, `health_data.access`,
  `pharmacy.dispense`, …) is **PENDING**: it needs new keys in the RBAC registry, the role-management UI and
  three locales in one change. Until then the record-scoped capability check is the enforced boundary, and
  `invoice.*` no longer substitutes for it (it never was a capability).

## Remaining Wave 1 gap (explicit)

`project.routes.ts` timesheet billing/preview, `order-deposit`, `installments` and `quality-events` still
carry permissions without an industry gate. They are classified in the table above; each is either shared
core (deposits, installments) or blocked on the project-capability decision.

---

# Wave 2 slice — journal FX currency scale (2026-11-30)

| Item         | Result                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| Defect       | `accounting_post_journal_entry` divided the foreign minor amount by a constant `100.0`                              |
| Location     | `docs/journal-lines-currency-memorandum-01-migration.sql:123`                                                       |
| Effect       | 0-decimal lines (AFN/IRT/IRR/PKR/JPY) rejected by `JOURNAL_LINE_FX_MISMATCH`; 3-decimal (IQD/metals) mis-validated  |
| Fix          | `docs/journal-line-currency-scale-01-migration.sql` — `public.currency_minor_scale(text)` + same-signature recreate |
| Verification | `docs/VERIFY-journal-line-currency-scale-01.sql` (read only, `PENDING HUMAN CONFIRMATION`)                          |
| Test         | `backend/src/__tests__/journal-line-currency-scale-01.pg.test.ts` (migration run twice)                             |
| Real-PG gate | `BLOCKED_EXTERNAL` on this machine (embedded-postgres does not start)                                               |
