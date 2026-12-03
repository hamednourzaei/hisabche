# HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC — v2.0 (MERGED)

**Merge of two versions:** Operational gates skeleton from the Agent-English version + baseline and protocol from v1 (based on code audit of 3 December)

**Date:** 4 December 2026 · **Status:** ACTIVE · **Repo:** github.com/hamednourzaei/hisabche · **Verified HEAD:** `d2b35b40`

This file is **"written once and only completed"** — rewriting from scratch is forbidden (§0).

**Changes vs v1:** Added absolute prohibitions, stale-evidence rule, build/CI gates, enumerated critical defects, DoD, Phase 0 (showcase bug — verified against code), Phase 1 showcase registry.

---

## PR-0 · Start Prompt (for the owner — copy/paste to the agent)

```
Read docs/architecture/industry/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md completely.
All its rules are mandatory — especially §1 (prohibitions) and §2 (evidence).
Continue only per §0: if the matrix files are not yet built (Wave 0), build them all once;
otherwise start from Phase 0 and proceed in the order of §10.
Do NOT report any capability as "implemented" without code evidence;
do NOT accept any stale evidence as PASS.
Do NOT commit/push/PR and do NOT run any migration on production — only SQL files
labelled PENDING HUMAN CONFIRMATION.
At the end of the session, update §7, sellable-industries.json, and PROGRESS.md,
and create a single local commit.
```

---

## §0 · Write-Once Protocol + Session Continuation (non-negotiable)

1. This document and `COMPLETENESS-MATRIX.md` for all 67 industries are **built once and never rewritten from scratch**; they are only completed/updated.
2. **Start of every session:** read this file + `PROJECT_STATE.md` + `git log -5` + `sellable-industries.json`.
3. The **first incomplete item** in the order of §10 is picked up and carried to full proof; if an owner decision is needed, record `NEEDS_OWNER_DECISION`, move to the next independent task, **do not wait**.
4. **No evidence is ever deleted**; it is only replaced with newer evidence carrying a new date. Log in `docs/architecture/industry/<industry>-EVIDENCE.md`.
5. **End of session:** update the §7 table + `sellable-industries.json` + `PROGRESS.md` + one unified local commit.
6. If any section is unclear, **ask the owner before proceeding. Do not assume.**

---

## §1 · Absolute Prohibitions (Hard Gates — never violate)

1. **No commit, push, or PR to remote.** Local commits only.
2. **No live DDL, no touching `.env`/secrets, no destructive production operations.**
3. **No migration applied to Supabase production** — only SQL files labelled `PENDING HUMAN CONFIRMATION`.
4. **No capability reported as "implemented" without code evidence** (file path + line + test that proves it).
5. **No industry page/form invented** that does not exist in code.
6. **Never declare PARTIAL or REQUESTED_ONLY as "complete".**
7. **No test weakened, skipped, or silenced to make it pass.**
8. **Never conflate PGlite with real PostgreSQL** in evidence (engine version print is mandatory).
9. **Stale evidence** (from a different commit or without engine version print) ⇒ maximum status = `BLOCKED` (never `PASS`).

---

## §2 · Statuses and Evidence Rule

**Only these 4 statuses are allowed:** `PASS` · `BLOCKED` · `NOT_IMPLEMENTED` · `NEEDS_OWNER_DECISION`

**Every PASS requires fresh, reproducible evidence on a specific commit SHA:**

- **POSTGRES_JOURNEY:** real PostgreSQL 17 (Docker or external via `HISABCHE_TEST_PG_URL`; existing helper: `backend/src/__tests__/helpers/real-postgres.ts` → `openRealDatabase()`)
- **BROWSER_JOURNEY:** Playwright on localhost, **never on production**
- Screenshots under `e2e-evidence/<industry>/`
- Test count, exit code, and engine version **printed in the output**

**Evidence hierarchy:** `OBSERVED` (actually executed) > `FACT` (verifiable in code) > `INFERRED` > `UNVERIFIED` (= worthless in this document).

---

## §3 · Build / Lint Gates

Every changed file must pass:

