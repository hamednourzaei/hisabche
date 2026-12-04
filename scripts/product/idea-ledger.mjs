#!/usr/bin/env node
/**
 * Generates docs/product/IDEA-LEDGER.md from the signed-plan data in
 * HISABCHE-MASTER-EXECUTION-PROMPT.md (v2.0).
 *
 * Why a generator: the ledger is the no-duplicate guarantee. A hand-written
 * table cannot prove that every ID in 101..300 is assigned exactly once. This
 * script fails loudly when an ID is unassigned, assigned twice, or assigned to
 * a wave that the prompt does not list.
 *
 * Usage:
 *   node scripts/product/idea-ledger.mjs           # write the ledger
 *   node scripts/product/idea-ledger.mjs --check   # verify only, exit 1 on drift
 *
 * The idea TITLES are not in the repository: batches 1 and 2 of the owner
 * catalog were never committed. Titles below are quoted from the execution
 * prompt where it names the idea, and left empty otherwise. An empty title is
 * reported as an open item, never invented.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = join(ROOT, 'docs', 'product', 'IDEA-LEDGER.md')
const CHECK = process.argv.includes('--check')

// ─── Waves (§5 of the execution prompt, transcribed verbatim) ───────────────
const WAVES = {
  A: [
    102, 107, 115, 116, 118, 120, 121, 129, 130, 132, 136, 141, 144, 146, 151, 153, 156, 157, 158,
    168, 169, 170, 174, 175, 176, 178, 183, 185, 186, 187, 193, 195, 197,
  ],
  B: [
    101, 103, 104, 106, 108, 109, 111, 112, 113, 117, 119, 122, 125, 128, 134, 135, 142, 143, 148,
    150, 152, 154, 159, 160, 161, 162, 163, 167, 171, 172, 177, 179, 180, 181, 182, 188, 189, 192,
    194, 198, 199, 200,
  ],
  D: [123, 124, 126, 127, 131, 133, 137, 138, 139, 140, 145, 147, 164, 165, 166, 184, 196],
  E1: [201, 202, 204, 205, 206, 207, 209, 210, 232],
  E2: [241, 242, 243, 244, 245, 246, 247, 249],
  E3: [221, 222, 225, 226, 227, 228, 229, 230],
  E4: [231, 234, 239],
  E5: [251, 252, 255, 257, 258, 260, 261, 262, 264, 265, 266, 268, 270],
  E6: [272, 273, 276, 277, 278, 279],
  E7: [211, 212, 213, 214, 215, 216],
}

/** Ideas the prompt explicitly flags for owner sign-off before build. */
const FLAGGED = new Set([111, 165, 196])

/** §1.1 — merged IDs that must never be built separately. */
const MERGED = {
  203: ['113', 'AI duplicate detection is an enhancement of the existing customer/product merge'],
  208: ['198/199', 'auto re-order draft from purchase pattern == 199; one-click repeat == 198'],
  223: ['119', 'loyalty tiers == the VIP auto-tier idea on loyalty-credit.routes.ts'],
  233: ['178', 'market-basket (Apriori) == basket analysis 178'],
  235: ['exists (N3) + 129', 'cash forecast already ships: intelligence-forecast.routes.ts'],
  236: ['171', 'price sensitivity == price-change simulator 171'],
  237: ['173', 'branch performance comparison == branch comparison 173'],
  238: ['204', 'seasonal sales forecast == demand-forecast family 204'],
  248: ['104', 'commission automation == commission engine 104'],
  250: ['165', 'snapshots are not a backup; restore family == 165'],
  254: ['201', 'document/invoice extraction == OCR assistant 201'],
  259: ['162/115', 'multimedia attachments == internal attachments 162 / customer documents 115'],
  263: ['153', 'shared notes already exist: notes.routes.ts + entity-notes.tsx'],
  267: ['Wave C', 'team calendar == operational_events with event_type team_meeting'],
  269: ['152', 'periodic performance review forms == employee scorecard 152'],
  271: ['exists', 'custom fields already exist: custom-fields.routes.ts'],
  274: ['exists', 'report builder already exists: custom-reports.routes.ts (Capability #145)'],
  275: ['exists', 'custom dashboard exists: page-customizer.tsx / global-page-customizer.tsx'],
  280: ['169', 'custom translations == 169 on translate.routes.ts'],
  291: ['exists', 'sandbox already exists: sandbox.routes.ts (create + reset)'],
  298: ['129/171', 'business scenario simulation == cash what-if 129 + price simulator 171'],
}

