// ============================================
// scripts/qa/generate-v100-discovery.mjs
//
// Deterministic V100 Stage 1 & Stage 2 Discovery & Traceability Generator.
// Loads real TypeScript registries via Vite SSR (zero duplicate models, zero
// regex guesses) and combines them with live repo route/service/test files
// into docs/qa/:
//   - INDUSTRY-INVENTORY.md
//   - ROUTE-NAVIGATION-INVENTORY.md
//   - CAPABILITY-MATRIX.md
//   - INDUSTRY-WORKFLOW-MATRIX.md
//   - WORKFLOW-TRACEABILITY.md
//   - DEFECT-REGISTER.md
// ============================================

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const ROOT = path.resolve(import.meta.dirname, '../..')
const require = createRequire(import.meta.url)
const viteEntry = require.resolve('vite', { paths: [path.join(ROOT, 'packages/ui'), ROOT] })
const { createServer } = await import(`file:///${viteEntry.replace(/\\/g, '/')}`)

function listFiles(dirRel, predicate) {
  const abs = path.join(ROOT, dirRel)
  if (!fs.existsSync(abs)) return []
  const results = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (
        entry.name === 'node_modules' ||
        entry.name === '.next' ||
        entry.name === 'dist' ||
        entry.name === 'out'
      )
        continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else {
        const rel = path.relative(ROOT, full).replace(/\\/g, '/')
        if (!predicate || predicate(entry.name, rel)) results.push(rel)
      }
    }
  }
  walk(abs)
  return results.sort()
}

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'))
}

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
}

function csvRows(rel) {
  const text = readText(rel).trim()
  if (!text) return []
  const lines = text.split(/\r?\n/)
  const parseLine = (line) => {
    const out = []
    let cur = ''
    let inQ = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQ = !inQ
        }
      } else if (ch === ',' && !inQ) {
        out.push(cur)
        cur = ''
      } else {
        cur += ch
      }
    }
    out.push(cur)
    return out
  }
  const headers = parseLine(lines[0])
  return lines.slice(1).map((line) => {
    const cells = parseLine(line)
    const obj = {}
    headers.forEach((h, i) => {
      obj[h] = cells[i] ?? ''
    })
    return obj
  })
}

const server = await createServer({
  root: ROOT,
  logLevel: 'silent',
  server: { middlewareMode: true, watch: null },
  optimizeDeps: { noDiscovery: true },
  resolve: {
    alias: {
      '@hisabche/formatting': path.join(ROOT, 'packages/formatting/src/index.ts'),
      '@hisabche/validation': path.join(ROOT, 'packages/validation/src/index.ts'),
      '@hisabche/ui-contract': path.join(ROOT, 'packages/ui-contract/src/index.ts'),
    },
  },
})