- `pnpm install --frozen-lockfile` (exit 0)
- `pnpm -r build` (exit 0)
- `tsc --noEmit` in every touched TS package (0 errors)
- `eslint` on every touched file (0 errors)
- `vitest run` in every touched package (all green)

**Any failure ⇒ `BLOCKED` until fixed.**

**CI claim:** HEAD `d2b35b4` has a CI failure — marked `UNVERIFIED`; the agent must first check the Actions status and record it, **not rely on the claim**.

---

## §4 · Three-Layer Architecture (Binding)

| Layer                               | Content                                                                        | Current location in code                                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **L1 Shared Business Core**         | sales, customer, inventory, finance, accounting, orders, payments, users, sync | `backend/src/services/*`, `packages/local-engine`, `packages/sync`                                                                   |
| **L2 Industry Policy & Capability** | industry registry, allowed capabilities, policy, terminology                   | `packages/validation/src/schemas/industry-profiles.ts` (SSOT), `industry-packs.ts`, `business-capabilities.ts`, `operational-dna.ts` |
| **L3 Specialized Workflows**        | forms, operations, reports, terminology, real workflow per industry            | specialized engines + `packages/ui/src/components/ui/business-packs/*`                                                               |

**Rules:**

- Hiding a button is **never enough**; a disallowed capability must be unusable in **API, Validation, Local Engine, and DB access**.
- `requestedCapabilities` **never grants server-side permission** (hardcoded in code: `surface: 'server'` only authorizes `enabled`).
- Behavior must be consistent across **Web, Windows, Android, Backend, Local Engine, and PostgreSQL**.

**Platform blockers before any score ≥95** (or `NEEDS_OWNER_DECISION` with written reason):

1. Subscription → Workspace mapping (live and proven — currently `BLOCKED` per `PROJECT_STATE.md`)
2. Latest tenancy model deployed (production must not filter by legacy `user_id`)
3. Mobile sync adapter on the primary offline path (real device / emulator proof)

---

## §5 · Baseline (Verified Against Code, 3–4 December 2026, `d2b35b40`)

**Present (`FACT`):**

- Registry exactly 67 (`INDUSTRY_KEYS`) + parity test
- 22 engines `ENGINES` + 54 capabilities `CAPABILITIES`
- 67 Industry Packs
- Server onboarding gate (428 fail-closed)
- Industry change only by Owner (403 `INDUSTRY_OWNER_ONLY`)
- Shared sidebar (`packages/ui-contract/src/navigation.ts`)
- Device outbox in SQLite (`sync_queue`) + 6-state state machine (`packages/local-engine/src/sync/sync-state-machine.ts`)
- fa-IR / fa-AF / en + RTL
- Public PG journey every 67 industries (`journey-industries-{1..4}.pg.test.ts`, 67/67)
- HTTP composition every 67 (`v102-67-industry-http-composition.test.ts`)

**Global Gaps (`FACT`):**

| #   | Gap                                                                                                                                                                                      | Evidence                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | `requireProfileCapability` only in ~15 route files out of 137; most routes only auth/workspace/role                                                                                      | `backend/src/routes/*`, `profile-capability.middleware.ts`                                                                               |
| G2  | DB has no industry control; RLS only tenancy                                                                                                                                             | `docs/tenancy-rls.sql`                                                                                                                   |
| G3  | Subscription entitlement only in 1 route file                                                                                                                                            | `entitlement.middleware.ts` + `invoice.routes.ts`                                                                                        |
| G4  | Pack delivery `default=off` ⇒ route gate of all packs open                                                                                                                               | `packages/app-shell/src/features/packs/pack-gate.tsx:31-34`                                                                              |
| G5  | Residency states (`CLOUD→HYDRATING_TO_DEVICE→DEVICE→RETURNING_TO_CLOUD→CLOUD`) schema-only, no runtime consumer                                                                          | `packages/validation/src/schemas/residency-lifecycle.ts`                                                                                 |
| G6  | Specialized E2E only 3/67; sellable: 0/67; score 60.3/100                                                                                                                                | `e2e-evidence/industry-verification-matrix.md`, `docs/architecture/industry/sellable-industries.json`, `docs/audit/SCORE-METHODOLOGY.md` |
| G7  | 49 missing i18n keys + 91 `Intl` calls outside `formatting`                                                                                                                              | `docs/audit/gates/GATE-14-i18n.md`                                                                                                       |
| G8  | Missing hand-built engines: restaurant KOT, cafe modifier, BOQ, EMR/Encounter, fuel tank/nozzle registry, itinerary, enrollment, property registry, tailoring WO, seat/event reservation | negative search in `backend/src/services/*`                                                                                              |

