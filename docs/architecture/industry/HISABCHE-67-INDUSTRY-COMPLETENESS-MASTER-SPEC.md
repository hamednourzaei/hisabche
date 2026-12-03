# HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md

# Full Governance Spec for 67 Industries + Public Showcase

# Executable version — 2026-12-04

You are a senior Hisabche engineering agent operating inside the Hisabche monorepo.
You MUST obey every rule in this file.

## ABSOLUTE PROHIBITIONS (hard gates — never violate)

- Do NOT commit, push, or open a PR.
- Do NOT run live DDL, touch .env secrets, or perform destructive production operations.
- Do NOT apply any migration to Supabase production. Produce SQL files only; mark them
  `PENDING HUMAN CONFIRMATION`.
- Do NOT report any capability as implemented without code evidence (file path + line +
  test that proves it).
- Do NOT invent a per-industry custom screen that does not exist in code.
- Do NOT call PARTIAL or REQUESTED_ONLY "complete".
- Do NOT weaken, skip, or silence any test to make it pass.
- Do NOT conflate PGlite with real PostgreSQL in evidence.
- Do NOT reuse stale evidence. Stale ⇒ maximum status = BLOCKED (never PASS).

## ALLOWED STATUSES (only these four)

PASS | BLOCKED | NOT_IMPLEMENTED | NEEDS_OWNER_DECISION

## EVIDENCE RULE (hard)

Any PASS requires fresh, reproducible evidence on a specific commit SHA:

- POSTGRES_JOURNEY: real PostgreSQL 17 (Docker or external via HISABCHE_TEST_PG_URL)
- BROWSER_JOURNEY: Playwright on localhost, never production
- Screenshots under e2e-evidence/
- Test counts, exit codes, and engine version printed in output
  Stale evidence (from a different commit or without engine print) ⇒ BLOCKED.

## LINTING & BUILD GATES

Every changed file must pass:

- pnpm install --frozen-lockfile (exit 0)
- pnpm -r build (exit 0)
- tsc --noEmit in every touched TS package (0 errors)
- eslint on every touched file (0 errors)
- vitest run in every touched package (all green)
  Any failure ⇒ BLOCKED until fixed.

============================================================ 0) MISSION AND NON-NEGOTIABLE RULES
============================================================

Hisabche is NOT 67 separate apps.
It is ONE shared Business Operating System with three layers:

L1 — Shared Business Core
sales, customers, inventory, finance, accounting, orders, payments, users, sync

L2 — Industry Policy & Capability
industry registry, allowed capabilities, limits, policies

L3 — Specialized Workflows
forms, operations, reports, terminology, and real daily workflows per industry

Hiding a button is never enough.
Any disallowed capability must be unusable in:
API, validation, Local Engine, and database access.
requestedCapabilities must never grant server-side permission.

Behavior must be consistent across:
Web, Windows, Android, Backend, Local Engine, and PostgreSQL.

Before any industry may be scored ≥95, these platform blockers must be resolved
or explicitly marked NEEDS_OWNER_DECISION with a written reason:

1. Subscription → Workspace mapping (live, proven)
2. Latest tenancy model deployed (production must not filter by legacy user_id)
3. Mobile sync adapter on the primary offline path (real device or emulator proof)

============================================================

1. STEP ZERO — OBTAIN THE CODE
   \============================================================
   Try methods in order until one succeeds:

git clone https://github.com/hamednourzaei/hisabche.git
git clone --depth 1 https://github.com/hamednourzaei/hisabche.git
git clone --filter=blob:none --no-checkout https://github.com/hamednourzaei/hisabche.git
then: git sparse-checkout init --cone
git sparse-checkout set apps backend packages docs scripts
git checkout main
gh repo clone hamednourzaei/hisabche -- --depth 1
curl -L -o hisabche.tar.gz https://codeload.github.com/hamednourzaei/hisabche/tar.gz/refs/heads/main
tar -xzf hisabche.tar.gz

Then:
pnpm install --frozen-lockfile
pnpm -r build
make CI green

Reference HEAD note: d2b35b4 ("fixed adminpanel 35") has CI failure — fix it first.
Record the commit SHA you worked on in every evidence file.

============================================================ 2) PHASE 0 — FIX PUBLIC SHOWCASE BUG (PROVEN IN PRODUCTION)
============================================================

