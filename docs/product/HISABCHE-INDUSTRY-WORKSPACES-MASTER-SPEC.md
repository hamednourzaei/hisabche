# Hisabche — Industry Workspaces, Onboarding & Core Decoupling — Master Spec

> Source: owner prompt of 5 Dec 2026 (three pasted documents + notes). Consolidated here **without dropping any
> requirement**; duplicated wording between the three documents was merged. Execution log: §9 (bottom).
> Statuses allowed everywhere: `PASS` · `PARTIAL` · `NOT_IMPLEMENTED` · `BLOCKED` · `NEEDS_OWNER_DECISION` · `NOT_APPLICABLE`.
> `PASS` only with executable evidence (real UI + real handler + backend/local engine + validation/authz + observable data
> effect + error behaviour + offline/sync per contract + a test that actually ran + evidence path).

---

## 0. Owner notes (verbatim intent)

1. **Full RTL.** Every new surface RTL-first (logical CSS), LTR for `en`.
2. **Most compact data and data entry.** Pages, routes and hubs refactored so data and entry forms are as compact as possible.
3. **Public schedule link** for service industries (teacher, translator, …) — like the product gallery
   `https://hisabche.com/fa/p/gallery/showcase`, but showing a calendar. The owner chooses which items visitors see
   (all items? only busy/free?). Visitors hover/tap a day to see which days are full or empty and which times are free,
   then message the teacher/translator on Telegram/WhatsApp ("I want these times"). The teacher/translator must then
   see the requester's organisation/name/info → the `/fa/customers` surface must be extended for this.
4. **Income instead of sales.** For businesses that don't sell products, the dashboard "sales trend" becomes an
   **income** chart. The best place for the calendar is the **conversion-funnel** card next to the sales trend
   ("Sales trend / Conversion funnel — Last 7 days — Total sales — Invoices — Customers — Compared to …").
5. **Ask for every route and every button:** does this industry really need it?
6. **Not the same accounting/sales screens re-skinned 67 times.** First understand what each industry needs for its
   daily work, then build that experience. Teacher/translator: the calendar _is_ the product — record, edit, cancel,
   reschedule, see details on hover/click.
7. **Cores must not be so coupled that they create bottlenecks** (Part C).
8. The final output must be a usable product, not a roadmap.

---

## Part A — 67-Industry Product Completion (end-to-end workflows)

**Objective:** one shared core, 67 specialised experiences. No page/button/form/tab/capability exists only to make
industries look alike; no capability is shown in one industry merely because it exists in another.

### A.0 Repository-first discovery

Extract from the real repo (never from old reports): the 67 industries (IDs from data, never guessed), routes, subpages,
hubs, nav items, capabilities, UI components, buttons/interactions, APIs/handlers, data models/tables, local-engine
commands, sync operations, authz/entitlement rules, tests. Do not remove/replace any route/hub/component/API/engine
without examination. Separate existing vs incomplete vs planned. Every claim links to file/function/route/API/test/
runtime output. Docs alone are not proof. Missing → `NOT_IMPLEMENTED`; env-limited → `BLOCKED`; product call → `NEEDS_OWNER_DECISION`.

### A.1 Industry requirements discovery

Per industry answer: daily activity · most important daily info · first page after login · what to record · edit ·
schedule · follow up · decision reports · which financial/accounting/inventory ops are genuinely relevant · what is
meaningless · what is conditional · online/offline/both.
**Industry Requirements Matrix** columns: Industry (name+ID) · User roles · Primary workflow · Primary workspace · Hubs ·
Subpages · Core capabilities · Specialised capabilities · Data entities · Actions · Backend · Local behaviour · Sync ·
Reports · Excluded features · Verification. Each industry gets a dedicated operational experience, not a title + filters.

### A.2 Reference design — Teacher & Translator

Both use **one shared Calendar Engine**; fields, forms, actions and views are specialised. No generic form for both.

**Teacher — Calendar Workspace (main page)**

- Views: month (roomy), week, day. Show classes on their days with time + title, count per day, private vs group,
  status (Scheduled / Held / Cancelled / Rescheduled), today and next class; filters: student, subject, class type, status.
- Hover a day → popover summary, e.g. **19 Dey**: "Amin's private class — 11:00", "Zahra's private class — 13:00",
  "English group class — 16:00". Click → side panel / day view. Mobile: tap instead of hover.
- Create via "Register new class" or click on an empty day. Fields: title, student(s), subject, date, start, end,
  duration, private/group, in-person/online, location or link, fee, payment status, notes, reminder,
  recurrence (daily/weekly/monthly/custom).
- Per class: view, edit, reschedule, cancel, delete (confirm, keep history), attendance, mark completed, record payment,
  change history, note for student.
- Conflict check on create/edit: warn on overlap; user may proceed knowingly if permitted.
- Dashboard: today's classes, next class, classes this week, not-held, cancelled, recorded income (if finance used),
  unpaid, weekly schedule, active students. **No store/warehouse/purchasing/product UI** without real need.

**Translator — Calendar Workspace (main page)**

- Views month/week/day: translation sessions, in-person/online appointments, project deadlines, start/end, confirmation
  status, cancelled/rescheduled, upcoming reminders; filters: customer, language, translation type, status.
- Hover **19 Dey**: "Session with Company A — 10:00", "Simultaneous translation, online meeting — 13:00",
  "Contract review meeting — 16:00", "Document delivery deadline — 18:00".
- Form: title, customer, type (oral/simultaneous/consecutive/written), source lang, target lang, date, start/end,
  location or link, contact, fee/rate, confirmation status, deadline, files, notes, reminder.
- Actions: new session, new project, edit, change date, cancel, complete, record actual work time, record delivery,
  attach files, record cost & payment, customer/project history.
- Dashboard: today's sessions, next session, ongoing projects, upcoming deadlines, awaiting confirmation, undelivered,
  unpaid, scheduled working hours.