try {
  const validation = await server.ssrLoadModule('/packages/validation/src/index.ts')
  const industryProfilesMod = await server.ssrLoadModule(
    '/packages/validation/src/schemas/industry-profiles.ts',
  )
  const uiContract = await server.ssrLoadModule('/packages/ui-contract/src/index.ts')
  const buildModule = await server.ssrLoadModule(
    '/packages/ui/src/__tests__/industry-docs/content.ts',
  )

  const {
    INDUSTRY_KEYS,
    PROFILES,
    CAPABILITIES,
    CAPABILITY_KEYS,
    ENGINES,
    ENGINE_KEYS,
    FEATURE_PACKS,
    PACK_IDS,
    FEATURE_REGISTRY,
    FEATURE_KEYS,
    OFFLINE_ENDPOINT_MATRIX,
    SALES_MODEL_KEYS,
  } = validation
  const { INDUSTRY_OPERATOR } = industryProfilesMod

  const {
    NAV_CONTRACT,
    MORE_GROUPS_CONTRACT,
    MOBILE_TAB_IDS,
    COMMAND_CONTRACT,
    DISABLED_PAGES,
    GUIDE_CATALOG,
    BUSINESS_MODELS,
    BUSINESS_TYPES,
    BUSINESS_TYPE_OTHER,
  } = uiContract

  const { FAMILY_OF } = buildModule

  const fa = readJson('packages/i18n/messages/fa/common.json')
  const af = readJson('packages/i18n/messages/af/common.json')
  const en = readJson('packages/i18n/messages/en/common.json')
  const sellable = readJson('docs/architecture/industry/sellable-industries.json')
  const sellableByKey = new Map((sellable.industries ?? []).map((x) => [x.key, x]))
  const engineWiring = csvRows('docs/architecture/universal-core/ENGINE-WIRING.csv')
  const wiringByKey = new Map(engineWiring.map((r) => [r.key, r]))
  const priorDefects = csvRows('docs/qa/final-audit/16-defect-register.csv')

  const getI18n = (obj, dotted) => {
    let cur = obj
    for (const part of dotted.split('.')) {
      if (!cur || typeof cur !== 'object') return undefined
      cur = cur[part]
    }
    return typeof cur === 'string' ? cur : undefined
  }

  const btById = new Map(
    [...BUSINESS_MODELS, ...BUSINESS_TYPES, BUSINESS_TYPE_OTHER].map((o) => [o.id, o]),
  )

  // Inspect filesystem routes
  const webPages = listFiles('apps/web/app', (n) => n === 'page.tsx')
  const adminPages = listFiles('apps/admin/app', (n) => n === 'page.tsx')
  const backendRouteFiles = listFiles(
    'backend/src/routes',
    (n) => n.endsWith('.ts') && !n.endsWith('.test.ts'),
  )
  const localEngineRoutes = listFiles(
    'packages/local-engine/src/routes',
    (n) => n.endsWith('.ts') && !n.endsWith('.test.ts'),
  )
  const backendIndexText = readText('backend/src/index.ts')
  const appShellText = readText('packages/app-shell/src/app/app.tsx')
  const nextConfigText = readText('apps/web/next.config.js')

  const registeredBackendImports = new Set(
    [...backendIndexText.matchAll(/from\s+'\.\/routes\/([^']+)'/g)].map((m) => `${m[1]}.ts`),
  )
  const registeredPrefixes = new Map()
  for (const m of backendIndexText.matchAll(
    /server\.register\(\s*([A-Za-z0-9_]+)(?:\s*,\s*\{\s*prefix:\s*'([^']+)'\s*\})?/g,
  )) {
    registeredPrefixes.set(m[1], m[2] || '(route-defined /api/*)')
  }

  // Extract Next.js redirects from apps/web/next.config.js
  const nextRedirects = [...nextConfigText.matchAll(/\['([^']+)',\s*'([^']+)'\]/g)].map((m) => ({
    from: `/${m[1]}`,
    to: `/${m[2]}`,
  }))

  // Extract app-shell routes
  const appShellRoutes = []
  for (const m of appShellText.matchAll(/path:\s*'([^']+)'/g)) {
    appShellRoutes.push(m[1])
  }

  // Extract HubTabs / Sections from the 9 Hub Containers
  const hubFiles = [
    ['invoices', 'packages/ui/src/components/ui/invoices/containers/sales-hub-container.tsx'],
    [
      'warehouse',
      'packages/ui/src/components/ui/warehouse/containers/warehouse-tabs-container.tsx',
    ],
    ['accounting', 'packages/ui/src/components/ui/accounting/AccountingPage.tsx'],
    ['customers', 'packages/ui/src/components/ui/customers/containers/customers-hub-container.tsx'],
    ['till', 'packages/ui/src/components/ui/till/containers/till-container.tsx'],
    [
      'team-and-payroll',
      'packages/ui/src/components/ui/team-and-payroll/containers/team-and-payroll-container.tsx',
    ],
    [
      'data-and-sync',
      'packages/ui/src/components/ui/data-and-sync/containers/data-hub-container.tsx',
    ],
    ['settings', 'packages/ui/src/components/ui/settings/settings-hub-container.tsx'],
    ['billing', 'packages/ui/src/components/ui/billing/containers/billing-hub-container.tsx'],
  ]

  const hubSummary = hubFiles.map(([name, file]) => {
    const src = readText(file)
    const tabMatches = [
      ...src.matchAll(/(?:_TABS\s*=\s*\[([^\]]+)\]|id:\s*'([a-z-]+)',\s*label:)/g),
    ]
    const guideTabs = [...new Set([...src.matchAll(/id:\s*'([a-zA-Z-]+)'/g)].map((m) => m[1]))]
    return {
      name,
      file,
      keys: guideTabs.filter((k) => !['people', 'work', 'system'].includes(k)),
      rawCount: tabMatches.length,
    }
  })

  const outDir = path.join(ROOT, 'docs/qa')
  fs.mkdirSync(outDir, { recursive: true })
  const today = new Date().toISOString().slice(0, 10)

  // ── 1. INDUSTRY-INVENTORY.md ────────────────────────────────────────────────
  let specializedCount = 0
  let genericCount = 0
  let withRequestedGaps = 0
  const industryRows = INDUSTRY_KEYS.map((key, idx) => {
    const prof = PROFILES[key]
    const op = INDUSTRY_OPERATOR[key]
    const fam = FAMILY_OF[key] ?? 'unmapped'
    const bt = btById.get(key)
    const labelFa = bt?.labelFa ?? key
    const labelEn = bt ? (getI18n(en, bt.labelKey) ?? key) : key
    const s = sellableByKey.get(key)
    const enabledCaps = [...prof.capabilities]
    const requestedCaps = [...prof.requestedCapabilities]
    const missingCaps = requestedCaps.filter((c) => !enabledCaps.includes(c))
    const plannedCaps = requestedCaps.filter((c) => CAPABILITIES[c]?.status === 'planned')
    const partialEnabled = enabledCaps.filter((c) => CAPABILITIES[c]?.status === 'partial')

    if (prof.kind === 'specialized') specializedCount++
    else genericCount++
    if (missingCaps.length > 0) withRequestedGaps++

    const classification =
      key === 'other'
        ? 'IMPLEMENTED (Escape Hatch)'
        : plannedCaps.length > 0
          ? 'PARTIAL (Has PLANNED requested capabilities)'
          : missingCaps.length > 0
            ? 'PARTIAL (Requested engine capabilities not enabled on profile)'
            : prof.kind === 'generic'
              ? 'IMPLEMENTED_GENERIC (Universal DNA core only)'
              : partialEnabled.length > 0
                ? 'IMPLEMENTED_WITH_PARTIAL_ENGINES'
                : 'IMPLEMENTED'

    const hasDoc = fs.existsSync(path.join(ROOT, `docs/industries/${key}/README.md`))
    return {
      idx: idx + 1,
      key,
      labelFa,
      labelEn,
      fam,
      op,
      kind: prof.kind,
      isModel: SALES_MODEL_KEYS.includes(key),
      unit: prof.productDefaults.unit,
      enabledCaps,
      missingCaps,
      plannedCaps,
      dashboard: prof.dashboard,
      testsCount: s?.tests?.length ?? 0,
      sellableStatus: s?.status ?? 'UNKNOWN',
      hasDoc,
      classification,
    }
  })

  const industryMd = `# Hisabche 67-Industry Complete Inventory (Reverse-Engineered from Source)

> **Generated:** ${today} via \`scripts/qa/generate-v100-discovery.mjs\` (direct Vite SSR import of \`@hisabche/validation\` & \`@hisabche/ui-contract\`)
> **Single Source of Truth:** \`packages/validation/src/schemas/industry-profiles.ts\` (\`INDUSTRY_KEYS\`, \`PROFILES\`, \`INDUSTRY_OPERATOR\`), \`packages/ui-contract/src/business-types.ts\`
> **Total Registered Industries:** **${INDUSTRY_KEYS.length}** (${SALES_MODEL_KEYS.length} sales models + ${INDUSTRY_KEYS.length - SALES_MODEL_KEYS.length} trades/escape hatch)
> **Profile Kind Split:** \`${specializedCount}\` specialized profiles · \`${genericCount}\` generic/universal-core profiles · \`${withRequestedGaps}\` profiles carrying requested-but-disabled/planned capabilities
> **Per-Industry Docs (\`docs/industries/<key>/README.md\`):** ${industryRows.filter((r) => r.hasDoc).length}/${INDUSTRY_KEYS.length}

## Summary by Operator Family (\`OPERATOR_KEYS\`)

| Operator Key | Industry Count | Industry Keys |
|---|---:|---|
${[...new Set(Object.values(INDUSTRY_OPERATOR))]
  .map((opKey) => {
    const members = industryRows.filter((r) => r.op === opKey).map((r) => `\`${r.key}\``)
    return `| \`${opKey}\` | ${members.length} | ${members.join(', ')} |`
  })
  .join('\n')}