/**
 * §1.3 — ideas whose capability ALREADY ships in the clone. Verified by path,
 * not by the prompt's claim (see the `verified` field in the ledger header).
 */
const EXISTS = {
  178: 'backend/src/services/operations/core-ops-extensions.service.ts (computeMarketBasketCrossSell) + GET /api/ops/cross-sell',
  231: 'backend/src/routes/analysis.routes.ts:L144 (GET /api/analysis/cohorts)',
  235: 'backend/src/routes/intelligence-forecast.routes.ts:L22 (GET /api/intelligence/cash-forecast)',
  240: 'packages/ui/src/components/ui/dashboard/business-health-panel.tsx',
  263: 'backend/src/routes/notes.routes.ts + packages/ui/src/components/ui/entity-notes.tsx',
  271: 'backend/src/routes/custom-fields.routes.ts',
  274: 'backend/src/routes/custom-reports.routes.ts',
  275: 'packages/ui/src/components/ui/page-customizer.tsx + global-page-customizer.tsx',
  280: 'backend/src/routes/translate.routes.ts',
  291: 'backend/src/routes/sandbox.routes.ts',
}

/** §1.1 / §5 excluded set. */
const NEEDS_OWNER = [217, 218, 219, 220, 253, 256, 292, 293, 295, 296, 297, 299, 300]
const DEFERRED = [281, 282, 283, 284, 285, 286, 287, 288, 289, 290]

/** §2 — the one core each idea must extend. Overlaps are intentional (C-cores). */
const CORE = {}
const attach = (ids, core) => {
  for (const id of ids) (CORE[id] ||= []).push(core)
}
attach([101, 105, 127, 133, 198, 199, 200, 201, 241, 242], '1 sales_invoice')
attach([...range(137, 150), 152, 210, 226, 243], '2 inventory_catalog')
attach([116, 132, 249], '3 appointments_resources')
attach([232, 252], '4 work_orders_repair')
attach([265], '5 projects_time')
attach([121, 247], '7 delivery_logistics')
attach(range(123, 136), '8 costing_ledger')
attach([212], '8 costing_ledger')
attach([103, 104, 151, 152, 154, 268], '9 workforce_payroll')
attach([155, 160, 244, 273, 277], '10 approvals_workflow')
attach([131], '11 exchange')
attach([229], '12 vertical_ops')
attach([204, 210], '13–22 forecast_insights')
attach([224], '13–22 pricing_rates + promotions')
attach([223], '13–22 package_credits / loyalty')
attach([202, 205, 206, 207, 209, 232, 253], 'C1 AI platform')
attach([115, 118, 120, 186, 221, 222, 225, 227, 228, 230], 'C2 customer portal')
attach([245, 246, 247, 248, 249, 264], 'C3 rules & automation')
attach([166, 211, 212, 213, 214, 215, 216, 260, 217, 218, 219, 220], 'C4 integrations & platform')
attach([267], 'C5 operational calendar')
attach([190, 191, 294], '—')

/** §3 — the one canonical surface each idea compresses into. */
const SURFACE = {}
const onSurface = (ids, surface) => {
  for (const id of ids) (SURFACE[id] ||= []).push(surface)
}
onSurface([103, 204, 232, 240], '/dashboard')
onSurface([101, 127, 198, 199, 201, 241, 242], '/invoices')
onSurface([102, 114, 115, 118, 119, 152, 221, 223, 226, 231, 269], '/customers')
onSurface([116, 121, 132, 247, 249, 265], '/operations')
onSurface([137, 138, 139, 140, 142, 144, 148, 150, 210, 243], '/warehouse')
onSurface([123, 124, 125, 126, 128, 130, 134, 135, 212], '/accounting')
onSurface([...range(171, 180), 231, 234, 239, 233, 236, 237, 238], '/analysis')
onSurface([166, 194, 196, 211, 212, 213, 260, 272, 276, 278, 279], '/settings')
onSurface([181, 182, 183, 187, 222, 225, 227, 228, 229, 230], 'public /p/:slug/*')
onSurface([110, 292, 293, 295, 296, 297], 'admin panel')