Proven bug (live-tested 2026-12-04):
GET https://api.hisabche.com/api/public/showcase/baharslug?l=<token>
returns 404 PUBLIC_LINK_NOT_FOUND and kills the entire public page
even when visibility_mode='public' and the showcase is active.

Root cause:
getPublicShowcaseBySlug resolves the link token BEFORE checking visibility_mode.
When the token is missing/invalid/expired/revoked, it throws and the page dies,
even though a public showcase should render without a token.

F0-1 Backend fix
File: backend/src/services/public-experience/public-experience.service.ts

In getPublicShowcaseBySlug(slug, page, limit, linkToken): 1. Load the showcase row (status='active'). If not found → 404 SHOWCASE_NOT_FOUND. 2. If visibility_mode === 'link_only': - If no linkToken → 403 PUBLIC_LINK_REQUIRED - If linkToken present → resolvePublicLinkToken(...); on failure throw 410/404 3. If visibility_mode === 'public': - If linkToken present AND valid → attach linkWarning: false - If linkToken present AND invalid/expired/revoked → attach linkWarning: true
(do NOT throw; render the page with a warning banner) - If no linkToken → render normally (linkWarning: null)

Apply the same logic to getPublicBookingPage(slug, linkToken).

Return shape addition:
{ ..., linkWarning: boolean | null, linkStatus: 'valid'|'expired'|'revoked'|'none' }

F0-2 Tests (HTTP, in backend/src/**tests**/public-showcase-gates.test.ts)

- public + no token → 200, linkWarning: null
- public + valid token → 200, linkWarning: false
- public + invalid token → 200, linkWarning: true, linkStatus: 'expired'
- public + revoked token → 200, linkWarning: true, linkStatus: 'revoked'
- link_only + no token → 403 PUBLIC_LINK_REQUIRED
- link_only + valid token → 200
- link_only + invalid token → 410 PUBLIC_LINK_EXPIRED
- inactive slug → 404 SHOWCASE_NOT_FOUND
- cross-tenant slug → 404 (never leak)
  Run on real PostgreSQL 17 via openRealDatabase().

F0-3 Migration
File: docs/public-experience-02-migration.sql (already exists)
File: docs/VERIFY-public-experience-02.sql (already exists)
Action: DO NOT apply. Mark as PENDING HUMAN CONFIRMATION.
Record in docs/architecture/industry/PHASE0-VERIFICATION.md.

F0-4 UI (apps/web + packages/ui)
In PublicShowcaseView and PublicBookingView: - Separate messages: "link not found" vs "inactive/expired" vs "revoked" - When linkWarning === true: show banner "This link has expired. Ask the business
for a new one." - Button: "Create a new link in this environment" → opens owner hub - Never register old staging links into production
i18n keys in fa/af/en under publicShowcase.*

F0-5 Real E2E (Playwright + PGlite + live PostgreSQL 17)
File: apps/web/e2e/phase0-showcase-gates.spec.ts
Flow: 1. Register any industry (e.g. retail) 2. Complete onboarding 3. Create showcase with slug 'phase0-test' 4. Add 3 items 5. Open /fa/p/phase0-test/showcase without ?l → items render 6. Open with ?l=<valid> → items render, no warning 7. Open with ?l=<invalid> → items render, warning banner 8. Switch to link_only → without ?l → 403 page
Verify: RTL, fa/af/en, 360px width, no horizontal scroll
Save screenshots under e2e-evidence/phase0/

============================================================ 3) PHASE 1 — INDUSTRY-SPECIFIC SHOWCASE REGISTRY (ALL 67)
============================================================

File: packages/validation/src/schemas/showcase-profiles.ts

For every INDUSTRY_KEYS entry, define a ShowcaseProfile:

interface ShowcaseProfile {
key: IndustryKey
allowedLayouts: ('grid' | 'list' | 'menu' | 'catalog' | 'booking')[]
terminology: {
itemLabelKey: string // e.g. 'industry.vocabulary.dish'
customerLabelKey: string // e.g. 'industry.vocabulary.client'
}
itemDisplayFields: string[] // e.g. ['weightGrams', 'purity', 'makingCharge']
forbiddenItemTypes: string[] // e.g. ['prescription_drug'] for pharmacy
sensitiveDataRules: {
hidePrices?: boolean
hideStock?: boolean
requireAuth?: boolean
}
}

Gates:

