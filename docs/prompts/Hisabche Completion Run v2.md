# MISSION: Hisabche Completion Run v2 — Layered Core Architecture + 67 Industry Packs (BUILD MODE, NOT REPORT MODE)

## 0. Mode and hard rules

Hisabche has been in development for 11 months and is still not complete. This run exists to FINISH it. Ship working code. Do not produce audits, reports, matrices or essays as deliverables.

- Build mode: every step ends with real code in the existing repo. The only documents you write are the execution files in section 2 (plan, steps, state, decisions) plus the spec amendment in section 3.
- Never ask the owner questions. For anything undecided apply the conservative default (section 9), append one line to `docs/execution/DECISIONS.md`, continue.
- No heavy tests. Do NOT run the full suite (~5000 tests), E2E, Playwright, or full builds between steps. Verification policy: section 8.
- No commits, pushes, deploys, production data, secrets/.env, destructive git commands, or discarding user changes.
- Source code is the only authority. Routes, features and names in the specs are hypotheses until mapped to the real repo by targeted search. Never guess a path.
- Reuse and extend. Forbidden: a second sync engine, outbox, capability resolver, industry registry, permission engine, ledger, inventory engine, booking engine, customer identity, notification queue, ORM, or parallel domain model. If an Operational DNA model or adaptive question registry already exists, EXTEND it; do not create another. Keep the stack and pinned versions (Turborepo, Next.js/React as pinned, Fastify, Postgres/Supabase, Drizzle, WatermelonDB/SQLite, TanStack Query, Zustand, Zod, Electron, Expo/RN). No Expo/RN upgrade, no RN New Architecture, no Prisma/Redis.
- Code quality: strict TypeScript, no `any`/`@ts-ignore`/`eslint-disable`; Zod at external boundaries; no business logic in React components; no direct DB access from presentation; design tokens only; all user text through i18n (fa-IR, fa-AF, en; RTL/LTR correct; CSS logical properties); money never as floats (use the existing Decimal/integer implementation); quantity and money are separate measures; unknown cost is never zero; no silent error swallowing; no blind last-write-wins on financial data.
- Security: authorization is enforced in the backend and in sensitive local-engine paths; UI hiding is never security; industry selection is never authorization; `requestedCapabilities` is never authorization; tenant isolation is server-side. A local save is never shown as server confirmation. Availability is never a guaranteed booking. Deposits are not automatic revenue.
- Token discipline (~11,900 files): if `docs/registry/INDEX.md` exists, read INDEX plus only the shards you need, verify hits in real code, and update touched registry entries in the same change. Otherwise use targeted `rg` and route-file scans. Never read or scan the whole repo.
- DB changes backward-compatible; proposals under `docs/*-migration.sql`, verification `docs/VERIFY-*.sql`; never apply unapproved DDL anywhere real.

## 1. Inputs

1. Target-State Spec: `docs/taget/TARGET-STATE-67-SPEC.md` ("the Spec"; sections 0–15: shared lifecycle, 8-section shell, 15 shared engines, 67-industry catalog in §4.2, 10 workflow templates, engagement engines, online/offline architecture, platform behavior, acceptance matrix, guardrails). It is a TARGET, not proof of implementation. If the file is missing, search the repo for an equivalent; if none exists, proceed from this prompt alone and log it in DECISIONS.md. Never fabricate the Spec.
2. Section 3 of this prompt (Amendments) is authoritative wherever it conflicts with the Spec.
3. Existing repo assets to reuse: Industry Registry, Capability Resolver, RBAC, Local Engine, outbox/sync, ledger, inventory, booking, notifications, onboarding/guide infrastructure, trial/subscription system, and any existing Operational DNA / question registry.

## 2. PHASE A — Write the plan into the repo FIRST (before product code)

Create `docs/execution/` with:

1. `MASTER-SPEC.md` — refined 0-to-100 build specification derived from the Spec + section 3–9 of this prompt + repo reality. Include one working table "Spec/design name → real route/component/endpoint/package (or MISSING)" built by targeted search.
2. `STEPS/STEP-01-….md … STEP-NN-….md` — the build split into steps (rules below).
3. `STATE.md` — checklist with status `TODO | IN_PROGRESS | DONE | BLOCKED(reason)` and a "RESUME POINTER" line.
4. `DECISIONS.md` — append-only, one line per decision/default.
   Also append section 3 of this prompt VERBATIM to the end of the Spec file as "## 16. Amendments: Layered Core Architecture, DNA Onboarding, Industry Packs, Country Pack" (create the file with only that section if the Spec is missing).