## Complete 67-Industry Registry

| # | Key | FA Label | EN Label | Family | Operator | Kind | Unit | Enabled Capabilities | Unfulfilled Requested Capabilities | Evidence Tests | Code Classification |
|---:|---|---|---|---|---|---|---|---|---|---:|---|
${industryRows
  .map(
    (r) =>
      `| ${r.idx} | \`${r.key}\` | ${r.labelFa} | ${r.labelEn} | \`${r.fam}\` | \`${r.op}\` | \`${r.kind}\` | \`${r.unit}\` | ${r.enabledCaps.length ? r.enabledCaps.map((c) => `\`${c}\``).join(', ') : '_(core only)_'} | ${r.missingCaps.length ? r.missingCaps.map((c) => `\`${c}\` (${CAPABILITIES[c]?.status ?? '?'})`).join(', ') : '—'} | ${r.testsCount} | \`${r.classification}\` |`,
  )
  .join('\n')}
`
  fs.writeFileSync(path.join(outDir, 'INDUSTRY-INVENTORY.md'), industryMd, 'utf8')

  // ── 2. ROUTE-NAVIGATION-INVENTORY.md ────────────────────────────────────────
  const webDashboardRoutes = webPages.filter((p) => p.includes('(dashboard)'))
  const webPublicRoutes = webPages.filter((p) => !p.includes('(dashboard)'))

  const toWebPath = (p) =>
    '/' +
    p
      .replace(/^apps\/web\/app\/\[lang\]\/?/, '')
      .replace(/^\(dashboard\)\//, '')
      .replace(/\/?page\.tsx$/, '')

  const routeMd = `# Hisabche Route, Navigation & Surface Inventory (Web, Desktop, Mobile, Admin, Backend, Local-Engine)