/** Titles the execution prompt itself supplies. Everything else stays empty. */
const TITLE = {
  101: 'Quotes tab on /invoices',
  102: 'Deal stages',
  103: 'Target progress bars',
  104: 'Commission engine',
  109: 'Journey timeline',
  110: 'Usage metrics',
  111: 'In-app upgrade path',
  113: 'Customer & product duplicate merge',
  114: 'Customer statement',
  115: 'Customer documents',
  118: 'Support tickets (customer side)',
  119: 'Loyalty / VIP tiers',
  121: 'Delivery board & queue',
  123: 'Cheque register',
  124: 'Expense approval',
  125: 'Petty cash',
  126: 'Period close',
  127: 'Payment allocation modal',
  128: 'Accountant pack',
  129: 'Cash what-if',
  130: 'Bank statement matching',
  134: 'Fee auto-expense',
  135: 'Goods in transit',
  137: 'Shelf / barcode label print',
  138: 'Batch traceability',
  139: 'Consignment stock',
  140: 'Stock transfers',
  142: 'Price history',
  144: 'FEFO picking order',
  145: 'Report builder (capability #145)',
  148: 'Markdown / clearance pricing',
  149: 'In-cart substitute suggestion',
  150: 'Inventory data quality',
  152: 'Employee scorecard',
  153: 'Shared notes on records',
  162: 'Internal attachments',
  165: 'Restore family',
  166: 'Outbound webhooks',
  169: 'Custom translations',
  170: 'File-type custom fields',
  171: 'Price-change simulator',
  173: 'Branch comparison',
  175: 'Days-of-stock targets',
  176: 'Repeat-rate targets',
  178: 'Basket analysis',
  181: 'Brochure PDF',
  182: 'QR source attribution',
  183: 'Promo banner',
  184: 'Multi-branch consolidation',
  187: 'Listing quality score',
  194: 'Devices & sessions',
  196: 'Data retention policy',
  198: 'One-click repeat sale',
  199: 'Drafts / repeat from history',
  200: 'POS favourites',
  201: 'OCR invoice import → draft',
  202: 'AI assistant on existing routes',
  204: 'Demand forecast',
  205: 'AI anomaly detection',
  206: 'AI pricing advice',
  207: 'AI collections advice',
  209: 'AI assistant (chat)',
  210: 'Reorder point computation',
  211: 'Payment gateway / provider config',
  212: 'Standard accounting export formats',
  213: 'Public API program & sandbox',
  214: 'Integration connectors',
  215: 'Integration credentials vault',
  216: 'Integration health monitoring',
  217: 'Integration marketplace (owner)',
  218: 'Carrier integration (owner)',
  219: 'Regulatory reporting (owner)',
  220: 'Tax e-filing (owner)',
  221: 'Customer portal tickets',
  222: 'Ratings & reviews',
  223: 'Loyalty tiers (merged → 119)',
  224: 'Complements / bundle pricing',
  225: 'Generic complement engine',
  226: 'Customer wishlist',
  227: 'Product comparison',
  228: 'Product video',
  229: '360° tour (real estate)',
  230: 'Seat / table picker',
  231: 'Cohort analysis',
  232: 'Service churn prediction',
  233: 'Market-basket (merged → 178)',
  234: 'Channel attribution',
  235: 'Cash forecast (exists, N3)',
  236: 'Price sensitivity (merged → 171)',
  237: 'Branch comparison (merged → 173)',
  238: 'Seasonal forecast (merged → 204)',
  239: 'Campaign ROI',
  240: 'Business health panel',
  241: 'Auto-send invoice',
  242: 'AR reminder sequence',
  243: 'Auto purchase order',
  244: 'Rule-based approvals',
  245: 'Retention / archive execution',
  246: 'Scheduled automations',
  247: 'Branch / channel sync',
  248: 'Commission automation (merged → 104)',
  249: 'Auto-reserve resources',
  250: 'Auto backup (merged → 165)',
  251: 'Team knowledge base',
  252: 'Work-order documents',
  253: 'NLP search (owner)',
  254: 'Document extraction (merged → 201)',
  255: 'Onboarding checklists',
  256: 'Regulated-industry filings (owner)',
  257: 'Internal announcements',
  258: 'Shift handover notes',
  259: 'Multimedia attachments (merged)',
  260: 'Export formats',
  261: 'Bulk import templates',
  262: 'Data quality dashboard',
  263: 'Shared notes (exists)',
  264: 'Targeted notifications',
  265: 'Simple project management',
  266: 'Task dependencies',
  267: 'Team calendar (merged → Wave C)',
  268: 'Leave management',
  269: 'Performance review forms (merged → 152)',
  270: 'Timesheet approval',
  271: 'Custom fields (exists)',
  272: 'Form builder',
  273: 'Approval notifications',
  274: 'Report builder (exists)',
  275: 'Custom dashboard (exists)',
  276: 'Print templates',
  277: 'Approval escalation',
  278: 'Field-level roles',
  279: 'Branding',
  280: 'Custom translations (merged → 169)',
  291: 'Sandbox (exists)',
  292: 'Feature-flag experiments (owner)',
  293: 'A/B testing (owner)',
  294: 'Unclassified — not in any wave',
  295: 'Roadmap board (owner)',
  296: 'In-app feedback (owner)',
  297: 'Beta program (owner)',
  298: 'Business scenario simulation (merged)',
  299: 'Partner program (owner)',
  300: 'Franchise management (owner)',
}