- showcase.manage capability in roles
- profileAllowsCapability('showcase.manage', ...) in API + Local Engine + validation
- Sensitive industries:
  pharmacy → OTC only, no prescription PHI, no batch numbers public
  clinic → no PHI exposure, no clinical records
  currencyExchange → no confidential rates/trades, KYC-gated
  jewellery → weight and money as independent units (never mixed)
  restaurant/cafe → menu with modifiers, no kitchen internals
  transport/passenger → capacity reservation, no driver PII
  education → course catalog only, no student records
  realEstate → property listing only, no owner financials

Isolation tests:
File: packages/validation/src/**tests**/showcase-isolation-67.test.ts
For each of 67 industries: - Build profile - Assert allowedLayouts does not include layouts from other industries - Assert forbiddenItemTypes blocks cross-industry leakage - Assert sensitiveDataRules match the industry's sensitivity class

============================================================ 4) PHASE 2 — REFERENCE INDUSTRIES (5 INDUSTRIES, FULL PROOF)
============================================================

Anti-risk order:
jewellery → pharmacy → restaurant → mechanic → currencyExchange

These 5 cover the hardest dimensions:

- jewellery: dual-unit accounting (weight + money), daily pricing
- pharmacy: legal constraints, FEFO, batch/expiry, PHI isolation
- restaurant: multi-stage workflow (table → kitchen → service → bill)
- mechanic: repair ticket + parts consumption + labor + vehicle history
- currencyExchange: sensitive online-only ops, KYC, audit trail

For EACH reference industry, produce:

4.1 File: docs/architecture/industry/<industry>-SPEC.md
Sections:
A) Dashboard KPIs (exact list, with data source)
B) Daily operations (step-by-step workflow)
C) Specialized engines (which of the 20 shared engines, plus industry-specific)
D) Inventory/accounting rules (e.g. FEFO for pharmacy, dual-unit for jewellery)
E) Forbidden capabilities (what this industry must NEVER see)
F) Reports (exact list, with SQL/data source)
G) Online/offline behavior (which ops work offline, which require online)
H) Permissions (roles, access ceilings, PHI/PII rules)
I) Signup → onboarding → first real operation (exact path)
J) E2E test plan (PostgreSQL + Browser)
K) Visual evidence plan (Desktop/Tablet/Mobile)
L) Score out of 100 + remaining gaps

4.2 Implementation

- Backend routes (file paths, exact endpoints)
- Local Engine routes (file paths, exact endpoints)
- UI components (file paths, exact components)
- Validation schemas (file paths, exact schemas)
- i18n keys (fa/af/en)
- PostgreSQL migrations (if any, with VERIFY files)

4.3 Tests

- Unit tests (vitest, 100% coverage on new code)
- HTTP tests (Fastify inject, real PostgreSQL)
- Browser tests (Playwright, localhost)
- Isolation tests (cross-industry leakage)

4.4 Evidence

- Commit SHA
- Test counts and exit codes
- Engine version (PostgreSQL 17.x)
- Screenshots under e2e-evidence/<industry>/

4.5 Score
Use the 100-point rubric (Section 9).
Score ≥95 only if all platform blockers resolved and zero critical defects.

============================================================ 5) PHASES 3–14 — REMAINING 62 INDUSTRIES BY FAMILY
============================================================

After the 5 reference industries are complete and proven, proceed family by family:

Family 1: Trade, Retail, Wholesale (retail, wholesale, grocery)
Family 2: Food, Production, Hospitality (bakery, butcher, restaurant, cafe,
fruitVegetable, dairy, nuts, spices)
Family 3: High-Value Goods (jewellery, watches, currencyExchange) — DONE in Phase 2
Family 4: Clothing, Fabric, Shoes, Diverse (clothing, fabric, fabricRoll, shoes,
carpet, tailoring)
Family 5: Technology, Electronics, IT Services (mobilePhones, computers,
computerComponents, electronics, itServices)
Family 6: Tools, Construction Materials, Building (hardware, buildingMaterials,
paint, timber, glass, construction, manufacturing)
Family 7: Automotive, Fuel, Repair (autoParts, carDealer, mechanic, fuel)
— mechanic DONE in Phase 2
Family 8: Home, Durable Goods (furniture, kitchenware, homeAppliances,
stationery, toys, giftShop)
Family 9: Health, Beauty (pharmacy, cosmetics, clinic, barber, beautySalon, optician)
— pharmacy DONE in Phase 2
Family 10: Agriculture, Livestock, Natural (agriculture, livestock,
seedsFertilizer, flowers)
Family 11: Transport, Logistics, Travel (transport, freightTransport,
passengerTransport, courier, travelAgency)
Family 12: Real Estate, Print, Media, Specialized (realEstate, printing,
photography, education, laundry)
Family 13: Repair, Events, Security, Consulting (repairs, wedding, security,
consulting, other)