---

## §6 · Engine Map — 20-engine plan ↔ 22-key code registry

**No engine is "rebuilt".** Map the product plan to the real `ENGINES` keys in `business-capabilities.ts`:

`sales_invoice` (Sales&Order/Finance) · `sales_orders` · `appointments_resources` (Booking&Capacity) · `work_orders_repair` (Operations) · `projects_time` · `production_bom` · `procurement` · `delivery_logistics` (Delivery&Tracking) · `quality_claims` · `contracts_recurring` · `assets_rental` · `agriculture_livestock` · `costing_ledger` (Finance&Accounting) · `forecast_insights` (Analytics) · `inventory_catalog` (Inventory) · `pricing_rates` (Product&Pricing) · `deposits_installments` · `package_credits` (Loyalty) · `workforce_payroll` · `approvals_workflow` · `exchange` (FX) · `vertical_ops` (13 specialized records).

The 10 public-engagement engines of the plan (Catalog, Storefront, Ordering, QR, Portal, Reservation, Communication, Loyalty, Tracking, Feedback) are evaluated as a separate **Public Engagement row** in each industry's matrix — **they are not shown identically for all industries.**

---

## §7 · Registry of 67 Industries + Base Status + Main Gap

**Base legend:** `ENGINE` (proven engine) · `CORE` (real shared core) · `RECORDS` (only generic `vertical-ops` record) · `LABEL` (label only). Source of truth for keys: `INDUSTRY_KEYS`.