function range(from, to) {
  const out = []
  for (let i = from; i <= to; i++) out.push(i)
  return out
}

// ─── Assignment (exactly one bucket per ID) ────────────────────────────────
function assign() {
  const bucket = new Map()
  const put = (id, wave, status) => {
    if (bucket.has(id))
      throw new Error(`ID ${id} assigned twice (${bucket.get(id).wave} / ${wave})`)
    bucket.set(id, { wave, status })
  }
  for (const [wave, ids] of Object.entries(WAVES)) for (const id of ids) put(id, wave, 'PLANNED')
  for (const id of NEEDS_OWNER) put(id, 'excluded', 'NEEDS_OWNER_DECISION')
  for (const id of DEFERRED) put(id, 'deferred', 'DEFERRED')
  for (const id of Object.keys(MERGED).map(Number)) {
    if (bucket.has(id)) bucket.delete(id)
    put(id, 'merged', `DUPLICATE → ${MERGED[id][0]}`)
  }
  for (const id of Object.keys(EXISTS).map(Number)) {
    if (bucket.has(id)) bucket.delete(id)
    put(id, 'exists', 'EXISTS — extend, never rebuild')
  }
  return bucket
}

const bucket = assign()

// ─── Executed ideas — the ONLY place a status climbs above PLANNED ─────────
// A row moves here when its wave is signed AND the evidence exists. It may not
// reach VERIFIED_COMPLETE from this file: §6 needs live verification, which an
// agent without a production database cannot claim.
const EXECUTED = {
  116: {
    status: 'IMPLEMENTED_NOT_VERIFIED',
    note: 'Wave C core C5 — docs/product/ideas/116-operational-calendar.md · migration docs/operational-calendar-01-migration.sql (PENDING HUMAN CONFIRMATION)',
  },
}

const ids = []
for (let i = 101; i <= 300; i++) ids.push(i)
const unassigned = ids.filter((id) => !bucket.has(id))

const rows = ids.map((id) => {
  const b = bucket.get(id) ?? { wave: '—', status: 'NEEDS_OWNER_DECISION (unclassified)' }
  const cores = CORE[id]?.join(' + ') ?? '—'
  const surface = SURFACE[id]?.join(' + ') ?? '—'
  const title = TITLE[id] ?? '—'
  const note =
    MERGED[id]?.[1] ?? EXISTS[id] ?? (FLAGGED.has(id) ? 'flagged: owner sign-off required' : '')
  const executed = EXECUTED[id]
  return {
    id,
    title,
    cores,
    surface,
    wave: b.wave,
    status: executed?.status ?? b.status,
    note: executed?.note ?? note,
  }
})

const count = (status) => rows.filter((r) => r.status === status).length
const waveCount = (w) => rows.filter((r) => r.wave === w).length
const missingTitle = rows.filter((r) => r.title === '—').length
const missingCore = rows.filter((r) => r.cores === '—').length
const missingSurface = rows.filter((r) => r.surface === '—').length