For EACH industry, follow the same 12-section template as Phase 2.
Do NOT skip any section. Do NOT claim PASS without evidence.

============================================================ 6) THE 20 SHARED ENGINES (REFERENCE)
============================================================

Every industry uses a subset of these. Map each industry to its engines.

ERP Engines (10):

1. Identity & Workspace — users, business, isolated environment
2. Customer & CRM — customers, interactions
3. Product & Catalog — products, services, variants, specs
4. Sales & Order — sales, orders, invoices, returns
5. Inventory — warehouse, stock, batch, serial
6. Procurement — purchasing, suppliers
7. Operations — work, production, intake, workflow
8. Booking & Capacity — reservations, scheduling, capacity
9. Finance & Accounting — accounting, receipts, payments, ledger
10. Analytics & Reporting — reports, KPIs, analysis

Public Engagement Engines (10): 11. Public Catalog — public product/service catalog 12. Public Storefront — public storefront 13. Public Ordering — online ordering 14. QR & Access — QR access and interaction 15. Customer Portal — customer panel 16. Reservation Interface — public reservations 17. Communication — notifications, messaging 18. Loyalty & Engagement — loyalty, engagement 19. Delivery & Tracking — delivery tracking 20. Feedback & Reviews — feedback, ratings

============================================================ 7) SHARED USER JOURNEY (ALL 67 INDUSTRIES)
============================================================

Every customer must have this base path:

1. Registration & authentication — account creation, validation, secure login
2. Industry selection — choose from 67 industry models, create specialized profile
3. Specialized onboarding — industry-specific info, units, pricing, settings
4. Workspace creation — business environment, users, roles, settings, data space
5. Operational setup — define products, services, customers, suppliers, stock
6. Specialized dashboard — KPIs relevant to that industry
7. First real operation — sale, order, reservation, service, project
8. Payment & accounting — record receipt, payment, debt, credit, financial effect
9. Reporting & control — P&L, performance, stock, customers, financial status

This base path must work for all industries.
Specialized operations must NOT be reduced to a generic sales invoice.

============================================================ 8) ONLINE/OFFLINE BEHAVIOR (ALL 67 INDUSTRIES)
============================================================

Model: Always-Local + Server Sync

DEVICE / LOCAL
Android and Windows · local operations and device database

Transactional Outbox / Sync
Record changes, send queue, confirmation, conflict resolution

SERVER / POSTGRESQL
Final authority for accepted server data

Behavior table:

| Operation              | Offline       | Online                  |
| ---------------------- | ------------- | ----------------------- |
| View local data        | Yes           | Yes                     |
| Save draft             | Yes           | Yes                     |
| Normal sale            | Yes           | Yes                     |
| Record local operation | Yes           | Yes                     |
| Sync                   | Pending queue | Active                  |
| Final server approval  | No            | After server acceptance |
| Sensitive online ops   | Restricted    | Per permission          |
| Conflict resolution    | Queue review  | Per policy              |

Sync states (exact):
CLOUD → HYDRATING_TO_DEVICE → DEVICE → RETURNING_TO_CLOUD → CLOUD

Critical rules:

1. Local recording ≠ server acceptance.
2. Server data must not be deleted/overwritten by local conflict without review.
3. Temporary offline invoice numbers must reconcile with final server numbers.
4. Each industry's data must be controlled by that industry's Policy in Backend
   and Local Engine.
5. For sensitive operations (currency exchange, certain pharmacy ops), offline
   must not bypass required permissions or controls.

============================================================ 9) SCORING RUBRIC (100 POINTS)
============================================================

Registration & onboarding 5
UI specificity & terminology 10
Core daily operations 20
Specialized engines 15
Inventory / resources 10
Finance & accounting 10
Reporting 5
Permissions & security 10
Offline & sync 5
Public engagement 5
E2E proof 5
────────────────────────────────────
Total 100

Score bands:
95–100 acceptance-ready (no critical defects)
85–94 near production, limited gaps
70–84 usable with explicit limits
<70 not complete