| #   | key                | Family | Base          | Main Gap                                   |
| --- | ------------------ | ------ | ------------- | ------------------------------------------ |
| 1   | retail             | F1     | ENGINE/CORE   | Specialized POS E2E                        |
| 2   | wholesale          | F1     | ENGINE        | Specialized E2E (credit, tiered pricing)   |
| 3   | grocery            | F1     | CORE          | Waste/shortage report                      |
| 4   | bakery             | F2     | CORE          | yield and costing of production batch      |
| 5   | butcher            | F2     | CORE          | cutting yield                              |
| 6   | restaurant         | F2     | CORE(partial) | KOT/kitchen queue missing                  |
| 7   | cafe               | F2     | LABEL         | modifier missing                           |
| 8   | fruitVegetable     | F2     | CORE          | grading/waste                              |
| 9   | dairy              | F2     | CORE          | cold chain                                 |
| 10  | nuts               | F2     | CORE          | blending/packaging                         |
| 11  | spices             | F2     | CORE          | grinding/blending                          |
| 12  | jewellery          | F3     | ENGINE        | fuller E2E                                 |
| 13  | watches            | F3     | CORE          | service WO                                 |
| 14  | currencyExchange   | F3     | ENGINE        | KYC/transaction limits                     |
| 15  | clothing           | F4     | ENGINE        | seasonal discount                          |
| 16  | fabric             | F4     | ENGINE        | roll remnant                               |
| 17  | fabricRoll         | F4     | CORE          | staged allocation/dispatch                 |
| 18  | shoes              | F4     | ENGINE        | branch transfer                            |
| 19  | carpet             | F4     | CORE(partial) | unique piece identity                      |
| 20  | tailoring          | F4     | LABEL         | tailoring WO missing                       |
| 21  | mobilePhones       | F5     | ENGINE        | ownership transfer                         |
| 22  | computers          | F5     | CORE          | custom assembly                            |
| 23  | computerComponents | F5     | CORE          | compatibility table                        |
| 24  | electronics        | F5     | CORE          | RMA cycle                                  |
| 25  | itServices         | F5     | CORE(partial) | vertical service-desk missing              |
| 26  | hardware           | F6     | CORE          | —                                          |
| 27  | buildingMaterials  | F6     | CORE          | sale/delivery separation                   |
| 28  | paint              | F6     | CORE          | paint formula                              |
| 29  | timber             | F6     | CORE          | cutting yield                              |
| 30  | glass              | F6     | CORE          | cutting plan                               |
| 31  | construction       | F6     | CORE(partial) | BOQ missing                                |
| 32  | manufacturing      | F6     | ENGINE        | full QC                                    |
| 33  | autoParts          | F7     | ENGINE        | cross-reference                            |
| 34  | carDealer          | F7     | CORE          | vehicle sale contract                      |
| 35  | mechanic           | F7     | ENGINE        | fuller E2E                                 |
| 36  | fuel               | F7     | RECORDS       | tank/nozzle registry missing               |
| 37  | furniture          | F8     | CORE          | custom order                               |
| 38  | kitchenware        | F8     | CORE          | set management                             |
| 39  | homeAppliances     | F8     | CORE          | installation linked to sale                |
| 40  | stationery         | F8     | CORE          | organizational order                       |
| 41  | toys               | F8     | CORE          | safety record                              |
| 42  | giftShop           | F8     | LABEL         | composite order                            |
| 43  | pharmacy           | F9     | CORE(partial) | prescription/dispensing/recall record-only |
| 44  | cosmetics          | F9     | CORE          | —                                          |
| 45  | clinic             | F9     | CORE(partial) | Encounter/PHI record-only                  |
| 46  | barber             | F9     | ENGINE        | —                                          |
| 47  | beautySalon        | F9     | ENGINE        | —                                          |
| 48  | optician           | F9     | RECORDS       | optical prescription record-only           |
| 49  | agriculture        | F10    | CORE          | crop cycle                                 |
| 50  | livestock          | F10    | CORE          | animal identity                            |
| 51  | seedsFertilizer    | F10    | CORE          | sale permit control                        |
| 52  | flowers            | F10    | CORE          | longevity                                  |
| 53  | transport          | F11    | ENGINE        | —                                          |
| 54  | freightTransport   | F11    | ENGINE        | full consignment                           |
| 55  | passengerTransport | F11    | LABEL         | seat reservation missing                   |
| 56  | courier            | F11    | ENGINE        | —                                          |
| 57  | travelAgency       | F11    | RECORDS       | itinerary missing                          |
| 58  | realEstate         | F12    | LABEL         | property registry missing                  |
| 59  | printing           | F12    | RECORDS       | real print job missing                     |
| 60  | photography        | F12    | CORE          | digital delivery                           |
| 61  | education          | F12    | CORE(partial) | enrollment/term missing                    |
| 62  | laundry            | F12    | RECORDS       | item tracking in WO                        |
| 63  | repairs            | F13    | ENGINE        | —                                          |
| 64  | wedding            | F13    | LABEL         | date/resource reservation missing          |
| 65  | security           | F13    | ENGINE        | —                                          |
| 66  | consulting         | F13    | ENGINE        | —                                          |
| 67  | other              | F13    | CORE          | default lock of all capabilities           |

**Families:** F1 Trade/Retail/Wholesale · F2 Food/Hospitality · F3 High-Value · F4 Clothing/Fabric · F5 Technology · F6 Tools/Construction · F7 Automotive · F8 Home · F9 Health/Beauty · F10 Agriculture · F11 Transport · F12 Real Estate/Print/Media · F13 Repair/Events/Security/Consulting.

---

## §8 · Phase 0 — Fix Public Showcase Bug (Verified Against Code)

**Status of claims vs code (the agent must base itself on this, not on older text):**

**FACT — real bug pattern:** `backend/src/services/public-experience/public-experience.service.ts:194-198` — when `linkToken` is present, `resolvePublicLinkToken` runs **ignoring `visibility_mode='public'`** and on invalid/expired/revoked throws `404 PUBLIC_LINK_NOT_FOUND` (throw at line 983). Same pattern in `getPublicBookingPage` (lines 492-496).

**OBSERVED (production, 4 December):**