Step rules: each step small enough for one focused session; never "all 67 industries" in one step (batch ≤ 8 packs). Each step file has only: Goal · Real files/packages to touch (discovered) · Concrete code tasks · Done-when (cheap and observable: route renders, handler wired, guard passes, typecheck of touched package). Order by (unblocks most industries) × (smallest safe change):

- S1 Lifecycle backbone: account/workspace state detection, zero-workspace routing, invitation path, resumable idempotent onboarding, operating-mode choice (`LOCAL_ONLY`/`SYNCED`), trial hooks.
- S2 Capability model: register the 12 cores and the feature flags (section 3.2–3.3) inside the EXISTING Capability Resolver/Industry Registry; extend the resolver to compute capabilities from DNA answers + pack defaults + owner overrides; add a Country Pack hook.
- S3 Industry Pack schema + 67 packs as data + the completeness guard (section 7).
- S4 DNA onboarding UI: industry search → pack → prefilled DNA → one confirmation screen; max 8 questions; later capability changes with dependency checks.
- S5 Shell and visibility: the Spec's 8 sections derived from the resolver; role homes; visibility rule (section 3.1); no dead buttons.
- S6 Core C1+C2+C3 end to end (catalog/stock/purchasing, POS/cash, orders/returns).
- S7 Core C5+C4 end to end (work orders, estimate/approval, parts/labor, QC, handover; booking with atomic capacity).
- S8 Core C10 (public links, approval room, inquiry; owner settings default OFF and private).
- S9 Roles and permission presets as data on the existing RBAC; sensitive-data classes.
- S10 Offline/sync correctness for the flows above (transactional local write + outbox, idempotency, per-aggregate quarantine, honest pending/online-only/conflict states, sync center).
- S11–S18 Remaining cores C6, C7, C8, C9, C11, C12 and the feature flags they need, one core family per step, then per-pack completion in batches of ≤ 8 industries (guard must pass for each batch).
- S19 Marketing/"made for me" layer from pack data (section 3.6).
- S20 Owner control center.
- S21 Cleanup + lightweight verification.
  Create the files, then immediately start executing STEP-01. Do not stop after Phase A.

## 3. AMENDMENTS (authoritative; appended to the Spec as §16)

### 3.1 Principle and capability resolution

One app, one domain core, one permission model, one sync system. An industry is a PACK (data), not a composition written in code. The Spec's "67 explicit industry compositions" is implemented as 67 packs + DNA defaults + feature flags over shared cores. Adding an industry adds one data file, never a module, route, page or handler.
Layers:

- L0 Fixed foundation (always on): identity/tenancy/access, ledger and accounting, invoices, basic customers/suppliers, currencies and periods, sync/local engine/backup, audit.
- L1 Operational cores (enabled by capability, never per industry).
- L2 Feature flags inside cores.
- L3 Country pack.
- L4 Industry pack (defaults + marketing skin).
  Resolution (replaces Spec §0.3 and supersedes Spec §3.2/§4.1 where they conflict):
  `Capabilities = closure(DNAAnswers ⊕ PackDefaults ⊕ OwnerOverrides, dependencies)`
  `Visible = CapabilityResolved AND RoleAllows AND EntitlementAllows AND OwnerConfigAllows AND RecordStateAllows AND PlatformSupports AND CountryPackAllows`
  This is a display rule only. The backend and sensitive local-engine paths re-check the real permission; capabilities that do not resolve are rejected by API and local engine, not just hidden.

### 3.2 The 12 operational cores (map onto Spec §3 engines; reuse existing implementations)

C1 Trade & Inventory (catalog, stock ledger, locations, purchasing, suppliers, RFQ) · C2 POS & Cash (counter sales, shifts, drawers, receipts) · C3 Orders & Fulfillment (quotes, orders, deposits, pick/pack, returns, credit notes) · C4 Booking & Resources (capacity, holds, calendar, waitlist) · C5 Service & Work Orders (intake, estimate, approval, parts/labor, QC, handover, warranty) · C6 Production (BOM/recipe, WIP, QC, scrap, finished goods) · C7 Projects & Time (projects, milestones, tasks, timesheets, progress billing) · C8 Recurring, Contracts & Installments (retainers, subscriptions, tuition, installment plans) · C9 Workforce (shifts, attendance, timesheets, payroll inputs) · C10 Engagement & Public (links, approval room, inquiries, status, demand registry) · C11 Assets, Maintenance & Document Vault · C12 Dispatch & Fleet (routes, trips, POD, COD, passenger/cargo manifests).
Rule: a core appears in the UI only as tabs/sections inside the Spec's 8 primary sections, never as a new top-level menu item.

### 3.3 Feature flags (live inside cores; each defined once)