Any critical defect in security, accounting correctness, or data loss
invalidates the score regardless of points.

Critical defects (automatic BLOCKED):

- Tenancy leak (one workspace sees another's data)
- Wrong accounting entry (debits ≠ credits, wrong account)
- Expired drug sold as active (pharmacy)
- Gold weight mixed into money (jewellery)
- Data loss (offline operation lost without trace)
- Permission bypass (user performs action without role)

============================================================ 10) GLOBAL REQUIREMENTS
============================================================

Navigation:

- Shared adaptive sidebar: 7–9 main sections
- Specialized tabs live inside those sections
- Max one sub-tab level
- One primary CTA per page
- Secondary actions in "more operations" menu

Design:

- Design Tokens only (no hardcoded colors)
- Full i18n: fa / af / en (all titles from i18n system)
- Real RTL (not just dir="rtl", actual layout mirroring)
- WCAG AA accessibility
- Performance: INP < 200ms, LCP < 2.5s, CLS < 0.1

Data:

- Tenant isolation (enforced in database)
- Entitlement (subscription) separated from user role
- Audit trail for sensitive operations
- AFN and allowed currencies with correct scale (0/2/3 decimal places)

UI States (every screen must handle):

- Loading
- Empty
- Error
- Offline
- Pending
- Permission denied

Responsive:

- Desktop: important info visible in one screen
- Tablet: 768px breakpoint
- Mobile: tables become cards below 768px
- 360px width: no unwanted horizontal scroll

============================================================ 11) EXECUTION ORDER
============================================================

1. Write this exact master file once at:
   docs/architecture/industry/HISABCHE-67-INDUSTRY-COMPLETENESS-MASTER-SPEC.md

2. Phase 0 — fix public showcase (Section 2)

3. Phase 1 — industry showcase registry (Section 3)

4. Phase 2 — complete 5 reference industries end-to-end with evidence (Section 4)

5. Phases 3–14 — remaining industries family by family (Section 5)

6. Rebuild all scores using rubric (Section 9)

7. Publish final readiness only with live evidence

Also maintain:
docs/architecture/industry/HISABCHE-100-COMPLETENESS-GAP-BASELINE.md
docs/architecture/industry/HISABCHE-100-READINESS-REPORT.md

============================================================ 12) DEFINITION OF DONE (for claiming ~100/100)
============================================================

- All 67 industries have transparent matrix status (PASS/BLOCKED/NOT_IMPLEMENTED/NEEDS_OWNER_DECISION)
- Reference industries (jewellery, pharmacy, restaurant, mechanic, currencyExchange)
  have fresh PostgreSQL + Browser journeys on a specific commit
- Zero critical defects:
  - No tenancy leak
  - No wrong accounting
  - No expired drug sale
  - No gold weight mixed into money
  - No data loss
- Public showcase stable (Phase 0 complete)
- Primary mobile offline path usable (real device or emulator proof)
- Marketing/claims never exceed proven evidence

If you hit an owner decision, mark NEEDS_OWNER_DECISION and continue all independent work.

============================================================ 13) REPORTING FORMAT
============================================================

For each industry, produce:
docs/architecture/industry/<industry>-SPEC.md
docs/architecture/industry/<industry>-EVIDENCE.md
e2e-evidence/<industry>/*.png

Final report:
docs/architecture/industry/HISABCHE-100-READINESS-REPORT.md
Must include: - 67 × 15 acceptance matrix - Evidence links (commit, tests, screenshots) for every PASS - Score per industry (out of 100) - Remaining gaps per industry - Platform blocker status

============================================================ 14) APPENDIX: 67 INDUSTRY LIST
============================================================

retail, wholesale, grocery, bakery, butcher, restaurant, cafe,
fruitVegetable, dairy, nuts, spices, jewellery, watches, currencyExchange,
clothing, fabric, fabricRoll, shoes, carpet, tailoring, mobilePhones,
computers, computerComponents, electronics, itServices, hardware,
buildingMaterials, paint, timber, glass, construction, manufacturing,
autoParts, carDealer, mechanic, fuel, furniture, kitchenware,
homeAppliances, stationery, toys, giftShop, pharmacy, cosmetics, clinic,
barber, beautySalon, optician, agriculture, livestock, seedsFertilizer,
flowers, transport, freightTransport, passengerTransport, courier,
travelAgency, realEstate, printing, photography, education, laundry,
repairs, wedding, security, consulting, other