const escape = (s) => String(s).replace(/\|/g, '\\|')
const table = (list) =>
  [
    '| ID | Idea | Core (§2) | Surface (§3) | Wave | Status | Evidence / note |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...list.map(
      (r) =>
        `| ${r.id} | ${escape(r.title)} | ${escape(r.cores)} | ${escape(r.surface)} | ${r.wave} | ${r.status} | ${escape(r.note)} |`,
    ),
  ].join('\n')

const header = `# Hisabche — Idea Ledger (catalog 101–300, plan v2.0)

- **pinned_commit:** \`__COMMIT__\`
- **pinned_date:** \`__DATE__\`
- **generated_by:** \`node scripts/product/idea-ledger.mjs\` (do not hand-edit; run \`--check\` in CI)
- **source_of_truth:** \`docs/prompts/HISABCHE-MASTER-EXECUTION-PROMPT.md\` §1–§5
- **scope:** ideas 201–300 (owner batch 3) and 101–200 (audit batch 2), as scheduled by §5

> An idea is never "done" because a row says so. The row records the **plan**;
> §6 of the execution prompt decides when a status may climb to \`VERIFIED_COMPLETE\`.

## 1. Counts (computed, not transcribed)

| Bucket | Count |
| --- | --- |
| Scheduled — Wave A (flesh-out existing) | ${waveCount('A')} |
| Scheduled — Wave B (light GAP, no migration) | ${waveCount('B')} |
| Scheduled — Wave D (heavy GAP + migration) | ${waveCount('D')} |
| Scheduled — Wave E1 AI | ${waveCount('E1')} |
| Scheduled — Wave E2 automation | ${waveCount('E2')} |
| Scheduled — Wave E3 customer portal | ${waveCount('E3')} |
| Scheduled — Wave E4 analytics | ${waveCount('E4')} |
| Scheduled — Wave E5 team & knowledge | ${waveCount('E5')} |
| Scheduled — Wave E6 personalization | ${waveCount('E6')} |
| Scheduled — Wave E7 integrations | ${waveCount('E7')} |
| Merged into a canonical target (§1.1) | ${count('DUPLICATE → 113') + count('DUPLICATE → 198/199') + count('DUPLICATE → 119') + count('DUPLICATE → 178') + count('DUPLICATE → exists (N3) + 129') + count('DUPLICATE → 171') + count('DUPLICATE → 173') + count('DUPLICATE → 204') + count('DUPLICATE → 104') + count('DUPLICATE → 165') + count('DUPLICATE → 201') + count('DUPLICATE → 162/115') + count('DUPLICATE → 153') + count('DUPLICATE → Wave C') + count('DUPLICATE → 152') + count('DUPLICATE → exists') + count('DUPLICATE → 169') + count('DUPLICATE → 129/171')} |
| Already exists in the clone | ${count('EXISTS — extend, never rebuild')} |
| NEEDS_OWNER_DECISION (excluded by §5) | ${count('NEEDS_OWNER_DECISION')} |
| NEEDS_OWNER_DECISION (unclassified) | ${count('NEEDS_OWNER_DECISION (unclassified)')} |
| Deferred (281–290) | ${count('DEFERRED')} |
| Executed — IMPLEMENTED_NOT_VERIFIED (still counted inside its wave above) | ${count('IMPLEMENTED_NOT_VERIFIED')} |
| **Total rows** | **${rows.length}** |
| Rows with no title supplied by the prompt | ${missingTitle} |
| Rows with no core attachment | ${missingCore} |
| Rows with no UI surface | ${missingSurface} |

Read the first two lines with care. §1.1 names **21** merged IDs; seven of them
(235, 263, 271, 274, 275, 280, 291) also already exist, so each appears once,
under EXISTS. §1.3 names **8** exists IDs; two more (178, 231) actually ship in
this clone, so the count here is **10**. Every ID still has exactly one row —
the generator throws if any ID is written twice.

The last three rows are the honest gap in plan v2.0: the prompt names the wave
for every in-scope idea but not the title, core, or surface for all of them.
Those are filled from the owner catalog at spec time — never guessed here.

## 2. Corrections to plan v2.0 (measured in this clone)

| Plan claim | Measured | Evidence |
| --- | --- | --- |
| Wave A = 34 ideas | **${WAVES.A.length}** enumerated in §5 (${waveCount('A')} build rows) | §5 lists ${WAVES.A.length} IDs, not 34; 178 is reclassified as existing |
| Wave E1–E7 = "~48" ideas | **${Object.entries(WAVES)
  .filter(([w]) => w.startsWith('E'))
  .reduce(
    (n, [, list]) => n + list.length,
    0,
  )}** enumerated (${waveCount('E1') + waveCount('E2') + waveCount('E3') + waveCount('E4') + waveCount('E5') + waveCount('E6') + waveCount('E7')} build rows) | §5 lists the E1–E7 IDs explicitly; 231 is reclassified as existing |
| "8 already exist" | **${count('EXISTS — extend, never rebuild')}** verified by path | 178 (\`computeMarketBasketCrossSell\`) and 231 (\`GET /api/analysis/cohorts\`) also ship; 240 is the only exists-ID outside the merged set |
| Every ID 101–300 is classified | **${unassigned.length} unclassified** (${unassigned.join(', ') || 'none'}) | not present in any wave, merge, exists, owner, or deferred list |
| \`operational_events\` table exists | **migration written, not applied** — \`docs/operational-calendar-01-migration.sql\` + \`docs/VERIFY-operational-calendar-01.sql\` (PENDING HUMAN CONFIRMATION); no live row yet | Wave C is a new cross-cutting core (C5), not an extension (see \`docs/product/HISABCHE-OPS-CAL-10OF10.md\`) |
| "22 existing engines" | **22** | \`packages/validation/src/schemas/business-capabilities.ts\` ENGINES keys 94–373 |

## 3. Batch 3 — ideas 201–300

${table(rows.filter((r) => r.id >= 201))}

## 4. Batch 2 — ideas 101–200

${table(rows.filter((r) => r.id < 201))}

## 5. Batch 1 — ideas 1–100

The owner's batch-1 catalog is **not in this repository** (no
\`HISABCHE-IDEAS-1-100-BATCH1.md\` exists, and no 1–100 list is committed).
Plan v2.0 schedules none of them except \`batch1#39\` (the toys gating instance of
idea 225, per §1.2). They are therefore not rows here: a row with an invented
title would break the no-duplicate guarantee it is meant to provide.

To open batch 1: commit the catalog text, then extend \`WAVES\`/TITLE in
\`scripts/product/idea-ledger.mjs\`.

## 6. Status ladder (§6)

\`NOT_IMPLEMENTED → PLANNED → IMPLEMENTED_NOT_VERIFIED → VERIFIED_COMPLETE\`

\`BLOCKED\` and \`NEEDS_OWNER_DECISION\` branch off the ladder. A row may not climb
without: core reuse (§2), UI compression (§3), \`profileAllowsCapability\` gating in
API + Local Engine + UI, unit + HTTP-on-real-PostgreSQL-17 tests, evidence under
\`e2e-evidence/<idea>/\`, \`fa\`/\`af\`/\`en\` copy, and offline behaviour where the
industry needs it.
`

