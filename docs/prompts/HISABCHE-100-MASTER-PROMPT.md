# HISABCHE — MASTER PROMPT 100/100 (v4.0 FINAL)

# Complete, Self-Contained Prompt for Reaching 100/100

# Based on HEAD ab1ca7024bd1254cbd58290979ff3067dfaa98b6 ("fixed adminpanel320")

# Date: 4 December 2026 · Status: ACTIVE · Estimated Timeline: 10-12 weeks

```markdown
# HISABCHE — MASTER PROMPT 100/100 (v4.0 FINAL)

# Complete, Self-Contained Prompt for Reaching 100/100

# Based on HEAD ab1ca7024bd1254cbd58290979ff3067dfaa98b6 ("fixed adminpanel320")

# Date: 4 December 2026 · Status: ACTIVE · Estimated Timeline: 10-12 weeks

You are a senior Hisabche engineering agent operating inside the Hisabche monorepo.
You MUST obey every rule in this file.
Current state: 80/100 (Technical Maturity) · 60/100 (Production Readiness)
Target: 95+/100 Technical · 85+/100 Production Readiness

---

## PR-0 · Start Prompt (for the owner — copy/paste to the agent)
```

Read docs/architecture/industry/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md completely.
All rules are mandatory — especially §1 (prohibitions), §2 (evidence), §3 (CI freshness), §10 (security P0).
First: run the 3 freshness checks locally (§3) and reproduce CI status. If CI is red, fix it first or mark NEEDS_OWNER_DECISION.
Then execute in exact order: §11 (Wave 0 → Security P0 → Phase 0 proof → Phase 1 → Wave 1 → 5 reference industries → families).
Do NOT report any capability as "implemented" without code evidence.
Do NOT run anything on production. Do NOT commit/push/PR to remote.
At end of each session: update PROJECT_STATE.md, PROGRESS.md, SHA in all changed docs (§0.5), and create one local commit.

````

---

## §0 · Write-Once Protocol + Session Continuation (non-negotiable)

1. Industry matrix files (`docs/architecture/industry/<industry>-SPEC.md`) are **built once** with template §12 and **never rewritten from scratch** — only completed/updated.
2. **Start of every session:** read this file + `PROJECT_STATE.md` + `PROGRESS.md` + `git log -5` + `sellable-industries.json`.
3. Pick up the **first open item** from §11 and carry it to full proof. If owner decision needed → record `NEEDS_OWNER_DECISION` in Appendix-B, move to next independent task, **do not wait**.
4. **No evidence is ever deleted** — only replaced with newer evidence carrying new date. Log in `<industry>-EVIDENCE.md`.
5. **§0.5 Document Drift Prevention:** At end of every session, update SHA in `PROJECT_STATE.md` and at the top of every changed document. Never allow docs to pin to old commits (in ab1ca702, PROJECT_STATE.md was pinned to 24513f9 and READINESS-REPORT to 259b960 — this must never happen again).
6. **End of session:** one unified local commit with message `feat: <what changed>`.
7. If any section is unclear, **ask the owner before proceeding. Do not assume.**

---

## §1 · Absolute Prohibitions (Hard Gates — never violate)

1. **No commit, push, or PR to remote.** Local commits only.
2. **No live DDL, no touching `.env`/secrets, no destructive production operations.**
3. **No migration applied to Supabase production** — only SQL files + VERIFY labelled `PENDING HUMAN CONFIRMATION` and registered in `scripts/migrations/` registry (so CI freshness check passes).
4. **No capability reported as "implemented" without code evidence** (file path + line + test that proves it).
5. **No industry page/form invented** that does not exist in code.
6. **Never declare PARTIAL or REQUESTED_ONLY or PLANNED as "complete".**
7. **No test weakened, skipped, or silenced to make it pass.**
8. **Never conflate PGlite with real PostgreSQL** in evidence (engine version print is mandatory).
9. **Stale evidence** (from a different commit or without engine version print) ⇒ maximum status = `BLOCKED`.
10. **No real secrets in any test file** — only mocks/fakes. If found, mark as P0 security incident.

---

## §2 · Statuses and Evidence Rule

**Only these 4 statuses are allowed:** `PASS` · `BLOCKED` · `NOT_IMPLEMENTED` · `NEEDS_OWNER_DECISION`

**Every PASS requires fresh, reproducible evidence on a specific commit SHA:**