### A.3 Apply to all 67 industries

Per industry: real activity → daily needs → main workspace → hubs → subpages → all operations → entry forms → buttons
and behaviour → backend & data model → online/offline → real workflow test → remove irrelevant capabilities.
Illustrative axes (final answer from repo + analysis): Teachers (class calendar, students, attendance, payment) ·
Translators (session calendar, projects, deadlines, customers) · Doctors (appointments, patient records, history, secure
access) · Clinics (appointments, doctors, services, patient flow) · Pharmacies (medicine, stock, expiry, FEFO, sales) ·
Gold shops (weight, karat, making charge, gold stock, weight-based profit) · Exchange offices (rates, transactions,
settlement, risk) · Repair shops (vehicle intake, work order, parts, status) · Restaurants (orders, tables, kitchen,
ingredients, delivery) · Manufacturers (raw materials, process, WIP, finished goods) · Apparel (size, colour, variants,
stock) · Real estate (listings, customer, viewing, contract, commission) · Beauty salons (appointment calendar,
services, staff, payment) · Lawyers (case file, client, hearings, legal deadlines, documents) · Transport (shipping
order, driver, vehicle, route, delivery) · Wholesalers (customers, bulk orders, pricing, receivables). No industry is
skipped because it has no example here.

### A.4 Route / Hub / Subpage blueprint

Per route: Route ID, URL, industry, title, purpose, primary user, primary action, required data, components, tabs,
subpages, filters, search, sort, empty/loading/error/offline/permission states, backend/local-engine/sync deps, test
evidence. Per hub: why it exists, who uses it, what it shows, operations, subpages, shown/hidden capabilities,
APIs/data models. Capability display status per industry: `INCLUDED` · `CONDITIONAL` · `RENAMED` · `EXCLUDED`.
Hiding a button is never access control — permissions are enforced on the server.

### A.5 Button & interaction inventory

Nothing skipped (icons, ⋯ menus, close, hover actions, quick actions, context menus, modal actions). Per button:
ID, industry, route, component, label, purpose, visibility, permission, input, handler, API/command, validation,
data mutation, transaction, audit, offline, sync, success, failure, test.
Categories: create, edit, delete, archive, restore, view, search, filter, sort, export, import, print, share, confirm,
cancel, approve, reject, submit, save draft, complete, reschedule, duplicate, attach, download, upload, refresh, sync,
retry, undo, quick actions, context menu, calendar actions.
**"Register class" reference path:** form opens → collect → validate date/time → conflict check → verify student →
permission → write Local Engine → outbox → send if online → backend re-checks authz & validity → transaction →
audit/history → calendar refresh → real result shown → no duplicate after sync. API failure ⇒ no fake success;
offline-capable ⇒ show Pending Sync.

### A.6 Forms

Per field: ID, label, type, required, validation, default, conditional visibility, entity, save behaviour, offline,
error message, success feedback. Industry-specific forms (teacher class/student; translator session/project; gold
weight+karat; pharmacy medicine+batch; repair vehicle intake+order). No cluttered generic forms.

### A.7 Backend traceability

`Requirement → Route → UI → Interaction → Handler → Validation → Authorization → API/Local Command → DB Transaction →
Audit → Sync → Feedback → Test`. Backend is final authority; `requestedCapabilities` never grants API access; real tenant
isolation; RBAC ≠ entitlement; server-side validation; financial ops server-authoritative; audit sensitive ops; no fake
success / mock backend as proof; negative + unauthorized tests for sensitive ops.

### A.8 Shared engines without duplication

Calendar, scheduling, customer, contact, document, attachment, notification, reminder, payment, inventory, sales,
purchase, accounting, reporting, workflow, search, audit, offline, sync, permission. **Not a licence to build engines —
examine and extend existing ones.** Shared logic, specialised UI per industry; never one calendar engine per industry.

### A.9 Offline-first & sync

Per operation: allowed offline? local DB? outbox entry? pending-sync shown? conflict possible & resolution? retry safe?
idempotent? duplicates possible? server data at risk? Rules: always-local UI, local transaction + outbox,
server-authoritative Postgres, no second sync engine, no full dataset download, cursor sync, idempotent writes,
conflict review queue, no silent loss, never delete server data because it's absent locally. Online-only ops are marked.

### A.10 Industry UI/UX

Fast comprehension, priority info first, fewer clicks, no irrelevant info, short smart forms, frequent ops one tap away,
mobile/tablet/laptop/desktop (mobile = no hover dependency), RTL+LTR, right widget for the data (calendar/table/cards/
chart/form), no holes from hidden capabilities. A11y: keyboard, focus, SR labels, WCAG AA contrast, tooltips on icon
buttons. States: loading, empty, error, success, offline, pending sync, conflict, disabled, unauthorized, partial data.

### A.11 End-to-end tests per industry

Teacher: login → workspace → calendar → register class → appears on day → hover/click → summary → details → edit time →
conflict check → attendance → complete → payment → report → offline → sync → no duplicate.
Translator: login → calendar → session → project → deadline → daily schedule → edit → reschedule → complete →
delivery → payment → report → offline+sync.
All 67: every active route, subpage, hub, button, form, CRUD, permission, API, local command, sync path, error state,
financial/sensitive op, specialised workflow. Every button ≥1 success path, plus failure/unauthorized where needed;
sensitive ops also integrity, authz, idempotency, concurrency. Real backend + DB; mocks never replace integration proof.

### A.12 Evidence ledger

Stable IDs for industry, route, button, workflow. Ledger: Requirement · Industry · Route · Button · Handler ·
API/Command · DB effect · Offline · Test · Status. Button/page/API/test existence alone ≠ PASS.

### A.13 Execution stages