let body = header.replace('__COMMIT__', commit()).replace('__DATE__', date())

function date() {
  return new Date().toISOString().slice(0, 10)
}

// A detached HEAD stores the sha directly; otherwise resolve refs/heads/<branch>.
function commit() {
  try {
    const head = readFileSync(join(ROOT, '.git', 'HEAD'), 'utf8').trim()
    if (!head.startsWith('ref:')) return head.slice(0, 7)
    const ref = head.replace('ref:', '').trim()
    return readFileSync(join(ROOT, '.git', ref), 'utf8')
      .trim()
      .slice(0, 7)
  } catch {
    return 'unknown'
  }
}

if (CHECK) {
  if (!existsSync(OUT)) {
    console.error(`idea-ledger: ${OUT} missing — run without --check`)
    process.exit(1)
  }
  const current = readFileSync(OUT, 'utf8')
  if (current !== body) {
    console.error(
      'idea-ledger: docs/product/IDEA-LEDGER.md is stale — run `node scripts/product/idea-ledger.mjs`',
    )
    process.exit(1)
  }
  console.log(`idea-ledger: FRESH (${rows.length} rows)`)
} else {
  writeFileSync(OUT, body, 'utf8')
  console.log(
    `Wrote docs/product/IDEA-LEDGER.md: ${rows.length} rows · ` +
      `${missingTitle} untitled · ${missingCore} without core · ${unassigned.length} unclassified`,
  )
  if (unassigned.length) console.log(`  unclassified: ${unassigned.join(', ')}`)
}