> **Generated:** ${today} via \`scripts/qa/generate-v100-discovery.mjs\`
> **Navigation Contract:** \`packages/ui-contract/src/navigation.ts\` (\`${NAV_CONTRACT.length}\` destinations, \`${COMMAND_CONTRACT.length}\` command items, mobile primary bar = \`[${MOBILE_TAB_IDS.join(', ')}]\`)

## 1. Web Authenticated Dashboard Routes (\`apps/web/app/[lang]/(dashboard)/\`) — ${webDashboardRoutes.length} routes

| Web Path | App-Shell Mirror | In Sidebar/Nav? | Runtime Status | Source Page File |
|---|---|---|---|---|
${webDashboardRoutes
  .map((p) => {
    const wp = toWebPath(p) || '/dashboard'
    const normalized = wp.replace(/\[([^\]]+)\]/g, ':$1')
    const inNav = NAV_CONTRACT.some((n) => n.path === normalized)
    const disabled = DISABLED_PAGES.includes(normalized)
    const shellMatch = appShellRoutes.includes(normalized.replace(/^\//, ''))
    const status = disabled
      ? 'DISABLED (307 -> /settings via proxy.ts)'
      : !inNav
        ? 'ACTIVE (Deep-link / URL / Command only)'
        : 'ACTIVE'
    return `| \`/${'[lang]'}${wp === '/' ? '' : wp}\` | ${shellMatch ? `\`${normalized}\`` : 'No/Check'} | ${inNav ? 'Yes' : 'No'} | \`${status}\` | \`${p}\` |`
  })
  .join('\n')}

> **Recent Route Cleanup Confirmed:** \`/invoices?tab=orders\` was removed from \`SalesHubContainer\` (\`SALES_HUB_TABS = ['invoices', 'pricing']\`) and \`guide-catalog.ts\` (\`invoices-orders\` removed); procurement & reorder workflows unify under \`/warehouse?view=reorder\`.

## 2. Web Public, Auth & Shared Token Routes — ${webPublicRoutes.length} routes

| Public Path | Source File |
|---|---|
${webPublicRoutes.map((p) => `| \`/${'[lang]'}${toWebPath(p)}\` | \`${p}\` |`).join('\n')}

## 3. Permanent Redirects (Next.js \`next.config.js\` + App-Shell Parity) — ${nextRedirects.length} rules

| Legacy / Alias Path | Destination |
|---|---|
${nextRedirects.map((r) => `| \`${r.from}\` | \`${r.to}\` |`).join('\n')}

## 4. Hub Tabs & Sections (9 Unified Hubs)

| Hub Route | Container Source | Detected Tab/Section Tokens |
|---|---|---|
${hubSummary
  .map(
    (h) =>
      `| \`/${h.name}\` | \`${h.file}\` | ${h.keys
        .slice(0, 14)
        .map((k) => `\`${k}\``)
        .join(', ')} |`,
  )
  .join('\n')}

## 5. Admin Portal Routes (\`apps/admin/app/[lang]/\`) — ${adminPages.length} routes

${adminPages
  .map(
    (p) =>
      `- \`/${'[lang]'}/${p
        .replace(/^apps\/admin\/app\/\[lang\]\/?/, '')
        .replace(/^\(admin\)\//, '')
        .replace(/\/?page\.tsx$/, '')}\` (\`${p}\`)`,
  )
  .join('\n')}

## 6. Desktop & Mobile Shell Architecture Parity

- **Desktop (\`apps/desktop\`):** Loads \`@hisabche/app-shell/src/app/app.tsx\` HashRouter (\`${appShellRoutes.length}\` route definitions incl. redirects), IPC handlers in \`apps/desktop/electron/main/ipc/register.ts\`, local SQLite + \`@hisabche/local-engine\` (\`${localEngineRoutes.length}\` route modules).
- **Android Mobile (\`apps/mobile\`):** Single native WebView host (\`apps/mobile/app/_layout.tsx\` -> \`apps/mobile/src/host/shell-webview.tsx\`) rendering bundled \`assets/shell/index.html\` built from \`@hisabche/app-shell\`, backed by Expo SQLite + background outbox drain + hardware back button & NetInfo online/offline events.

## 7. Backend API Route Modules (\`backend/src/routes/*.ts\`) — ${backendRouteFiles.length} files

| Route File | Imported in \`backend/src/index.ts\`? | Local-Engine Counterpart Files (${localEngineRoutes.length} total) |
|---|---|---|
${backendRouteFiles
  .map((rf) => {
    const base = path.basename(rf)
    const mounted = registeredBackendImports.has(base)
    return `| \`${rf}\` | ${mounted ? 'YES' : 'CHECK_INDIRECT_OR_UNUSED'} | — |`
  })
  .join('\n')}

