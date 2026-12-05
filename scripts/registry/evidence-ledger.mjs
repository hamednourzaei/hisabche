// ============================================
// scripts/registry/evidence-ledger.mjs
//
// Part A phases 4, 5 and 12 (owner, 5 Dec 2026): for every server endpoint —
// which file handles it, what guards it, which tables and RPCs its services
// write, and which test files call it. Read from the code, never typed by
// hand, so it cannot claim what is not there.
//
//   node scripts/registry/evidence-ledger.mjs           write docs/registry/EVIDENCE-LEDGER.md
//   node scripts/registry/evidence-ledger.mjs --check   exit 1 when the file is stale
//
// ⚠️ HONEST LIMITS, printed in the document too:
//   · writes are per ROUTE FILE (every service it imports), not per endpoint;
//   · «tests» = test files that contain the endpoint's static path; a match is
//     evidence the path is exercised, not proof every branch is.
// ============================================

import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
  '..',
  '..',
)
const BACKEND = path.join(ROOT, 'backend', 'src')
const OUT = path.join(ROOT, 'docs', 'registry', 'EVIDENCE-LEDGER.md')
const rel = (file) => path.relative(ROOT, file).split(path.sep).join('/')
const read = (file) => fs.readFileSync(file, 'utf8')

function walk(dir, filter) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full, filter))
    else if (filter(full)) out.push(full)
  }
  return out
}

// ─── prefixes from index.ts: register(fnName, { prefix: '/api/x' }) + import map
const index = read(path.join(BACKEND, 'index.ts'))
const importOf = new Map()
for (const m of index.matchAll(/import\s+\{([^}]+)\}\s+from\s+'\.\/routes\/([^']+)'/g)) {
  for (const name of m[1]
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean)) {
    importOf.set(name, path.join(BACKEND, 'routes', `${m[2]}.ts`))
  }
}
const prefixOf = new Map()
for (const m of index.matchAll(/register\((\w+)(?:\([^)]*\))?,\s*\{\s*prefix:\s*'([^']+)'/g)) {
  const file = importOf.get(m[1])
  if (file) prefixOf.set(file, m[2])
}

// ─── service writes per file
const serviceWrites = new Map()
function writesOf(serviceFile) {
  if (serviceWrites.has(serviceFile)) return serviceWrites.get(serviceFile)
  const found = new Set()
  if (fs.existsSync(serviceFile)) {
    const text = read(serviceFile)
    for (const m of text.matchAll(/\.from\('([a-z0-9_]+)'\)([\s\S]{0,240})/g)) {
      if (/^\s*\.(insert|update|upsert|delete)\(/m.test(m[2].split('.from(')[0] ?? ''))
        found.add(m[1])
    }
    for (const m of text.matchAll(/\.rpc\('([a-z0-9_]+)'/g)) found.add(`rpc:${m[1]}`)
  }
  serviceWrites.set(serviceFile, found)
  return found
}

function servicesOf(routeFile, text) {
  const out = []
  for (const m of text.matchAll(/from\s+'(\.\.\/services\/[^']+)'/g)) {
    const base = path.resolve(path.dirname(routeFile), m[1])
    for (const candidate of [`${base}.ts`, path.join(base, 'index.ts')]) {
      if (fs.existsSync(candidate)) out.push(candidate)
    }
  }
  return out
}

// ─── capability variables: const write = [ … requireCapability('x') … ]
function guardOf(snippet) {
  const caps = [
    ...snippet.matchAll(
      /require(?:Capability|Permission|(?:Any)?ProfileCapability)\(\[?'([^']+)'/g,
    ),
  ].map((c) => c[1])
  if (caps.length > 0) return caps.join('+')
  const admin = /adminRoute(?:ByMethod)?\('([^']+)'/.exec(snippet)
  if (admin) return `admin:${admin[1]}`
  if (
    /authenticate|requireAuth|requireAdmin|requireOwner|verifyApiKey|requireApiKey/.test(snippet)
  ) {
    return 'auth-only'
  }
  return ''
}