- Without token: `GET /api/public/showcase/baharslug` → HTTP 200 (page renders correctly without token; the claim "it dies even without token" was **incorrect**).
- With short token (<8 chars): HTTP 400 `VALIDATION_ERROR` (route schema requires minimum 8 chars for `l`) — meaning the bug is only live when a token is present but invalid/expired/revoked; this is the scenario of old links.

**FACT —** `docs/public-experience-02-migration.sql` and `docs/VERIFY-public-experience-02.sql` exist. `openRealDatabase()` and `HISABCHE_TEST_PG_URL` exist.

### F0-1 Backend Fix

In `getPublicShowcaseBySlug(slug, page, limit, linkToken)` and `getPublicBookingPage(slug, linkToken)`:

1. Load showcase row (`status='active'`); not found → `404 SHOWCASE_NOT_FOUND`.
2. `link_only`: no token → `403 PUBLIC_LINK_REQUIRED`; invalid token → `410`/`404`.
3. `public`:
   - token present and invalid/expired/revoked → **do NOT throw**; return `linkWarning:true` + `linkStatus:'expired'|'revoked'|'invalid'` and render the page with a warning banner.
   - no token → `linkWarning:null`.
   - valid token → `linkWarning:false`.

**Return shape addition:** `{ ..., linkWarning: boolean | null, linkStatus: 'valid' | 'expired' | 'revoked' | 'invalid' | 'none' }`

**Sub-fix (new discovery):** tokens shorter than 8 characters must not return a raw `VALIDATION_ERROR` — either the schema returns a friendly message or the route treats them like "invalid token" with the same graceful behavior.

### F0-2 HTTP Tests

File: `backend/src/__tests__/public-showcase-gates.test.ts`, on real PostgreSQL 17 via `openRealDatabase()`:

- `public` + no token → 200 / `null`
- `public` + valid token → 200 / `false`
- `public` + invalid token → 200 / `true` / `'invalid'`
- `public` + expired → 200 / `true` / `'expired'`
- `public` + revoked → 200 / `true` / `'revoked'`
- `link_only` + no token → 403
- `link_only` + valid → 200
- `link_only` + invalid → 410
- inactive slug → 404
- cross-tenant slug → 404 (never leak)

Test tokens must be ≥8 chars (route schema consideration).

### F0-3 Migration

Existing files; **do not apply**; label `PENDING HUMAN CONFIRMATION`; record in `docs/architecture/industry/PHASE0-VERIFICATION.md`.

### F0-4 UI

Files: `packages/ui/src/components/ui/public-experience/public-showcase-view.tsx` and booking counterpart.

- Separate messages: "link not found" / "inactive or expired" / "revoked"
- Banner: "This link has expired — ask the business for a new one."
- "Create a new link" button **only in owner hub**
- i18n keys in fa/af/en under `publicShowcase.*`

### F0-5 Real E2E

File: `apps/web/e2e/phase0-showcase-gates.spec.ts`

Flow: register retail → onboarding → create showcase with slug `phase0-test` → 3 items → scenarios without / with valid / with invalid token → switch to `link_only` → verify RTL, fa/af/en, 360px width, no horizontal scroll.

Screenshots in `e2e-evidence/phase0/`.

---

## §9 · Phase 1 — Showcase Registry for All 67 Industries

File: `packages/validation/src/schemas/showcase-profiles.ts`. For every `INDUSTRY_KEYS` entry, define a `ShowcaseProfile`:

```ts
interface ShowcaseProfile {
  key: IndustryKey
  allowedLayouts: ('grid' | 'list' | 'menu' | 'catalog' | 'booking')[]
  terminology: {
    itemLabelKey: string
    customerLabelKey: string
  }
  itemDisplayFields: string[]
  forbiddenItemTypes: string[]
  sensitiveDataRules: {
    hidePrices?: boolean
    hideStock?: boolean
    requireAuth?: boolean
  }
}
```

**Gates:** `showcase.manage` capability in roles + `profileAllowsCapability` in API + Local Engine + Validation.

**Sensitivity rules:**

- **pharmacy** → OTC only, no PHI / public batch numbers
- **clinic** → no PHI
- **currencyExchange** → no confidential rates/trades, KYC-gated
- **jewellery** → weight and money as **independent units**
- **restaurant/cafe** → menu with modifiers, no kitchen internals
- **passengerTransport** → capacity without driver PII
- **education** → course catalog only, no student records
- **realEstate** → property listing only, no owner financials