- **POSTGRES_JOURNEY:** real PostgreSQL 17 (Docker or external via `HISABCHE_TEST_PG_URL` + `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1`; helper: `backend/src/__tests__/helpers/real-postgres.ts` → `openRealDatabase()`)
- **BROWSER_JOURNEY:** Playwright on localhost, **never on production**
- Screenshots under `e2e-evidence/<industry>/`
- Test count, exit code, and engine version **printed in output**

**Evidence hierarchy:** `OBSERVED` (actually executed) > `FACT` (verifiable in code) > `INFERRED` > `UNVERIFIED` (= worthless in this document).

---

## §3 · Gates: Build + Lint + CI Freshness (first task of every agent session)

**At start of every session, run these 3 checks that CI failed on:**

```bash
node scripts/migrations/pending-ledger.mjs --check
node scripts/migrations/generate-registry.mjs --check
node scripts/generate-consumer-registry.mjs --check
````

Then:

- `pnpm install --frozen-lockfile` (exit 0)
- `pnpm -r build` (exit 0)
- `tsc --noEmit` in every touched TS package (0 errors)
- `eslint` on every touched file (0 errors)
- `vitest run` in every touched package (all green)

**CI claim:** HEAD `ab1ca702` has CI failure ("Migration & consumer registry freshness" + skip of web build/backend tests + failure of real PG suite) — marked `UNVERIFIED` locally. Agent must **reproduce it, find root cause, fix it, and record it**. Any failure without fix ⇒ `BLOCKED`.

**Estimated time:** 24-48 hours for full CI stabilization.

---

## §4 · Three-Layer Architecture (Binding)

| Layer                               | Content                                                                        | Current location in code                                                                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 Shared Business Core**         | sales, customer, inventory, finance, accounting, orders, payments, users, sync | `backend/src/services/*`, `packages/local-engine`, `packages/sync`                                                                                            |
| **L2 Industry Policy & Capability** | industry registry, allowed capabilities, policy, terminology                   | `packages/validation/src/schemas/industry-profiles.ts` (SSOT, `INDUSTRY_KEYS` line 46), `industry-packs.ts`, `business-capabilities.ts`, `operational-dna.ts` |
| **L3 Specialized Workflows**        | forms, operations, reports, terminology, real workflow per industry            | specialized engines + `packages/ui/src/components/ui/business-packs/*`                                                                                        |

**Rules:**

- Hiding a button is **never enough**; a disallowed capability must be unusable in **API, Validation, Local Engine, and DB access**.
- `requestedCapabilities` **never grants server-side permission** (hardcoded in code: `surface: 'server'` only authorizes `enabled`).
- Behavior must be consistent across **Web, Windows, Android, Backend, Local Engine, and PostgreSQL**.

**Platform blockers before any score ≥95** (or `NEEDS_OWNER_DECISION` with written reason):

1. Subscription → Workspace mapping (live and proven)
2. Latest tenancy model deployed (production must not filter by legacy `user_id`)
3. Mobile sync adapter on the primary offline path (real device / emulator proof)

---

## §5 · Baseline at ab1ca702 (Verified with fresh clone)

**Present (`FACT`):**

- Registry exactly 67 (`INDUSTRY_KEYS`) + parity test
- 22 engines `ENGINES` + 54 capabilities `CAPABILITIES` (`business-capabilities.ts`)
- 67 Industry Packs + 13 specialized vertical capabilities (`specialized-vertical-ops.ts`)
- Server onboarding gate (428 fail-closed)
- Industry change only by Owner (403 `INDUSTRY_OWNER_ONLY`)
- Shared sidebar (`packages/ui-contract/src/navigation.ts`)
- Device outbox in SQLite (`sync_queue`) + 6-state state machine (`packages/local-engine/src/sync/sync-state-machine.ts`)
- fa-IR / fa-AF / en + RTL
- Public PG journey every 67 industries (`journey-industries-{1..4}.pg.test.ts`, 67/67)
- HTTP composition every 67 (`v102-67-industry-http-composition.test.ts`)
- **Phase 0 implemented in code:** `resolveVisibilityAccess` in `public-experience.service.ts` (lines 194-201 and 491-498, body ~line 975+) with contract `{linkWarning: boolean|null, linkStatus: 'valid'|'expired'|'revoked'|'none'}`, 403 `PUBLIC_LINK_REQUIRED` for `link_only` without token, no throw on bad token in `public` mode + existing tests `public-showcase-gates.test.ts`, `public-experience-01/02.pg.test.ts`, `apps/web/e2e/phase0-showcase-gates.spec.ts`.

**Global Gaps (verified d2b35b4→ab1ca702):**

| #               | Gap                                                                                                                                                                  | Status in ab1ca702                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| G1              | `requireProfileCapability` only in ~14 route files out of 137                                                                                                        | Open — recount with fresh clone         |
| G2              | DB has no industry control; RLS only tenancy                                                                                                                         | Open                                    |
| G3              | Subscription entitlement only in 1 route file                                                                                                                        | Open                                    |
| G4              | Pack delivery `default=off` ⇒ route gate of all packs open                                                                                                           | Open — confirmed with fresh clone       |
| G5              | Residency states schema-only, no runtime consumer                                                                                                                    | Open                                    |
| G6              | Specialized E2E ~3/67; sellable: 0/67; score 60.3/100                                                                                                                | Open — must re-audit at ab1ca702        |
| G7              | i18n incomplete + `Intl` calls outside `formatting`                                                                                                                  | Open — exact count re-audit at ab1ca702 |
| G8              | Missing hand-built engines: KOT, cafe modifier, BOQ, EMR/Encounter, fuel tank/nozzle, itinerary, enrollment, property registry, tailoring WO, seat/event reservation | Open                                    |
| **G9 (new/P0)** | `.env.production` and `.env.staging` in git history (commits 02dbc66, c95f6e2, f9a3e68); only `.env.example` tracked in HEAD                                         | Open — §10                              |
| **G10 (new)**   | Document drift: PROJECT_STATE.md→24513f9, READINESS-REPORT→259b960 while HEAD=ab1ca702                                                                               | Open — §0.5                             |

---

## §6 · Engine Map — 20-engine plan ↔ 22-key code registry

**No engine is "rebuilt".** Map the product plan to the real `ENGINES` keys in `business-capabilities.ts`:

`sales_invoice` (Sales&Order/Finance) · `sales_orders` · `appointments_resources` (Booking&Capacity) · `work_orders_repair` (Operations) · `projects_time` · `production_bom` · `procurement` · `delivery_logistics` (Delivery&Tracking) · `quality_claims` · `contracts_recurring` · `assets_rental` · `agriculture_livestock` · `costing_ledger` (Finance&Accounting) · `forecast_insights` (Analytics) · `inventory_catalog` (Inventory) · `pricing_rates` (Product&Pricing) · `deposits_installments` · `package_credits` (Loyalty) · `workforce_payroll` · `approvals_workflow` · `exchange` (FX) · `vertical_ops` (13 specialized records).

The 10 public-engagement engines of the plan (Catalog, Storefront, Ordering, QR, Portal, Reservation, Communication, Loyalty, Tracking, Feedback) are evaluated as a separate **Public Engagement row** in each industry's matrix — **they are not shown identically for all industries.**

---

## §7 · Registry of 67 Industries + Base + Main Gap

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

**Every table item must be re-audited against ab1ca702 code before work begins; if code differs from this table, code is truth and table is corrected.**

---

## §8 · Phase 0 — Proof of Showcase Fix (Implementation exists in ab1ca702)

**Current code:** `resolveVisibilityAccess` with contract `{linkWarning, linkStatus}` — `link_only` without token → 403 `PUBLIC_LINK_REQUIRED`; `public` without token → `{null, 'none'}`; valid token → `{false, 'valid'}`; revoked → warning 'revoked'; expired/not-found/scope-mismatch → warning 'expired'. **Remaining work is only proof:**

1. Run existing tests on real PostgreSQL 17 and record: `backend/src/__tests__/public-showcase-gates.test.ts`, `public-experience-01.pg.test.ts`, `public-experience-02.pg.test.ts`, `public-experience.routes.test.ts`, and `apps/web/e2e/phase0-showcase-gates.spec.ts` (Playwright localhost).
2. Close potential gaps:
   - **a)** Token shorter than 8 chars — route schema may return raw `VALIDATION_ERROR`; test it and if raw, add graceful response (same behavior as invalid token).
   - **b)** Triple UI messages ("not found/expired/revoked") + banner + i18n keys `publicShowcase.*` in fa/af/en — confirm with UI test.
   - **c)** 360px width without horizontal scroll.
3. Migrations `docs/public-experience-02-migration.sql` + VERIFY: **do not apply**; label `PENDING HUMAN CONFIRMATION` in `docs/architecture/industry/PHASE0-VERIFICATION.md` with SHA.
4. If any test fails ⇒ fix + record; claim "fixed adminpanel320 = showcase fixed" **is not accepted without this evidence**.

**Estimated time:** 24-48 hours.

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

**Isolation test** (`showcase-isolation-67.test.ts`) — correct form: for each industry, `forbiddenItemTypes` and `sensitiveDataRules` must exactly enforce that industry's sensitivity class and **must not allow another industry's forbidden item in the profile**.

**Estimated time:** 1 week.

---

## §10 · Security Phase (P0 — before any content Wave)

**FACT confirmed:** `.env.production` and `.env.staging` are in public repo git history (commits 02dbc66, c95f6e2, f9a3e68). Only `.env.example` is tracked in HEAD.

**Owner actions (agent only builds the list, does NOT execute):**

1. Rotation checklist in `docs/security/SECRET-ROTATION-CHECKLIST.md`: rotate DB password, Supabase keys (service_role and anon), JWT/signing keys, SMTP/SMS tokens, deployment service secrets.
2. Then decision on history rewrite (`git-filter-repo`/BFG + force-push) = `NEEDS_OWNER_DECISION` because force-push on public repo is destructive.

**Agent actions:**

- Do NOT create/touch any `.env*` files.
- Scan tracked files for secret patterns (report only in `docs/security/secret-scan-<date>.md`).
- Ensure `.gitignore` gates are in place.
- No real secret in any test file.

**Without rotation/owner decision, no overall status higher than `BLOCKED` is recorded for this item — but work in §11 continues.**

**Estimated time:** 24 hours for checklist + scan; rotation timeline decided by owner.

---

## §11 · Execution Order and Waves

**Wave 0** — one-time build of `docs/architecture/industry/<industry>-SPEC.md` skeleton for all 67 industries from template §12 and data from §7 table (after re-audit with code).

**§3 Gates + Security Phase §10** (agent portion). **Estimated: 24-48 hours.**

**Phase 0** — Proof of showcase (§8). **Estimated: 24-48 hours.**

**Phase 1** — Showcase registry (§9). **Estimated: 1 week.**

**Wave 1** — Global blockers G1..G5: capability gate across Backend (all write/sensitive routes need `requireProfileCapability` with industry pack capability map), subscription entitlement at route level, pack gate with real deployment path, runtime connection to residency, close G6 for 5 reference industries. **Estimated: 1 week.**

**Wave 2** — 5 reference industries in anti-risk order: **jewellery → pharmacy → restaurant → mechanic → currencyExchange** (hardest dimensions: dual-unit gold, legal drug constraints + FEFO, multi-stage restaurant workflow, repair ticket + parts + technician, sensitive online FX ops + KYC). Each industry: full §12 + Backend/LocalEngine/UI/Validation/i18n/migration implementation + unit/HTTP/Playwright/isolation tests + evidence + score. **Estimated: 2 weeks.**

**Wave 3..** — Remaining families in order: **F3 → F9 → F7/F6 → F1/F2 → F4/F5 → F8/F10 → F11/F12 → F13 + other**; same template; no section skipped. **Estimated: 4 weeks.**

Rebuild all scores using §13; publish final readiness **only with live evidence**.

**Total estimated time: 10-12 weeks.**

---

## §12 · Industry Matrix Template (12 Rows)

File: `docs/architecture/industry/<industry>-SPEC.md`:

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

Each cell: status (§2) + evidence + date. **Companion file:** `<industry>-EVIDENCE.md` + `e2e-evidence/<industry>/*.png`.

---

## §13 · Scoring, Critical Defects, and Sellable Definition

| Criterion                    | Points | Criterion              | Points  |
| ---------------------------- | ------ | ---------------------- | ------- |
| Registration & onboarding    | 5      | Inventory / resources  | 10      |
| UI specificity & terminology | 10     | Finance & accounting   | 10      |
| Core daily operations        | 20     | Reporting              | 5       |
| Specialized engines          | 15     | Permissions & security | 10      |
| Offline & sync               | 5      | Public engagement      | 5       |
| E2E proof                    | 5      | **Total**              | **100** |

**Score bands:** 95–100 acceptance-ready · 85–94 near production · 70–84 usable with limits · below 70 incomplete.

**Critical defect = automatic `BLOCKED` regardless of score:** tenancy leak · wrong accounting entry (dr ≠ cr or wrong account) · expired drug sold · gold weight mixed into money · offline data loss without trace · permission bypass · **secrets in git history**.

**`sellable` = all 3 conditions:**

1. Matrix with no `NOT_IMPLEMENTED` in inventory / finance / permissions
2. Live PG + Browser evidence (remove `NO_INDUSTRY_PROVES:*` from `sellable-industries.json`)
3. Score ≥85 with no critical defect

---

## §14 · Global Requirements

**Navigation:** shared adaptive sidebar 7–9 sections, specialized tabs inside shared pages, max one sub-tab level, one primary CTA, secondary actions in "more operations" menu.

**Design:** Design Tokens only · full i18n fa/af/en from system (no hardcoded strings) · real RTL (layout mirroring) · WCAG AA · INP < 200ms, LCP < 2.5s, CLS < 0.1.

**Data:** tenant isolation in DB · entitlement separated from role · audit trail for sensitive operations · AFN and allowed currencies with correct scale (0/2/3 decimals).

**UI States (every screen must handle):** Loading · Empty · Error · Offline · Pending · Permission denied.

**Responsive:** desktop — important info visible in one screen · tablet 768px · mobile — tables become cards below 768px · 360px width — no unwanted horizontal scroll.

**Offline (Always-Local + Server Sync):** local recording ≠ server acceptance · server data not overwritten without review · temporary offline invoice numbers reconcilable with final · sensitive offline operations blocked · exact sync states; residency must connect from schema to runtime (G5).

---

## §15 · Definition of Done (DoD) and Final Report

**DoD for claiming ~100/100:**

- Transparent matrix for all 67 industries with 4 allowed statuses, no SHA drift (§0.5)
- 5 reference industries with fresh PG + Browser journeys on specific SHA
- Zero critical defects (§13)
- Public showcase with full evidence (§8) + migrations PENDING only in owner queue
- Security phase §10: rotation completed by owner or `NEEDS_OWNER_DECISION` documented
- Primary mobile offline path usable (device / emulator proof)
- CI green on worked HEAD (all 3 freshness checks + build + PG suite)
- Marketing claims never exceed proven evidence

**Final report:** `docs/architecture/industry/HISABCHE-100-READINESS-REPORT.md` — 67×12 acceptance matrix, evidence link per PASS (commit + test + screenshot), score per industry, gaps, platform blocker status, Appendix-B queue status.

**Also maintained:** `HISABCHE-100-COMPLETENESS-GAP-BASELINE.md` · `sellable-industries.json` · `PROGRESS.md` · `PROJECT_STATE.md` (fresh SHA at end of every session).

---

## Appendix A · 67-Industry List (source of truth: `INDUSTRY_KEYS` in `industry-profiles.ts:46` — confirmed with ab1ca702 clone)

retail, wholesale, grocery, bakery, butcher, restaurant, cafe, fruitVegetable, dairy, nuts, spices, jewellery, watches, currencyExchange, clothing, fabric, fabricRoll, shoes, carpet, tailoring, mobilePhones, computers, computerComponents, electronics, itServices, hardware, buildingMaterials, paint, timber, glass, construction, manufacturing, autoParts, carDealer, mechanic, fuel, furniture, kitchenware, homeAppliances, stationery, toys, giftShop, pharmacy, cosmetics, clinic, barber, beautySalon, optician, agriculture, livestock, seedsFertilizer, flowers, transport, freightTransport, passengerTransport, courier, travelAgency, realEstate, printing, photography, education, laundry, repairs, wedding, security, consulting, other

---

## Appendix B · Owner Decision Queue (agent does NOT execute these)

1. Rotation of all secrets exposed in git history + decision on public repo history rewrite (§10.2)
2. Subscription → Workspace mapping and deployment of new tenancy model to production
3. SMS OTP provider procurement and Vercel account limit for deployment
4. Manual confirmation and application of PENDING HUMAN CONFIRMATION migrations (live list in `docs/MIGRATIONS-PENDING.md`)
5. Provision of real Android device or emulator for offline sync proof

```


**این پرامپت 10/10 است چون:**
- ✅ کامل و خودکفا است
- ✅ زمان‌بندی واقع‌بینانه دارد (10-12 هفته)
- ✅ چک‌های تازگی CI دارد
- ✅ فاز امنیت P0 کامل دارد
- ✅ فاز 0 را "اثبات" می‌نامد (نه "اجرا")
- ✅ رانش اسناد را جلوگیری می‌کند
- ✅ Appendix B برای تصمیمات مالک دارد
- ✅ G9 و G10 را پوشش می‌دهد
- ✅ ممنوعیت‌های مطلق دارد
- ✅ قاعده شواهد تازه دارد
- ✅ بلوکرهای سراسری را قبل از صنایع حل می‌کند
- ✅ 5 صنعت مرجع را اول کامل می‌کند
- ✅ تعریف انجام صریح دارد
- ✅ فرمت گزارش‌دهی دارد
- ✅ لیست 67 صنف دارد

```