1 Inventory · 2 Requirements · 3 Gap analysis · 4 Architecture mapping · 5 Core workflow completion · 6 Industry
workspaces · 7 Button & backend completion · 8 Offline & sync · 9 E2E verification · 10 Evidence & final audit.
After each: changes, tests run, blocked tests, remaining gaps, owner decisions, update `PROGRESS.md`.

### A.14 Non-negotiables

No full rewrite · no duplicate core/sync engine · no needless generic UI · no unrelated capabilities · no dead buttons ·
no fake success/backend · no silent data loss · no unauthorized API · no unverified PASS · no prod DB changes · no
secrets in source · no unapproved DDL · no `any`/`@ts-ignore`/`eslint-disable` · no hardcoded colours/strings · keep
i18n + RTL/LTR · existing tokens & UI packages · keep architecture & platform pins · no commit. New architectural
decisions justified by repo evidence.

### A.15 Definition of done & score (100)

Done when all 67 identified, needs specified, workspace each, routes/subpages resolved, hubs aligned, unrelated
capabilities removed from UI, every button real & proven, forms fit, ops wired to backend/local engine, data effects
tested, server-side permissions/tenancy, financial integrity, offline where possible, sync without dup/loss, E2E per
industry, evidence for all, nothing incomplete reported complete.
Score: needs understanding 10 · shared/specialised architecture 7 · routes/hubs/subpages 8 · specialised UI/UX 8 ·
buttons 10 · forms 6 · backend/API 10 · DB integrity 8 · financial integrity 7 · offline/sync 8 · security 5 ·
reports/notifications 3 · l10n/a11y 2 · E2E QA/evidence 8. Computed from evidence only.

For every operation answer: what the user sees, does, records, which button, which handler, which backend/DB change,
offline behaviour, post-sync behaviour, how it's proven. If any is unclear, the workflow is not complete.

---

## Part B — Hybrid Industry-Aware Onboarding Refactor

Scope: Registration → Industry → Role → Goals → Business setup → Interactive preview → First action → Workspace.
Strategy: hybrid industry journey + interactive preview + progressive onboarding + workspace-first entry.
Premium, friendly, visual, accessible, responsive. **Implementation, not documentation.** Shared infrastructure +
industry configuration — never 67 separate onboardings.

**B.1 Rules.** First inspect existing onboarding, auth, workspace creation, industry/capability/route registries,
subscription, l10n, offline init, components, tokens, icons, assets, APIs, persistence, authz, sync; trace current
journey; record defects. Do not invent APIs/columns/routes/IDs/capabilities/permissions; no parallel onboarding engine;
no second industry source of truth; no duplicated logic across web/desktop/mobile; no changes to unrelated
accounting/inventory/subscription/sync/authz; no bypass of entitlement/RBAC/tenancy/server validation. No `any`,
`@ts-ignore`, `eslint-disable`, hardcoded strings/colours, fake persistence/success/offline/completion.

**B.2 Stages.**

- **0 Registration/auth:** keep existing secure flow; register, sign in, verify, recover, resume interrupted onboarding
  after refresh/restart; no duplicate accounts/workspaces on retry; auth-complete ≠ onboarding-complete.
- **1 Welcome:** «کسب‌وکار خودت را به حسابچه معرفی کن» / «حسابچه محیط کاری، ابزارها و امکانات موردنیازت را بر اساس شغل
  و روش فعالیتت آماده می‌کند.» Primary «شروع کنیم»; secondary «ادامه مراحل قبلی» only if resumable. Restrained
  profession illustration, clear hierarchy, subtle progress; no stock photos, heavy gradients, needless animation,
  competing CTAs; fast on low-end devices.
- **2 Industry selection (all 67 from the canonical registry):** search (fa/af/en names + aliases), categories, cards
  (name, what the workspace is for, icon, one-line main workflow), selected feedback, recent industry only from real
  data, confirmation. Selecting an industry never grants permissions.
- **3 Role:** from the real role model (owner, manager, employee, specialist, teacher, accountant, translator, admin —
  only if they exist). Influences questions, guidance, first action, nav visibility; never bypasses server authz.
- **4 Goals:** multi-select, derived from capabilities the industry actually supports; light.
- **5 Industry-specific setup:** shared form infra + per-industry field definitions; only what's needed to initialise;
  skippable optional fields. Examples — Teacher: private/group, subjects, online/in-person, students preference, weekly
  availability, default duration, default price. Translator: type, source/target languages, freelance/agency,
  project/session based, deadline tracking, pricing model. Retail: store name, products, stock tracking, sales flow,
  currency/locale. Pharmacy: only supported workflows. Mechanic: workshop type, service categories, job tracking,
  customer & vehicle. Clinic: respect privacy — never ask patient data during onboarding. Each field: localized label,
  help, right input type, validation, error, required/optional, a11y, keyboard, mobile layout.
- **6 Interactive preview:** reacts to industry/role/goals/setup; built from real components; illustrative sample data
  clearly labelled and **never persisted**; Back / Confirm / Enter workspace.
- **7 Workspace-first entry:** after essentials, initialise the workspace and guide one meaningful first action from
  real workflows (teacher: first class/student; translator: first project; retail: product/sale; mechanic: service
  order; clinic: non-sensitive authorised setup; restaurant: menu item; manufacturer: production item). Landing: real
  industry workspace, welcome, one primary action, small checklist, access to relevant modules, no irrelevant empty
  sections, no unavailable capabilities.
- **8 Progressive checklist:** «راه‌اندازی حسابچه» — industry-aware items; persist, resume, offline where allowed,
  server-confirmed when needed, no duplicates, dismissible non-essential items; complete only when the operation
  really succeeded.
- **9 Contextual guidance:** inside real routes (calendar, invoices, products, translation projects, inventory);
  tooltips, short steps, contextual empty states, illustrations, optional walkthroughs; skippable; persisted dismissal.