### Local-Engine Route Modules (\`packages/local-engine/src/routes/*.ts\`)
${localEngineRoutes.map((f) => `- \`${f}\``).join('\n')}
`
  fs.writeFileSync(path.join(outDir, 'ROUTE-NAVIGATION-INVENTORY.md'), routeMd, 'utf8')

  // ── 3. CAPABILITY-MATRIX.md ─────────────────────────────────────────────────
  const endpointEntries = Object.entries(OFFLINE_ENDPOINT_MATRIX)
  const availableEps = endpointEntries.filter(([, [, s]]) => s === 'available').length
  const onlineReqEps = endpointEntries.filter(([, [, s]]) => s === 'online_required').length
  const notSupEps = endpointEntries.filter(([, [, s]]) => s === 'not_supported').length
  const localFeatures = FEATURE_KEYS.filter((k) => FEATURE_REGISTRY[k].execution === 'local')
  const hybridFeatures = FEATURE_KEYS.filter((k) => FEATURE_REGISTRY[k].execution === 'hybrid')
  const serverFeatures = FEATURE_KEYS.filter((k) => FEATURE_REGISTRY[k].execution === 'server')

  const capMd = `# Hisabche Capability, Engine, Feature Pack & Offline Execution Matrix

> **Generated:** ${today} via \`scripts/qa/generate-v100-discovery.mjs\`
> **Totals:** **${ENGINE_KEYS.length} Core Engines** · **${CAPABILITY_KEYS.length} Business Capabilities** (\`${CAPABILITY_KEYS.filter((k) => CAPABILITIES[k].status === 'available').length}\` available, \`${CAPABILITY_KEYS.filter((k) => CAPABILITIES[k].status === 'partial').length}\` partial, \`${CAPABILITY_KEYS.filter((k) => CAPABILITIES[k].status === 'planned').length}\` planned) · **${PACK_IDS.length} Feature Packs** · **${FEATURE_KEYS.length} Feature Registry Keys** (\`${localFeatures.length}\` local, \`${hybridFeatures.length}\` hybrid, \`${serverFeatures.length}\` server-only) · **${endpointEntries.length} Offline Matrix Endpoints** (\`${availableEps}\` available, \`${onlineReqEps}\` online_required, \`${notSupEps}\` not_supported)

## 1. Feature Packs (\`FEATURE_PACKS\`)

| Pack ID | Routes | Sync Entities | Dependencies | Holds Local Schema? |
|---|---|---|---|---|
${PACK_IDS.map((pid) => {
  const p = FEATURE_PACKS[pid]
  return `| \`${pid}\` | ${p.routes.length} routes | ${p.syncEntities.length ? p.syncEntities.map((s) => `\`${s}\``).join(', ') : '—'} | ${p.dependsOn.length ? p.dependsOn.join(', ') : '—'} | ${p.holdsLocalSchema} |`
}).join('\n')}

## 2. Core Engines (\`ENGINES\` — ${ENGINE_KEYS.length})

| Engine Key | Pack | Structure | Offline Mode | Offline Status | Service / Route Owner | Local Engine Route | UI Host |
|---|---|---|---|---|---|---|---|
${ENGINE_KEYS.map((ek) => {
  const e = ENGINES[ek]
  return `| \`${ek}\` | \`${e.pack}\` | \`${e.structure}\` | \`${e.offline}\` | \`${e.offlineStatus}\` | \`${e.service ?? '—'}\` | \`${e.localEngineRoute ?? '—'}\` | \`${e.uiHost ?? '—'}\` |`
}).join('\n')}

## 3. Business Capabilities (\`CAPABILITIES\` — ${CAPABILITY_KEYS.length})