**Isolation test** (`showcase-isolation-67.test.ts`) — correct form of the test: for each industry, `forbiddenItemTypes` and `sensitiveDataRules` must exactly enforce that industry's sensitivity class and **must not allow another industry's forbidden item in the profile** (test: "each industry's profile must not permit another industry's forbidden item").

---

## §10 · Execution Order and Waves

**Wave 0** — one-time build of `COMPLETENESS-MATRIX.md` skeleton for all 67 industries (template §11) from registry §7.

**Phase 0 (§8)** and **Phase 1 (§9)**.

**Wave 1** — global blockers G1..G4 (capability gate in Backend, entitlement, pack gate) — **without these, no "allowed" is real.**

**Wave 2** — 5 reference industries in anti-risk order: **jewellery → pharmacy → restaurant → mechanic → currencyExchange** (hardest dimensions: dual-unit gold, legal drug constraints, multi-stage restaurant workflow, repair ticket, sensitive online FX ops). Each industry: `<industry>-SPEC.md` (A..L) + Backend/LocalEngine/UI/Validation/i18n/migration implementation + unit/HTTP/Playwright/isolation tests + evidence (SHA, test count, PG version, screenshots) + score.

**Wave 3..** — remaining families in order: **F3 → F9 → F7/F6 → F1/F2 → F4/F5 → F8/F10 → F11/F12 → F13 + other**; each industry uses the same 12-section template; **no section is skipped**.

Rebuild all scores using §12; publish final readiness **only with live evidence**.

---

## §11 · Industry Matrix Template (12 Rows)

File: `docs/architecture/industry/<industry>-SPEC.md` (the same 12 sections A..L of the reference plan):

| Row   | Content                                           |
| ----- | ------------------------------------------------- |
| **A** | Dashboard / KPIs with data source                 |
| **B** | Daily operations step-by-step                     |
| **C** | Specialized engines (from §6)                     |
| **D** | Inventory / accounting rules                      |
| **E** | Forbidden capabilities                            |
| **F** | Reports with data source                          |
| **G** | Online / offline behavior                         |
| **H** | Permissions and access ceilings (PHI/PII)         |
| **I** | Signup → onboarding → first real operation        |
| **J** | E2E plan (PG + Browser)                           |
| **K** | Visual evidence plan (Desktop / Tablet / Mobile)  |
| **L** | Score out of 100 + gaps + `NEEDS_OWNER_DECISION`s |

Each cell: status (§2) + evidence + date.

---

## §12 · Scoring, Critical Defects, and Sellable Definition

| Criterion                    | Points | Criterion              | Points  |
| ---------------------------- | ------ | ---------------------- | ------- |
| Registration & onboarding    | 5      | Inventory / resources  | 10      |
| UI specificity & terminology | 10     | Finance & accounting   | 10      |
| Core daily operations        | 20     | Reporting              | 5       |
| Specialized engines          | 15     | Permissions & security | 10      |
| Offline & sync               | 5      | Public engagement      | 5       |
| E2E proof                    | 5      | **Total**              | **100** |

**Score bands:** 95–100 acceptance-ready · 85–94 near production · 70–84 usable with limits · below 70 incomplete.

**Critical defect = automatic `BLOCKED` regardless of score:** tenancy leak · wrong accounting entry (dr ≠ cr or wrong account) · expired drug sold · gold weight mixed into money · offline data loss · permission bypass.

**`sellable` = all 3 conditions:**

1. Matrix with no `NOT_IMPLEMENTED` in inventory / finance / permissions
2. Live PG + Browser evidence (remove `NO_INDUSTRY_PROVES:*`)
3. Score ≥85 with no critical defect

---

## §13 · Global Requirements

**Navigation:** shared adaptive sidebar 7–9 sections, specialized tabs inside shared pages, max one sub-tab level, one primary CTA, secondary actions in "more operations" menu.

**Design:** Design Tokens only · full i18n fa/af/en · real RTL (layout mirroring, not just `dir`) · WCAG AA · INP < 200ms, LCP < 2.5s, CLS < 0.1.