**B.3 Visual system.** Existing icon library only (consistent stroke/size, a11y, no emoji, no second library).
Illustrations: existing assets → existing system → optimised local → new original only if justified; no runtime
external images; offline-safe. Motion: fast, subtle, `prefers-reduced-motion`. Layout: desktop/laptop/tablet/mobile/
small mobile, no overflow at 360px, RTL/LTR logical CSS, touch-friendly; keep app shell. Tokens only, WCAG AA,
focus, labels, semantic headings, SR progress announcements, loading/disabled/error/success states.

**B.4 Architecture.** `Industry → Roles → Goals → Required setup → Optional setup → Preview → First action →
Checklist → Guidance` on the canonical industry config (extend, don't duplicate). Shared engine, industry config,
reusable forms/visuals, shared validation, persisted progress, industry-aware init, first action, guidance, server
validation & authz. No hardcoded condition chains in UI; no giant component.

**B.5 Persistence/offline.** Existing local DB/outbox/sync; persist at stage boundaries; resume; no duplicate workspace
or initial records; survive network loss, restart, refresh, temporary offline; keep entered data; no false
server-confirmed completion; pending-sync states; existing conflict handling; no full dataset download.

**B.6 Trial/subscription.** Trial length from authoritative config (never hardcoded); show initialising/active/pending;
entitlements enforced by existing system; onboarding never grants premium access; no business-model change.

**B.7 L10n.** fa (fa-IR), af (fa-AF), en via existing system; natural Persian/Dari, localized industry names and
errors, number/date/calendar formatting, RTL/LTR, no hardcoded strings, not word-for-word.

**B.8 States.** Initial load, loading industry config, saving, validation failure, offline, auth expired, workspace
pending/failed, sync pending, resume available, completed. No silent button, no premature success, actionable errors,
keep input on recoverable errors.

**B.9 Routing.** Verify: incomplete vs complete onboarding, no workspace, existing workspace, multi-workspace, left
midway, direct protected route, refresh mid-setup, expired session, other device. Zero-workspace users never land on a
dashboard requiring one; completed users never trapped; no accidental second workspace; guards use authoritative state.

**B.10 Tests.** Shared: registration, auth, industry select/search, role, goals, required validation, optional skip,
preview, init, first action, checklist persistence, guidance, resume, error recovery, duplicate-submit prevention,
RTL/LTR, responsive. All 67: discoverable, localized name, roles, goals, setup fields, preview = real capabilities,
valid first action, relevant checklist only, no unrelated modules, unsupported not shown → coverage matrix.
Journeys: Teacher, Translator, Retail, Mechanic, Clinic (privacy) end-to-end on real APIs where infra allows; mocked
tests never claimed as real PG. Visual/a11y at 360, 390, tablet, laptop, desktop; fa RTL, en LTR, light/dark; overflow,
clipping, contrast, keyboard, reduced motion, image failure, broken icons — existing Playwright/a11y infra only.

**B.11 Performance.** No full reloads between steps, lazy images, no loading all 67 illustrations, optimised assets, no
heavy animation libs, no repeated config requests, minimal re-renders; INP < 200 ms, LCP < 2.5 s, CLS < 0.1 — only
claimed with measurements.

**B.12 Phases.** 0 discovery → 1 architecture & gap → 2 shared foundation → 3 visual experience → 4 workspace-first →
5 contextual guidance → 6 all 67 → 7 E2E verification → 8 final audit. Deliverables: implementation, config on canonical
registry, components, l10n, persistence/resume, init, first action, checklist, guidance, tests, 67-coverage matrix,
screenshots, a11y findings, performance evidence, concise report (files, evidence, commands, results, limits).
Score: registration/auth 10 · industry-aware 15 · roles/goals/forms 10 · preview 10 · workspace-first 10 · first
action 10 · checklist/guidance 10 · visual 10 · offline/resume 5 · a11y/l10n/responsive 5 · verification 5.

---

## Part C — Core Decoupling (no bottlenecks)

**Principle:** no core may need to engage several other cores synchronously for an ordinary operation. E.g. saving an
invoice must not run customer, inventory, accounting, pricing, reporting, notification and sync in one synchronous
chain. Ten concurrent invoice writers must be processed independently, coordinating only where necessary.

Adopted base (owner's proposal): **Bounded contexts · Command-based execution · Event-driven (post-commit, outbox) ·
Resource isolation · Tenant-aware partitioning · CQRS read/write separation · Priority scheduling**; stateless workers
and cache/snapshots only where measurement shows need. **Not microservices** — independence first in code, contracts,
data, resources and execution inside the current backend, compatible with Always-Local + Server Sync + Outbox.

1. **Bounded contexts:** each core owns its domain (Invoice, Customer, Inventory, Pricing, Accounting, Payment, Tax,
   Reporting, Notification, Sync); no core runs another's internals or writes its tables — contracts only.
2. **Commands:** explicit commands (CreateInvoice, ValidateInvoice, ReserveInventory, CalculateInvoiceTotals,
   PostFinancialEntries, ConfirmInvoice) each with input, validation, owner, output, resource limit.
3. **Events:** `InvoiceCreated` → inventory / accounting / notification / reporting / sync consumers. Critical
   financial/stock effects never reported successful before commit; events published after commit via transactional outbox.
4. **Resource isolation:** per group concurrency limit, CPU/memory budget, query timeout, queue depth limit,
   backpressure, priority (invoice commands, protected accounting capacity, capped reporting, capped sync,
   background notifications, cached search, low-priority import/export).
5. **Tenant partitioning:** per-tenant concurrency and rate limits, fair scheduling, tenant-aware queues, pool
   protection, workload isolation — not a DB per tenant.
6. **CQRS:** commands → write models → commit → events → read models → dashboards/reports; heavy reports off the write
   path; read-model lag must be visible/manageable.
7. **Workflow orchestration:** per-operation state machine, stepwise & recoverable, per-step timeout, controlled retry,
   idempotency, compensation only for reversible steps — never deleting committed financial documents; the
   coordinator must not become a new bottleneck.
8. **Stateless workers:** no sensitive in-memory state, scalable, idempotent, bounded concurrency.
9. **Cache/snapshots:** versioned, explicit invalidation, never cross-tenant, never the financial source of truth;
   final price/stock confirmed authoritatively.
10. **Priority scheduling:** Critical (final financial) > High (invoice/order) > Normal > Background (notifications,
    reports) > Low (export/bulk); bounded queues; one tenant can't starve others; controlled shedding under load;
    priority never bypasses financial ordering or required locks.

**Five golden rules:** No synchronous core chains · No shared-resource starvation · No cross-core DB ownership ·
No unbounded work · No false independence (real contention, e.g. last unit in stock, stays locked).
**First step (owner):** an architecture assessment — which cores are independent, which dependencies are necessary,
which create bottlenecks — before an implementation prompt.

---

## 9. Execution log

(Each phase appends: date · what changed · tests run · blocked · remaining gaps · owner decisions.)

### 5 Dec 2026 — Phase 0 baseline (repo evidence) + slice 1

**Baseline facts**

| Fact                                                                                                                                                                                                                              | Evidence                                                                                                       | Status                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Canonical registry has exactly 67 keys (2 sales models + 64 trades + `other`)                                                                                                                                                     | `packages/validation/src/schemas/industry-profiles.ts` `INDUSTRY_KEYS`; `docs/industries/INDUSTRY-REGISTRY.md` | PASS                                                                                                          |
| Each trade maps to one of 11 operators; teacher = `education` → `booking_services` (with barber, beautySalon, photography, laundry, wedding)                                                                                      | `INDUSTRY_OPERATOR`                                                                                            | PASS                                                                                                          |
| **No translator trade exists** — nearest is `consulting` (`production_project_land`)                                                                                                                                              | `INDUSTRY_KEYS`                                                                                                | NEEDS_OWNER_DECISION                                                                                          |
| Calendar already lives in the conversion-funnel card (chart \| funnel \| schedule), month/week/agenda, create/edit/reschedule/cancel/archive of operational events, server-merged items (events, appointments, deliveries, trips) | `dashboard/operational-calendar-panel.tsx`, `dashboard-view.tsx`                                               | PARTIAL (no day summary; opened on chart for every trade; events are operational types, not classes/sessions) |
| Appointments service with public HMAC tokens; public booking pages exist in the Public Experience hub (`showcases \| bookingPages \| links \| approvals`)                                                                         | `backend/src/services/crm/appointment.service.ts`, `public-experience-hub.tsx`, `public-experience.routes.ts`  | PARTIAL — public availability calendar (free/busy per day) not verified yet                                   |
| Onboarding, role model, checklist, contextual guide                                                                                                                                                                               | to inspect in Part B Phase 0                                                                                   | not yet examined                                                                                              |

**Slice 1 implemented** (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

- `isScheduleFirstIndustry(key)` — derived from operator `booking_services`, no second list (`industry-profiles.ts`, exported).
- Dashboard: for those trades the card opens on the calendar and sales wording becomes income (`incomeWording` in
  `dashboard-view.tsx`; keys `dashboard.totalIncome|incomeChartTitle|viewIncomeTrend|incomeTrend|noIncomeInPeriod` in fa/af/en).
- Calendar month/week: hover previews, tap pins a **day summary** («time — title» per item; free day says so);
  day button shows item count; keyboard focus previews; `aria-pressed`/`aria-live`.
- Tests: `schedule-first-industry.test.ts` (3), `operational-calendar-panel.test.tsx` (+2 → 7) — pass; validation/ui `tsc` 0; eslint 0; i18n 29/29.

**Next slices (ordered)**

1. Teacher class entity on the shared calendar: class = appointment (customer = student) with type private/group,
   attendance, completion, payment, recurrence, conflict warning — extend `appointment.service` (no new engine).
2. Public availability link (owner note 3): busy/free per day + visibility setting, via existing booking pages; requester
   info lands on the customer record (`/customers`).
3. ~~Translator decision~~ — **decided 5 Dec 2026: new trade `translation` (68th key)**, see below.

### 5 Dec 2026 — `translation` trade added (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

- Registry: `INDUSTRY_KEYS` (68), operator `booking_services` (→ calendar-first dashboard, income wording),
  profile `project_costing` + `timesheet_billing`, aliases fa/af/en, `businessType.translation` in 3 locales,
  `BUSINESS_TYPES`, showcase `serviceBooking`, public experience `appointmentFirst`, DNA consulting-family plan,
  no-shelf returns rule, docs family `professional_office`.
- Data: 5 translator pains (`67-industries-pains.data.mjs`), acceptance tests list (`coverage-data.mjs`).
- Regenerated: INDUSTRY-REGISTRY.md (68), industry-diff, sellable (68 registered, 0 sellable — evidence stale vs HEAD),
  competitor gap matrix, coverage table, pain matrix, `docs/industries/translation/*` (8 files).
- Count pins 67→68 in 12 tests and 2 generators. No DB constraint lists trade keys → no migration.
- Evidence: validation 1541/1544 (3 failures pre-existing from uncommitted endpoint-matrix work), ui industry suites
  199/199 after fix, backend HTTP composition + admin plane 74/74 (real `buildServer`, 68 trades), local-engine
  69/69. Real-PG journey shard 4: embedded initdb BLOCKED on this host → re-run on the owner's Docker
  `hisabche-qa-pg17` (127.0.0.1:5433, via `HISABCHE_TEST_PG_URL` + `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1`, isolated
  `qa_m5_*` DB per run): **`translation` journey PASS; whole shard 4: 20/20 PASS (33 s)**.
- Note: file names `*-67*` kept to avoid breaking references; their contents now say 68.

### 5 Dec 2026 — Slice 2: classes & sessions on the shared appointment core (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

**Found:** `/api/appointments` is gated on profile capability `resource_capacity|clinical_record`; `education` and
`translation` had neither → teachers/translators could not book at all (403). Calendar labelled every booking `'appointment'`.
Appointments had no status/reschedule endpoints; `staffEmployeeId` was mandatory (solo teacher has no employee row).
**Built (no new engine, no DDL):**

- Profiles: `education`, `translation` + `resource_capacity` (server gate opens; injection-checked: without it 4/4 red).
- Calendar names bookings «service — customer» (batched, workspace-scoped reads; failed read = error).
- `PATCH /api/appointments/:id/status` (confirmed|completed|cancelled|no_show; state guard inside the UPDATE, final
  states refuse → 409 `APPOINTMENT_TRANSITION_REFUSED`) and `PATCH /api/appointments/:id/reschedule`; audit on both.
- Solo bookings (`staffEmployeeId` optional): overlap → 409 `SCHEDULE_OVERLAP` warning; `allowOverlap: true` keeps
  both (group class). Staffed bookings keep the hard DB exclusion constraint (app check aligned to it: `status <> cancelled`).
- Hooks `useSetAppointmentStatus`, `useRescheduleAppointment`; calendar drawer for live bookings: held / no-show /
  cancel / reschedule; refused change shown via `apiErrorMessage` (`role=alert`), never swallowed. 5 keys × 3 locales.
- Offline matrix: both PATCH rows `online_required` (appointments are server-authoritative today).
  **Evidence:** real PG17 (Docker 5433): `appointment-conflict-02.pg` + journey shard 1 (holds `education`) 21/21; backend HTTP lifecycle (real `buildServer`) 5/5 + conflict SQL + step-A 15/15; calendar service 13/13;
  UI panel 9/9; UI industry/calendar suites 215/215; validation 1543/1544 (pre-existing `open-decisions`); tsc ×5 = 0; eslint 0.
  **Not yet:** "keep both" confirm button in the UI after a `SCHEDULE_OVERLAP`; class form (student, private/group,
  online link, fee, recurrence) in the drawer; attendance per student of a group; payment from the booking; public
  free/busy link; offline (outbox) booking.

4. Part B onboarding Phase 0; Part C architecture assessment (cores, sync chains, resource limits) as a read-only report.

### 5 Dec 2026 — Slice 3: book a class/session from the calendar (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

- Day summary → «ثبت کلاس یا جلسه در این روز» (only when the trade has `resource_capacity` and the person `invoice.create`).
- `BookingForm` (dashboard/booking-form.tsx): existing CustomerPicker (search + quick-create), ProductPicker, Jalali date,
  start/end (end ≤ start blocked), notes → `useCreateAppointment` (staff optional, `allowOverlap`); calendar refreshed via
  `CALENDAR_QUERY_ROOT` (new import-free key file, no hook cycle).
- `SCHEDULE_OVERLAP` → warning + «هر دو بماند» resend with `allowOverlap`; same choice for reschedule in the drawer (retry button).
- 12 `booking.*` keys × 3 locales (af uses «صنف» for class).
- Evidence: BookingForm 3/3, panel 11/11, UI guard suites 283/283, i18n 29/29, Dari 2/2, tsc api/ui 0, eslint 0.

### 5 Dec 2026 — Slice 4: public availability month + calendar correctness (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

**Found & fixed (reported first, §13):**

- `getPublicSlots` ignored errors of its rules / exceptions / bookings reads → a failed bookings read showed every hour
  free (double-booking risk); the service read collapsed a DB error into 404. Now each is a coded 500
  (injection-checked: guard removed → test red).
- Public slot window was unbounded → now ≤ 42 days, forwards only (`PUBLIC_SLOTS_MAX_DAYS`, Part C "no unbounded work").
- Dashboard month grid and the visitor date step were Gregorian for fa/af (Gregorian day numbers, browser-locale month
  title, native `<input type=date>`). New shared `monthGridDays` / `calendarForLanguage` (validation/calendar-day.ts;
  `scheduleCalendarFor` now delegates) → 19 Dey sits in Dey (2027-01-09 verified).
  **Built:** `PublicAvailabilityMonth` — visitor sees the month in their calendar with free-slot count per day, «پر» for
  full days, past days disabled, Saturday-first, headers derived from the grid; one slots read per month; the page opens
  on the first open day. Free time only — never other customers' names. 5 keys × 3 locales.
  **Evidence:** public slots HTTP 4/4; backend public/booking suites 76/76; month grid 3/3; visitor month 4/4;
  public-experience UI 3/3; panel 12/12; validation 1546/1547 (pre-existing `open-decisions`); capability CSV regenerated 8/8; tsc/eslint 0.

### 5 Dec 2026 — Slice 5: the visitor becomes a customer (`IMPLEMENTED_NOT_LIVE_VERIFIED` · migration PENDING HUMAN)

- Calendar names a public booking by the visitor's own name (`customer_snapshot`) until a customer is linked.
- **Migration** `docs/public-booking-customer-01-migration.sql` (+ `VERIFY-public-booking-customer-01.sql`):
  `link_public_booking_customer(workspace, appointment, actor)` — one function, row locked FOR UPDATE: exactly one
  active un-merged customer with the same phone (digits only, Persian/Arabic digits folded) → linked; none → created
  (`user_id` = who acted); several → `ambiguous` + candidates, nothing changed (§12). SECURITY DEFINER, no PUBLIC execute.
- Called after an approval (`decidePublicBooking`) and after an automatically confirmed visitor booking — never blocking
  them; `customerLink.outcome` returned (`unavailable` until the migration is applied). Approvals tab toasts the outcome.
- Evidence: real PG17 (Docker): migration applied twice + 7 scenarios 7/7 (created, linked w/ Persian digits, ambiguous,
  other workspace never used & cannot link, merged excluded, concurrent → one customer, VERIFY) — injection-checked
  (ambiguous branch removed → red). Service wiring 4/4; calendar 14/14; public UI 5/5; i18n 29/29.
- **Owner step:** run the migration, then the VERIFY file, in the Supabase SQL editor.

### 5 Dec 2026 — Slice 6: teacher/translator «at a glance» (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

- Calendar strip: today · next booking (time · «service — customer») · this week · cancelled/no-show — derived from the
  items on screen (no request); clock via the existing `useNow(60s)` (no render-time clock, no hydration drift).
- 5 `opsCalendar.glance*` keys × 3 locales. Evidence: panel 13/13, tsc 0, eslint 0.

### 5 Dec 2026 — Owner decisions

- Part C order: **posting completeness first** (stock/tax/ledger with the invoice).
- Public page contact: **WhatsApp/Telegram, opt-in per booking page**.

### 5 Dec 2026 — Slice 7: opt-in WhatsApp/Telegram on the public page (`IMPLEMENTED_NOT_LIVE_VERIFIED` · migration PENDING HUMAN)

- Migration `docs/booking-page-contact-01-migration.sql` (+ VERIFY): `booking_pages.contact_whatsapp` (digits 7–15) and
  `contact_telegram` (username 5–32) with CHECKs; NULL by default (no page starts showing a number).
- Schema normalises (Persian/Arabic digits folded, +/spaces/dashes dropped, @ removed); service writes the columns only
  when filled (page creation keeps working before the migration); public page returns `contact`.
- Owner: fields on the create form + `BookingPageContactEditor` (keyed per page) on the selected page.
- Visitor: «یا پیام بدهید:» → wa.me link prefilled with page name + chosen day/time; t.me link; `rel=noopener noreferrer nofollow`.
- Evidence: real PG (Docker) migration ×2 + CHECKs 3/3; schema 4/4; visitor UI 4/4; i18n 29/29; tsc/eslint 0.

### 5 Dec 2026 — Slice 8: posting completeness (Part C step chosen by owner) (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

- **Bug fixed (§13):** `bookToLedger` now books the tax the invoice froze (`tax_total`) like `create()` does —
  replayed/recovered invoices had their whole total in revenue. Pinned 2/2; red without the fix.
- `create()`: a ledger failure after the commit no longer answers 500 (which invited a duplicate sale); it returns the
  invoice with `postingStatus: 'pending'`; the builder says «فاکتور ثبت شد؛ سند حسابداری آن در صف است» (also for a
  failed tax step, which was previously silent).
- **Posting-recovery tick** (`workers/invoice-posting-recovery.worker.ts`, scheduler every 10 min, run-once per slot):
  sale/purchase, not cancelled/held, `document_status` null|draft, total > 0, settled 10 min, ≤ 7 days, ≤ 50 per pass →
  the same idempotent `postToLedger` as a replay, as the system actor (`SYSTEM_ACTOR` moved to `services/system-actor.ts`);
  a failure never stops the pass; skipped/not-postable named in `unresolved`; without J3's column it touches nothing.
- Evidence: recovery 5/5 (filters, tallies, continue-past-failure, 42703, system may act in own workspace / never in another);
  **real PG17 (Docker): two posters of one invoice → one 23505, one live journal entry; cancelled entry does not block 2/2**;
  invoice/ledger/accounting/scheduler suites 611/611 (59 files); full UI suite 3105 pass (2 skipped) after the fix below.
- Not covered: retrying a failed **tax** step automatically (applyTax needs the original request input) — it is now shown
  to the user and recorded as `tax_status='failed'`.
- Note: full UI run shows `design-token-existence` red on `--surface-default` in `invoice-items-grid.tsx` — that file is in
  the owner's pre-existing uncommitted changes, not this work.

### 5 Dec 2026 — Part B Phase 0 baseline (repo evidence)

| Spec stage         | What exists                                                                                                               | Evidence                                                                           | Status                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 0 Auth/resume      | onboarding store + server progress autosave (800 ms), resume, gating in `RequireAuth` (no-workspace, completed)           | `onboarding/containers/onboarding-container.tsx`, `app-shell/.../require-auth.tsx` | PASS (existing)                                                                                                               |
| 1 Welcome          | `WelcomeStep`                                                                                                             | onboarding-page.tsx:≈98                                                            | PARTIAL (no resume CTA check done here)                                                                                       |
| 2 Industry (67→68) | searchable list, fa/af/en synonyms from `INDUSTRY_PACKS`, primary trade, max 12                                           | onboarding-page.tsx `BusinessTypeStep`                                             | PARTIAL → ✅ now shows a one-line operator hint per trade                                                                     |
| 3 Role             | creator is always the workspace owner; staff join an existing workspace; `RoleOnboardingPanel` gives role guidance in-app | extended-ops/role-onboarding-panel.tsx                                             | NOT_APPLICABLE as a wizard step (recorded, not built)                                                                         |
| 4 Goals            | —                                                                                                                         | —                                                                                  | NOT_IMPLEMENTED (NEEDS_OWNER_DECISION on use)                                                                                 |
| 5 Industry setup   | generic operating questions (stock, branches, credit, POS, staff, appointments, packages, repairs) → DNA                  | operating-questions.tsx, operational-dna.ts                                        | PARTIAL (no teacher/translator-specific fields)                                                                               |
| 6 Preview          | summary rows + `CompositionPlanSummary` (capabilities the answers switch on)                                              | onboarding-page.tsx `CompleteStep`, composition-plan-summary.tsx                   | PARTIAL                                                                                                                       |
| 7 Workspace-first  | dashboard section order from profile/DNA; ✅ booking trades open on the calendar (slice 1)                                | dashboard-container.tsx                                                            | PARTIAL                                                                                                                       |
| 8 Checklist        | `FirstValueChecklist` from `firstValueSteps(dna)` (catalogue → party → booking → document)                                | first-value.ts                                                                     | PASS (existing) — ✅ booking step now also completes on a calendar booking                                                    |
| 9 Guidance         | in-app guide (spotlight, `data-guide` anchors, V67 guides)                                                                | docs/architecture/V67-GUIDES-DOCS.md                                               | PASS (existing); new anchors added: calendar-booking-form, calendar-glance, public-availability-month, public-booking-contact |

### 5 Dec 2026 — Part B slice 1 (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

- Industry step: each trade shows what its workspace is built around, from its operator (11 lines × 3 locales, category
  wording — no feature a trade lacks). `SearchableOption.hint` is optional; the currency list is unchanged.
- First-value checklist: «the booked job» completes on a delivered session **or** a calendar booking (window-limited).
- Evidence: onboarding/guard UI tests 110/110, i18n 29/29, tsc/eslint 0.

### 5 Dec 2026 — Part B slice 2 (superseded by the entry below)

- Owner decisions: booking trades create their first service at activation; goals reorder the first-value checklist.
- Done: name+price fields on the completion step (booking trades only), product created after activation (failure stated), keys x3, hook deps fixed. tsc 0.
- Open: `onboarding-one-screen.test.ts` red after this change (not yet diagnosed); product has no duration field (needs schema); goals step not started.

### 5 Dec 2026 — Part B slice 2 complete: first service + goals (`IMPLEMENTED_NOT_LIVE_VERIFIED`)

- First service (owner: create it): booking trades (operator `booking_services` or «takes appointments» = yes) type name +
  price on the completion step; a `service` product is created after activation (never instead of it); a refusal or an
  unreadable price is stated. Price parsing reuses `toLatinDigits`; junk is refused, not read as 0.
  The `onboarding-one-screen` guard caught Persian characters in code — fixed with code points.
  The booking-contact schema's own digit folder was replaced by the shared `toLatinDigits` (one implementation).
- Goals (owner: order the checklist): chips on the completion step, offered from `firstValueSteps(inferredDna)` only;
  saved in `onboarding_progress.answers.goals` (additive optional, no migration); dashboard checklist =
  `orderByGoals(steps, goals)` — ordering only, never adds or hides. Ids in `first-value-ids.ts` (no cycle).
- Evidence: validation goals 4/4 (+ related 38/38 total); onboarding/dashboard/guide UI 132/132; i18n 29/29; tsc 0; eslint 0 new.
- Not done: default session **length** (products have no duration field — needs a schema change);
  live browser walk-through of the wizard.

### 5 Dec 2026 — Session length end-to-end (`IMPLEMENTED_NOT_LIVE_VERIFIED` · migration PENDING HUMAN)

- **Migration** `docs/product-session-length-01-migration.sql` (+ VERIFY): `products.session_duration_min` int NULL, CHECK 5–1440;
  existing products stay NULL (no guessed backfill). Real PG17 (Docker): applied twice, range enforced 3/3.
- Contract: `productSchema.sessionDurationMin` (int 5–1440, nullish) — web, local engine and its outbox all carry it.
- Backend: create/update write the column only when stated (works before the migration); goods refused
  (`SESSION_LENGTH_ONLY_FOR_SERVICES`); range refused in the service (`SESSION_LENGTH_OUT_OF_RANGE`) because
  **the products POST route casts its body with no schema (existing gap, reported)**; missing column → named error;
  `GET /products/:id` returns `sessionDurationMin` via a separate read that treats a missing column as «not stated».
  HTTP 4/4 (stored, read back, changed, cleared, goods/range refused, absent stays absent); product suites 153/153.
- UI: add-product modal field (services/packages); product page `ProductSessionLengthPanel` (edit/clear);
  onboarding first service asks name · price · length; calendar booking form ends at start + length unless the end
  is typed (4/4); public booking-page service defaults its slot length from the service unless typed.
  One parser `lib/session-minutes.ts` (2/2). Keys × 3 locales.
- Limitation: offline (local SQLite has no column) the booking form does not pre-fill the end — the length still
  syncs to the server through the outbox.

### 5 Dec 2026 — phases 1–11 (owner: «all of them, no stopping»)

1. POST/PATCH /api/products parse the shared schema (400 VALIDATION_ERROR with fields). HTTP 7/7, product routes 108/108.
2. Browser check: done through the local journey (no live account): `grocery`, `education`, `translation` passed.
3. Teacher class: `docs/class-sessions-01-migration.sql` (class kind, link, weekly series, capacity, `appointment_participants`,
   `create_class_sessions`); attendance per student, «present» invoices once (key `class-attendance-<participant>`).
4. Translator: `docs/translation-projects-01-migration.sql` (languages, deliveries, private bucket, download claim);
   jobs panel; project due days on the calendar (`project_deadline`).
5. Offline bookings: app-bridge v44 (`appointments` table, `product.session_duration_min`), local routes, sync push/pull,
   `docs/appointments-sync-01-migration.sql`; found and fixed: local product create never stored `offering_type`.
6. Part C: after-sale job, tax retry (found: `tax_status` had no column — `docs/invoice-tax-status-01-migration.sql`),
   per-workspace heavy budget, public audit (sitemap capped). Read models not built (no measurement).
7. `docs/product/INDUSTRY-REQUIREMENTS-MATRIX.md` (generated, 68 rows).
8. Industry home for all 68 (`industry-home.ts`), jobs panel for translation/consulting/photography/printing.
9. `docs/registry/EVIDENCE-LEDGER.md` (generated, 1282 endpoints, 0 unexplained guards).
10. Onboarding workspace preview + `docs/product/ONBOARDING-COVERAGE-MATRIX.md` (68/68 findable in three languages).
11. Journey extended (home strip, 360 px, job created); `docs/product/EVIDENCE-SCORE-2026-12-05.md` = 68/100.