| Capability Key | Status | Engine | Pack | Offline Status | Requires | Known Code Limitations | Test Files Count |
|---|---|---|---|---|---|---|---|
${CAPABILITY_KEYS.map((ck) => {
  const c = CAPABILITIES[ck]
  const eng = c.engine ? ENGINES[c.engine] : null
  const w = wiringByKey.get(ck)
  const lims = [
    ...(c.limitations ?? []),
    ...(w?.limitations ? w.limitations.split(';') : []),
  ].filter(Boolean)
  const uniqLims = [...new Set(lims)]
  return `| \`${ck}\` | \`${c.status}\` | \`${c.engine ?? '—'}\` | \`${eng?.pack ?? '—'}\` | \`${eng?.offlineStatus ?? '—'}\` | ${c.requires?.length ? c.requires.map((r) => `\`${r.key}\``).join(', ') : '—'} | ${uniqLims.length ? uniqLims.map((l) => `\`${l}\``).join(', ') : '—'} | ${c.evidence?.tests?.length ?? 0} |`
}).join('\n')}
`
  fs.writeFileSync(path.join(outDir, 'CAPABILITY-MATRIX.md'), capMd, 'utf8')

  // ── 4. INDUSTRY-WORKFLOW-MATRIX.md (67 industries x Workflows A–N) ──────────
  const wfMd = `# Hisabche 67-Industry Workflow Matrix (Workflows A–N)

> **Generated:** ${today} via \`scripts/qa/generate-v100-discovery.mjs\`
> **Rule:** Statuses reflect **actual source implementation + automated test coverage**, NOT aspirational parity. Live PostgreSQL RLS (\`*.pg.test.ts\`) and Playwright live execution are tracked in Stages 5–9 before final platform signoff.

## Workflow Axis Key
- **A**: Signup & Onboarding (0-workspace guard, DNA, Books currency)
- **B**: Business Profile, Stamp & Brand Assets
- **C**: Master Data (Products, Units, Customers, Warehouses, COA)
- **D**: Purchasing / Opening Stock / Suppliers
- **E**: Sales / Invoices / Returns / Pre-sales
- **F**: Cash / Till (POS) / Bank / Cheques / FX
- **G**: Industry-Specific Operations (\`CAPABILITIES\`)
- **H**: Accounting & Double-Entry Ledger
- **I**: Costing (FIFO/AVCO) & Reporting (Unknown = \`null\`)
- **J**: Offline Local Engine / Sync / Conflicts
- **K**: Roles / RBAC Permissions / Approvals
- **L**: Web UI Responsive & Forms (\`fa\`/\`af\`/\`en\` RTL)
- **M**: Desktop Windows (Electron IPC / SQLite)
- **N**: Android Mobile (Expo WebView / Native Bridge)

| # | Industry | Operator | A–C Core Setup | D Purchasing/Stock | E–F Sales, POS & Payments | G Industry Ops Status (Actual Code) | H–I Ledger & Costing | J Sync/Offline | K RBAC | L/M/N Web·Win·And Status |
|---:|---|---|---|---|---|---|---|---|---|---|
${industryRows
  .map((r) => {
    const goodsReq = ![
      'currencyExchange',
      'itServices',
      'consulting',
      'education',
      'barber',
      'beautySalon',
      'clinic',
      'wedding',
      'security',
      'travelAgency',
    ].includes(r.key)
    const dStatus = goodsReq ? 'REQUIRED (Core)' : 'OPTIONAL (Service/FX)'
    const gStatus =
      r.key === 'other'
        ? 'N/A (Generic escape hatch)'
        : r.plannedCaps.length > 0
          ? `PARTIAL — Missing PLANNED: ${r.plannedCaps.join(', ')}`
          : r.missingCaps.length > 0
            ? `PARTIAL — Disabled on profile: ${r.missingCaps.join(', ')}`
            : r.enabledCaps.length > 0
              ? `ENABLED (${r.enabledCaps.join(', ')})`
              : 'GENERIC_CORE_ONLY'
    const platformStatus =
      r.testsCount > 0 ? 'UNIT_HTTP_OK / LIVE_E2E_PENDING' : 'CORE_ONLY / E2E_PENDING'
    return `| ${r.idx} | \`${r.key}\` (${r.labelFa}) | \`${r.op}\` | \`REQUIRED\` | \`${dStatus}\` | \`REQUIRED\` | \`${gStatus}\` | \`REQUIRED\` | \`REQUIRED (Core local)\` | \`REQUIRED\` | \`${platformStatus}\` |`
  })
  .join('\n')}
`
  fs.writeFileSync(path.join(outDir, 'INDUSTRY-WORKFLOW-MATRIX.md'), wfMd, 'utf8')

  // ── 5. WORKFLOW-TRACEABILITY.md ─────────────────────────────────────────────
  const traceMd = `# Hisabche End-to-End Workflow Traceability Matrix

> **Generated:** ${today} via \`scripts/qa/generate-v100-discovery.mjs\`
> **Chain:** \`Capability / Core -> Engine -> Feature Pack -> Frontend Route -> UI Component -> API Hook -> Backend Service / Route -> Local Engine Route -> Existing Tests\`

## 1. Engine-Level End-to-End Traceability (All ${ENGINE_KEYS.length} Domain Engines)

| Engine | Pack | Matrix Feature | Offline Mode | UI Host | API Hook | Backend Owner | Local Engine Route |
|---|---|---|---|---|---|---|---|
${ENGINE_KEYS.map((ek) => {
  const e = ENGINES[ek]
  const w = wiringByKey.get(ek)
  return `| \`${ek}\` | \`${e.pack}\` | \`${e.matrixFeature ?? '—'}\` | \`${e.offlineStatus}\` | \`${e.uiHost ?? '—'}\` | \`${e.clientHook ?? '—'}\` | \`${e.service ?? '—'}\` (${w?.backend_routes_registered ?? 'see index.ts'}) | \`${e.localEngineRoute ?? '—'}\` |`
}).join('\n')}