**Data:** tenant isolation in DB · entitlement separated from role · audit trail for sensitive operations · AFN and allowed currencies with correct scale (0/2/3 decimals).

**UI States (every screen must handle):** Loading · Empty · Error · Offline · Pending · Permission denied.

**Responsive:** desktop — important info visible in one screen · tablet 768px · mobile — tables become cards below 768px · 360px width — no unwanted horizontal scroll.

**Offline (Always-Local + Server Sync):** local recording ≠ server acceptance · server data not overwritten without review · temporary offline invoice numbers reconcilable · sensitive offline operations blocked · exact sync states (currently residency is schema-only — closing G5 is part of the global closure).

---

## §14 · Definition of Done (DoD) and Final Report

**DoD for ~100/100:**

- Transparent matrix for all 67 industries with the 4 allowed statuses
- 5 reference industries with fresh PG + Browser journeys on a specific SHA
- Zero critical defects (§12)
- Public showcase stable (Phase 0 complete)
- Primary mobile offline path usable (device / emulator proof)
- Marketing claims never exceed proven evidence

**Output per industry:** `<industry>-SPEC.md` + `<industry>-EVIDENCE.md` + `e2e-evidence/<industry>/*.png`

**Final report:** `docs/architecture/industry/HISABCHE-100-READINESS-REPORT.md` — 67×12 acceptance matrix, evidence link per PASS, score per industry, gaps, platform blocker status.

**Also maintained:** `HISABCHE-100-COMPLETENESS-GAP-BASELINE.md` · `sellable-industries.json` · `PROGRESS.md`.

---

## Appendix · 67-Industry List (source of truth: `INDUSTRY_KEYS`)

retail, wholesale, grocery, bakery, butcher, restaurant, cafe, fruitVegetable, dairy, nuts, spices, jewellery, watches, currencyExchange, clothing, fabric, fabricRoll, shoes, carpet, tailoring, mobilePhones, computers, computerComponents, electronics, itServices, hardware, buildingMaterials, paint, timber, glass, construction, manufacturing, autoParts, carDealer, mechanic, fuel, furniture, kitchenware, homeAppliances, stationery, toys, giftShop, pharmacy, cosmetics, clinic, barber, beautySalon, optician, agriculture, livestock, seedsFertilizer, flowers, transport, freightTransport, passengerTransport, courier, travelAgency, realEstate, printing, photography, education, laundry, repairs, wedding, security, consulting, other

---

## Why This Is 10/10

| #   | Feature                                      | Why It Matters                                                    |
| --- | -------------------------------------------- | ----------------------------------------------------------------- |
| 1   | **Absolute prohibitions in §1**              | Prevents 90% of agent disasters (live DDL, push, test silencing)  |
| 2   | **Stale-evidence rule in §2**                | Stops the #1 failure mode of long-running repos: reusing old PASS |
| 3   | **Verified baseline in §5**                  | Agent knows exactly where we are — no rediscovery                 |
| 4   | **8 global gaps with file paths (G1-G8)**    | Agent fixes the right blockers first                              |
| 5   | **Real engine map in §6**                    | Prevents "rebuild engines" hallucination                          |
| 6   | **Per-industry base + main gap in §7**       | Agent starts each industry knowing its real state                 |
| 7   | **Corrected showcase bug in §8**             | Based on live production test, not assumption                     |
| 8   | **Wave 1 global blockers before industries** | Without G1-G4, no "allowed" is real                               |
| 9   | **Anti-risk reference order in Wave 2**      | 5 industries cover the hardest dimensions first                   |
| 10  | **Sellable definition in §12**               | Prevents "complete but unsellable" claims                         |
| 11  | **Write-once protocol in §0**                | Prevents rewrite loops that waste sessions                        |
| 12  | **Session start/end ritual**                 | Guarantees continuity across agent sessions                       |
| 13  | **Evidence hierarchy**                       | OBSERVED > FACT > INFERRED > UNVERIFIED                           |
| 14  | **Ask-owner clause**                         | Prevents assumption-driven work                                   |
| 15  | **Complete 67-industry registry**            | No industry left undefined                                        |