function guardVars(text) {
  const vars = new Map()
  // Any const whose initializer (up to a blank line) names a guard.
  const declaration =
    /const\s+(\w+)\s*=\s*([\s\S]*?)(?=\n\s*\n|\n\s*(?:const|let|function|export|async)\b)/g
  for (const m of text.matchAll(declaration)) {
    let guard = guardOf(m[2].slice(0, 600))
    // [...finAuth, requireProfileCapability('x')]: inherit what the spread names.
    for (const spread of m[2].matchAll(/\.\.\.(\w+)/g)) {
      const inherited = vars.get(spread[1])
      if (inherited) guard = guard ? `${inherited}+${guard}` : inherited
    }
    if (guard) vars.set(m[1], guard)
  }
  return vars
}

// ─── endpoints anonymous on purpose, each read by hand (5 Dec 2026)
const REVIEWED_PUBLIC = [
  [
    /^\/api\/auth\/(login|signup|refresh|forgot-password|reset-password)$/,
    'public: sign-in (rate-limited)',
  ],
  [/^\/api\/blog\/(posts|sitemap)/, 'public: published blog'],
  [/^\/api\/health\//, 'public: health probe'],
  [/^\/api\/system\/metrics/, 'public: CPU/RAM percentages (index.ts allow-list)'],
  [/^\/api\/updates\//, 'public: desktop update feed'],
  [/^\/api\/wall\/overview$/, 'credential in handler: wall token'],
  [/^\/mcp$/, 'credential in handler: MCP token'],
  [/STOREFRONT_PREFIX/, 'credential in handler: publishable key'],
  [/^\/api\/billing\/plans$/, 'public: price list'],
  [/^\/api\/billing\/orders$/, 'credential in handler: token verified when sent (audit F-05)'],
  [/^\/api\/oauth\/(token|revoke)$/, 'credential in handler: OAuth client'],
  [/^\/api\/payments\/gateway\/webhook\//, 'credential in handler: gateway signature'],
]
const reviewedPublic = (url) => REVIEWED_PUBLIC.find(([re]) => re.test(url))?.[1] ?? null

// ─── endpoints
const routeFiles = [
  path.join(BACKEND, 'index.ts'),
  ...walk(path.join(BACKEND, 'routes'), (f) => f.endsWith('.ts')),
]
const tests = walk(path.join(BACKEND, '__tests__'), (f) => /\.test\.ts$/.test(f)).map((file) => ({
  file,
  text: read(file),
}))

const rows = []
for (const file of routeFiles) {
  const text = read(file)
  const prefix = prefixOf.get(file) ?? ''
  const vars = guardVars(text)
  const hookMatch = /\.addHook\('(?:onRequest|preHandler|preValidation)',\s*([\s\S]{0,300})/.exec(
    text,
  )
  const fileHook = hookMatch ? guardOf(hookMatch[1]) || 'present' : ''
  const writes = new Set()
  for (const service of servicesOf(file, text)) for (const w of writesOf(service)) writes.add(w)
  const re = /(?:fastify|server|app|instance)\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/g
  const matches = [...text.matchAll(re)]
  matches.forEach((m, i) => {
    const method = m[1].toUpperCase()
    const url = prefix + (m[2] === '/' ? '' : m[2]) || '/'
    const slice = text.slice(m.index, matches[i + 1]?.index ?? text.length).slice(0, 900)
    let guard = guardOf(slice)
    if (!guard) {
      const pre = /preHandler:\s*\[?\s*(?:\.\.\.)?(\w+)/.exec(slice)?.[1]
      // fastify.get('/x', admin, handler): the whole options object is a const.
      const options = /^\w+\.\w+\(\s*['"`][^'"`]+['"`]\s*,\s*(\w+)\s*,/.exec(slice)?.[1]
      guard = (pre && vars.get(pre)) || (options && vars.get(options)) || ''
    }
    if (!guard && fileHook) guard = `file hook: ${fileHook}`
    if (!guard)
      guard = url.startsWith('/api/public')
        ? 'public (token/slug)'
        : (reviewedPublic(url) ?? 'none in route')
    const staticPart = url.split('/:')[0]
    const hits =
      staticPart.length > 5
        ? tests.filter(
            (t) => t.text.includes(`'${staticPart}`) || t.text.includes(`\`${staticPart}`),
          )
        : []
    const line = text.slice(0, m.index).split('\n').length
    rows.push({
      endpoint: `${method} ${url}`,
      where: `${rel(file)}:${line}`,
      guard,
      writes: method === 'GET' ? '—' : [...writes].sort().slice(0, 6).join(', ') || '—',
      tests: hits.length,
      sample: hits
        .slice(0, 2)
        .map((t) => path.basename(t.file))
        .join(', '),
    })
  })
}
rows.sort((a, b) => a.endpoint.localeCompare(b.endpoint))

const total = rows.length
const tested = rows.filter((r) => r.tests > 0).length
const mutating = rows.filter((r) => !r.endpoint.startsWith('GET ')).length
const mutatingTested = rows.filter((r) => !r.endpoint.startsWith('GET ') && r.tests > 0).length
const unguarded = rows.filter((r) => r.guard === 'none in route').length
const cell = (s) => String(s).replaceAll('|', '\\|')

const doc = [
  '# Evidence ledger — every server endpoint (Part A phases 4, 5, 12)',
  '',
  '> GENERATED by `node scripts/registry/evidence-ledger.mjs` from `backend/src`. Do not edit by hand;',
  '> `--check` fails when it is stale. UI routes and buttons: `ui-routes.md` and `ui-actions.md` in this folder.',
  '',
  '## Summary',
  '',
  `| Measure | Count |`,
  `| ------- | ----: |`,
  `| Endpoints | ${total} |`,
  `| … called by at least one test file | ${tested} (${Math.round((tested / total) * 100)}%) |`,
  `| Mutating endpoints (not GET) | ${mutating} |`,
  `| … called by at least one test file | ${mutatingTested} (${Math.round((mutatingTested / Math.max(1, mutating)) * 100)}%) |`,
  `| No guard visible in the route declaration | ${unguarded} |`,
  '',
  '## Honest limits',
  '',
  '- «Writes» are the tables and RPCs written by every service the ROUTE FILE imports — not proof that this endpoint',
  '  writes each of them.',
  "- «Tests» counts test files containing the endpoint's static path. Evidence the path is exercised, not that every",
  '  branch is.',
  '- «No guard visible» means the declaration names none; a global hook (the `/api/public` skip, admin hooks) or a',
  '  guard inside the handler may still apply. Each such row is a place to look, not a proven hole.',
  '',
  '## Endpoints',
  '',
  '| Endpoint | Handler | Guard | Writes (route-file level) | Tests | Example test files |',
  '| -------- | ------- | ----- | ------------------------- | ----: | ------------------ |',
  ...rows.map(
    (r) =>
      `| \`${cell(r.endpoint)}\` | ${cell(r.where)} | ${cell(r.guard)} | ${cell(r.writes)} | ${r.tests} | ${cell(r.sample)} |`,
  ),
  '',
].join('\n')

if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUT) ? read(OUT) : ''
  const normalized = (text) =>
    text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) =>
        /^\|[\s|:-]+\|$/.test(line)
          ? '|---|'
          : line.startsWith('|')
            ? line.replace(/\s+/g, ' ')
            : line,
      )
      .join('\n')
      .trim()
  if (normalized(current) !== normalized(doc)) {
    console.error('STALE: run node scripts/registry/evidence-ledger.mjs')
    process.exit(1)
  }
  console.log('evidence ledger is current')
} else {
  fs.writeFileSync(OUT, doc)
  console.log(
    `Wrote ${rel(OUT)}: ${total} endpoints, ${tested} with test evidence, ${unguarded} without a visible guard`,
  )
}