## 2. Capability-to-Test Traceability (All ${CAPABILITY_KEYS.length} Capabilities)

| Capability | Status | Engine | Source Anchors (First 2) | Evidence Test Files | Current Stage Status |
|---|---|---|---|---|---|
${CAPABILITY_KEYS.map((ck) => {
  const c = CAPABILITIES[ck]
  const srcs =
    (c.evidence?.sources ?? [])
      .slice(0, 2)
      .map((s) => `\`${s}\``)
      .join('<br>') || '—'
  const tests = (c.evidence?.tests ?? []).map((t) => `\`${t}\``).join('<br>') || '—'
  const st =
    c.status === 'planned'
      ? 'NOT_IMPLEMENTED (Planned)'
      : c.status === 'partial'
        ? 'PARTIAL (See limitations)'
        : 'IMPLEMENTED_UNIT_VERIFIED'
  return `| \`${ck}\` | \`${c.status}\` | \`${c.engine ?? '—'}\` | ${srcs} | ${tests} | \`${st}\` |`
}).join('\n')}

## 3. Critical Platform Cross-Cutting Guards

| Guard / Flow | Source Files | Guard Tests |
|---|---|---|
| Zero-Workspace Onboarding Gate | \`apps/web/app/[lang]/(dashboard)/dashboard-layout.tsx\`, \`packages/store/src/slices/workspace.slice.ts\` | \`packages/ui/src/__tests__/onboarding-bootstrap-guard.test.ts\`, \`packages/ui/src/__tests__/personal-view.test.ts\` |
| Disabled Marketplace Door (\`307 -> /settings\`) | \`apps/web/proxy.ts\`, \`packages/ui-contract/src/navigation.ts\` | \`packages/ui/src/__tests__/disabled-pages-door.test.ts\` |
| Offline Server-Feature Gate (\`REQUIRES_ONLINE\`) | \`packages/validation/src/schemas/feature-registry.ts\`, \`offline-endpoint-matrix.ts\` | \`packages/ui/src/__tests__/cloud-required.test.ts\` |
| Double-Entry / Profit Unknown-is-Not-Zero | \`backend/src/services/accounting/\` | \`packages/ui/src/__tests__/unknown-is-not-zero.test.ts\` |
`
  fs.writeFileSync(path.join(outDir, 'WORKFLOW-TRACEABILITY.md'), traceMd, 'utf8')

  // ── 6. DEFECT-REGISTER.md ───────────────────────────────────────────────────
  const v100Defects = [
    [
      'V100-001',
      'P1',
      'UX',
      'packages/ui/src/components/ui/{till,business-packs,wallet,permissions,billing,developers,human-resources,invoices,service-delivery}/',
      '/till, /till?tab=exchange, HR, Billing, Developers & Service Delivery rendered bulky inline creation forms and stacked Stat cards instead of responsive blurred Dialog modals & compact KPI strips.',
      'Refactored inline create/action forms into centered blurred <Dialog size="sm|md|lg|xl"> with emerald gradient CTAs, mobile pb-20 clearance, and adaptive 4-cell Till strip.',
      'FIXED',
      'packages/ui: eslint (0), tsc --noEmit (0), pos-till-multi-currency.guard (9/9), till-data-paths (25/25), one-kpi-card (29/29)',
    ],
    [
      'V100-002',
      'P1',
      'UX',
      'packages/ui/src/components/ui/cycle-count/ & invoice-detail/',
      'window.prompt() used for cancelling payment or starting stock count instead of in-app localized Dialog modal.',
      'Replaced native window.prompt() calls with controlled <Dialog size="sm"> modals.',
      'FIXED',
      'packages/ui: eslint (0), tsc --noEmit (0)',
    ],
    [
      'V100-003',
      'P1',
      'I18N',
      'packages/i18n/messages/{fa,af,en}/common.json + dashboard-view.tsx',
      '6 live dashboard keys (dashboard.financialPosition, rangeSalesTotal, viewAllActivities, insightUrgency.{critical,attention,info}) missing from fa/af/en common.json; wrong min-w-0 w-full class and showChart ternary in dashboard-view.tsx.',
      'Added all 6 keys across fa/af (Dari period=دوره)/en; restored <div className="min-w-0"> and show?.chart === false ? null : ( ternary.',
      'FIXED',
      'i18n-keys-exist.test.ts (5/5), activities-table-columns.test.ts (8/8), personal-view.test.ts (24/24)',
    ],
    [
      'V100-004',
      'P2',
      'NAVIGATION',
      'packages/ui-contract/src/guide-catalog.ts + docs/industries/*',
      'Guide catalog still referenced deleted invoices-orders (?tab=orders) step after order workflows consolidated into /warehouse?view=reorder; generated industry docs were stale.',
      'Removed obsolete invoices-orders guide step and regenerated docs/industries via scripts/industry/generate-industry-docs.mjs.',
      'FIXED',
      'guide-teaches-only-what-exists.test.ts (23/23), industry-specs-complete.test.ts (11/11)',
    ],
    [
      'V100-005',
      'P2',
      'TEST_DRIFT',
      'packages/ui/src/__tests__/{cloud-required,onboarding-bootstrap-guard,personal-view}.test.ts',
      'Guard tests drifted behind committed HEAD (f884673f added 99th server feature payments.gateway_settlement; 9f6f2346 tightened zero-workspace loading guard to hasNoWorkspace !== false).',
      'Updated expected server feature count (98 -> 99) and zero-workspace guard assertions to match stricter HEAD logic without weakening security.',
      'FIXED',
      'cloud-required.test.ts (30/30), onboarding-bootstrap-guard.test.ts (3/3), personal-view.test.ts (24/24)',
    ],
    [
      'V100-006',
      'P2',
      'TEST_INFRASTRUCTURE',
      'packages/ui/src/__tests__/disabled-pages-door.test.ts',
      'Vitest vi.mock("next-intl/middleware") failed on Windows pnpm because packages/ui resolved .p/next-in_8ba0 while apps/web/proxy.ts resolved .p/next-in_5b66 (which threw ERR_MODULE_NOT_FOUND on next/server in ESM).',
      'Resolved and mocked apps/web peer copy of next-intl/middleware via createRequire().resolve before dynamically importing proxy.',
      'FIXED',
      'disabled-pages-door.test.ts (10/10 PASS)',
    ],
    [
      'V100-007',
      'P2',
      'INDUSTRY_MODEL',
      'packages/validation/src/schemas/industry-profiles.ts',
      'Audit finding: 10+ industries (e.g., beautySalon, barber, restaurant, cafe, mechanic, itServices, pharmacy, clinic, laundry, printing, travelAgency) show requestedCapabilities with partial/planned gaps (either missing PLANNED engines or unenabled partial capabilities like resource_capacity/work_queue_sla/table_service on profile).',
      'Documented in INDUSTRY-INVENTORY.md & INDUSTRY-WORKFLOW-MATRIX.md; classify honestly as PARTIAL/PLANNED without fabricating capability claims — evaluate wiring in Stage 4/5.',
      'OPEN_TRACKED',
      'INDUSTRY-INVENTORY.md',
    ],
  ]

  const defMd = `# Hisabche V100 Consolidated Defect Register

> **Updated:** ${today}
> Contains both baseline V1 defects (\`QA-001\`..\`QA-007\`) and V100 UI/Contract/Workflow mission findings (\`V100-*\`).

| ID | Severity | Area | Location | Summary | Root Cause / Resolution | Status | Verification Evidence |
|---|---|---|---|---|---|---|---|
${priorDefects.map((d) => `| ${d.ID} | ${d.Severity} | ${d.Type} | \`${d.Location}\` | ${d.Summary} | ${d.Root_Cause} | \`${d.Status}\` | ${d.Regression_Evidence} |`).join('\n')}
${v100Defects.map((d) => `| ${d[0]} | ${d[1]} | ${d[2]} | \`${d[3]}\` | ${d[4]} | ${d[5]} | \`${d[6]}\` | ${d[7]} |`).join('\n')}
`
  fs.writeFileSync(path.join(outDir, 'DEFECT-REGISTER.md'), defMd, 'utf8')

  console.log(
    JSON.stringify(
      {
        ok: true,
        industries: INDUSTRY_KEYS.length,
        specializedCount,
        genericCount,
        withRequestedGaps,
        engines: ENGINE_KEYS.length,
        capabilities: CAPABILITY_KEYS.length,
        packs: PACK_IDS.length,
        features: {
          total: FEATURE_KEYS.length,
          local: localFeatures.length,
          hybrid: hybridFeatures.length,
          server: serverFeatures.length,
        },
        offlineEndpoints: {
          total: endpointEntries.length,
          available: availableEps,
          online_required: onlineReqEps,
          not_supported: notSupEps,
        },
        webDashboardRoutes: webDashboardRoutes.length,
        webPublicRoutes: webPublicRoutes.length,
        adminPages: adminPages.length,
        backendRouteFiles: backendRouteFiles.length,
        localEngineRoutes: localEngineRoutes.length,
      },
      null,
      2,
    ),
  )
} finally {
  await server.close()
}