measured quantity with per-unit precision (weight/length/area/volume) and tare/gross/net · variant matrix (size/color) · serial/IMEI/VIN tracking · batch/lot and expiry (FEFO) · unique piece · roll/length allocation and remnants · dual balance (money + metal weight, fine weight, rate timestamp) · multi-currency drawer and rate lock · recipe consumption · restricted data class (clinical, prescription, body measurements) with its own permission and offline policy · regulated checks (pharmacy rules, KYC) · consent-based media/evidence · resource types (table, chair, room, bay, vehicle seat) · fitment/compatibility catalog · recurring billing. If a Spec §4.2 entry needs behavior no core/flag provides, add it ONCE as a flag in the owning core; never as industry-specific code.

### 3.4 DNA onboarding (extend the existing Operational DNA / adaptive question registry if present)

The user is NOT forced to choose among cores. Flow: a search box "what is your business?" (matches pack synonyms in fa/en) → pack → DNA answers prefilled → ONE confirmation screen ("We set you up as X. Change anything?") → advanced edits optional. If no match, ask the DNA questions directly (6–8, skippable ones hidden).
Eight axes: (1) offer: goods / services / both / made-by-me / rented-or-time-based; (2) measurement: count / weight / length-area-volume / dual (money+weight); (3) stock tracking: none / quantity / batch+expiry / serial / unique piece; (4) fulfillment: counter / table / appointment / work order / delivery / production order / project; (5) payment pattern: immediate / on credit / deposit / installments / subscription; (6) resources to schedule: none / staff / rooms-chairs-tables / vehicles-seats / machines-sites; (7) customer relationship: walk-in / repeat / contract-based; (8) sensitive or regulated data: none / personal measurements / health / regulated products or KYC.
Rules: the owner can change answers later; enabling a core never loses data; disabling a core that holds data ARCHIVES it (hidden, data preserved, restorable), never deletes; dependency checks run before any change; every change is audited.

### 3.5 Industry Pack schema (data only; stored in the existing Industry Registry profile)

`industry_key` (existing keys only, never renamed) · `synonyms_fa/af/en` · `dna_defaults` · `capability_defaults` and `capability_exclusions` (the Spec §4.2 positives and negatives) · `primary_action` (must resolve to a real route + handler) · `dashboard_widgets` (4–6) · `terminology_overrides` (i18n keys only) · `starter_pack` (categories, units, common services, expense heads, sample rows) · `demo_seed` (removable with one action, flagged as demo) · `first_win_checklist` (steps that point to real flows) · `welcome_copy`, `accent_token` (design token only) · `print_templates` (references to existing document templates) · `report_names` (labels over existing reports) · `landing_slug` and SEO metadata.
Pack rules: a pack never grants a capability the resolver does not produce; every reference inside a pack must exist (guard-enforced); pack copy may only describe capabilities that actually resolve for that pack; no per-industry routes, pages, handlers or domain logic; terminology overrides live only in the i18n layer; demo data never leaks into real reports.

### 3.6 "Made for me" marketing layer (generated from pack data, no per-industry code)

Industry landing page from one template (pain points, vocabulary, screenshots rendered from the demo seed) · static SEO pages for all 67 packs · terminology skin in the app · starter pack import on one click · demo workspace · first-win checklist (first order, first booking, etc.) · welcome message with business name and accent token · printed documents with industry templates. Anything not backed by a real capability must not appear.

### 3.7 Country Pack (separate from industry)

Tax (VAT/GST) and rounding rules, fiscal calendar, e-invoice formats, currency precision defaults, legally required fields, locale/calendars (fa-IR, fa-AF, en and others), restrictions on regulated workflows. Unknown country → generic pack with tax OFF and an explicit notice. Country rules may only restrict or extend defaults; they never bypass permissions.

### 3.8 Completeness gates (replace "67 explicit compositions are complete")

(a) Every DNA answer combination in the supported matrix (generated from the 8 axes, excluding impossible pairs) resolves to a valid, dependency-closed capability set with at least one primary action. (b) Each of the 67 packs resolves to a capability set that contains every §4.2 required item and none of its negatives. (c) Navigation ≤ 8 primary sections, derived from the resolver. (d) All pack references are valid (units, templates, routes, handlers, i18n keys in fa-IR, fa-AF, en). (e) Every action in a resolved set maps to a registered handler and a permission key. (f) Public/engagement surfaces resolve to OFF by default.

## 4. Execution loop (PHASE B)

For each step in `STATE.md` order:

1. Read only that step file (+ registry shards it names).
2. Implement completely: UI, handlers, backend endpoints, domain logic, local-engine operations, permissions, i18n keys, pack/profile data. Wire every button to a real handler; remove dead buttons; fill loading/empty/error/success states.
3. Update `STATE.md` (one line), `DECISIONS.md` if needed, and touched registry entries.
4. Run ONLY the guard (section 7) and a fast typecheck of the touched package. Fix what breaks. Move on.
   No summary reports between steps. If context is nearly exhausted, finalize `STATE.md` precisely (what is done, what is half-done and where) and end with: "Resume: continue docs/execution/STATE.md at STEP-xx."
   A feature is DONE only when: discoverable in the right context; route resolves; button runs a real handler; backend enforces authorization; domain rules right; offline behavior matches its policy; audit event written where relevant. A visible button without a handler, an API without UI, or a capability in a pack without a working flow is NOT done.

## 5. Navigation, roles, density (from the Spec §2, §9)

8 primary sections (Overview · Work · Sales & orders · Inventory & supply · People & customers · Money · Insights · Control), resolved per pack/role; cores appear as tabs/sections/contextual entries; global sync-state indicator allowed; mobile bottom navigation with 4–5 frequent destinations + More. One primary CTA per page, 2–4 secondary actions, 4–6 KPI cards on desktop (2–3 mobile), usable at 1366×768, distinct mobile composition. Role homes (owner, manager, accountant, cashier, warehouse, field staff/technician/driver, custom) come from the same resolver on the existing RBAC; role presets are data, not a new engine. Forms contain only fields of resolved capabilities.

## 6. Workflow templates and acceptance journeys

Use the Spec §5 templates (retail/POS, service/work-order, restaurant, wholesale, project, clinic, manufacturing, transport/courier, agriculture/weighted trade, public engagement) as compositions of cores + flags. Build the backbone first (C1+C2+C3, C5+C4, C10), then the rest.
Golden journeys to make work end to end (fixing a broken step outranks other work):

- Mechanic: signup → search "مکانیکی" → confirm prefilled DNA → base settings → invite technician and receptionist → bays/services/parts → customer books via public link → atomic capacity lock (`409 SLOT_CONFLICT` on conflict) → work order → before-photos → estimate → approval link → customer approves (token-scoped, expiring, revocable) → parts consumed, time logged → ready → invoice → receipt printed, payment recorded → delivered and closed → service history on customer → dashboard/reports show part revenue, labor revenue, cost, profit → offline: outbox syncs, conflicts resolve in the sync center.
- Control: retail sale → stock effect → ledger entry → receipt → shift close → report, offline-capable.
- Weight/dual-balance check: a weighted sale and a dual-balance (money + metal weight) sale keep quantity and money separate.

## 7. Completeness guard (replaces heavy tests)

Build `scripts/lifecycle/check-capability-completeness.ts` (static, seconds, no DB, no browser) plus a package script. It implements gates 3.8 (a)–(f) and FAILS with a precise list. Run it after every pack/capability/navigation change.

## 8. Verification policy

- Between steps: only the guard and a fast typecheck of the touched package.
- At the very end, once: typecheck + lint for touched packages, the guard, one web build, and small unit tests ONLY for new pure domain logic, run by file path. Never the whole suite, E2E, Playwright, device runs or load tests.
- Anything needing real Android/Windows devices or real Postgres is recorded in DECISIONS.md as UNVERIFIED. Never claim a check passed unless it actually ran.

## 9. Conservative defaults (apply, log, continue)

- Offline invoice credit limit undecided → no invented cap. Offline payment auto-allocation undecided → none; unmatched offline payments stay unallocated. Offline returns stay closed unless financial parity is proven.
- Sensitive operations (clinical data, pharmacy restricted, currency exchange execution, payroll, document vault, body measurements, prescriptions) → deny by default, explicit permission, encrypted local storage or online-only.
- Public/customer features OFF and private by default.
- Voice transcription or any unconfigured external provider → `ONLINE_ONLY`, never claimed as working.
- Booking: public gateway and final atomic slot confirmation are `ONLINE_ONLY`; offline creates only a local draft or queued request.
- Unknown country → generic pack, tax OFF, explicit notice.
- Missing domain knowledge → at most 2 web searches for that point, never used as proof that Hisabche supports it; otherwise simplest reversible behavior.

## 10. Finish

Done when: all steps in `STATE.md` are DONE (or BLOCKED with a recorded reason); the guard passes (gates a–f); the Spec has the appended §16; navigation ≤ 8 sections with the visibility rule enforced in UI + backend + local engine; DNA onboarding works with industry search and one confirmation screen; the 12 cores and flags exist inside the existing resolver without a duplicate system; all 67 packs exist as data and pass the guard; the marketing layer renders from pack data; the three golden journeys run through real UI → backend → local engine without dead buttons; the final lightweight verification ran.
Final chat message: maximum 10 lines in Persian (English identifiers): steps DONE/BLOCKED counts, guard result, packs passing (x/67), what is UNVERIFIED, and the resume line if anything is left. No other report.
