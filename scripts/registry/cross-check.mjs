#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

function walk(dir, fn) {
  let out = []
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.next', 'dist', '.git'].includes(e.name)) continue
    const p = path.posix.join(dir, e.name)
    if (e.isDirectory()) out.push(...walk(p, fn))
    else if (fn(p)) out.push(p)
  }
  return out
}

const stripTicks = (s) => s.replace(/^`|`$/g, '')

// 1. Check RPC/function usage in backend/src & SQL triggers
const dbMd = fs.readFileSync('docs/registry/db-schema.md', 'utf8')
const rpcNames = []
const triggerText = []
for (const line of dbMd.split(/\r?\n/)) {
  if (!line.startsWith('|')) continue
  const cols = line.split('|').map((c) => c.trim())
  const kind = cols[3]
  if (kind === 'rpc' || kind === 'function') {
    rpcNames.push({ id: cols[1], name: stripTicks(cols[2]), path: stripTicks(cols[5]) })
  } else if (kind === 'trigger') {
    triggerText.push(line)
  }
}
const backendCode = walk('backend/src', (f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n')
const sqlCode = walk('docs', (f) => /\.sql$/i.test(f) && !/VERIFY-|FINDING-|_dump/i.test(f))
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n')

const unusedRpcs = []
for (const r of rpcNames) {
  const usedInBackend = backendCode.includes(r.name)
  const usedInTrigger = new RegExp(
    `EXECUTE\\s+(?:PROCEDURE|FUNCTION)\\s+(?:public\\.)?${r.name}\\b`,
    'i',
  ).test(sqlCode)
  if (!usedInBackend && !usedInTrigger) {
    unusedRpcs.push(r)
  }
}

// 2. Check packages/api endpoint paths (both /api/... and relative /...)
const apiFiles = walk('packages/api/src', (f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
const apiRoutes = new Set()
for (const f of apiFiles) {
  const txt = fs.readFileSync(f, 'utf8')
  for (const m of txt.matchAll(
    /(?:apiFetch|fetch|get|post|put|patch|delete|request)\s*(?:<[^>]*>)?\s*\(\s*['"`](\/[a-zA-Z0-9_\/-]+)['"`]/g,
  )) {
    apiRoutes.add(m[1])
  }
}
const backendMd = fs.readFileSync('docs/registry/backend-api.md', 'utf8')
const unmatchedApiRoutes = [...apiRoutes].filter((p) => {
  const normalized = p.startsWith('/api/') ? p : `/api${p}`
  return !backendMd.includes(normalized) && !backendMd.includes(p)
})

console.log(
  JSON.stringify(
    {
      totalDbFunctions: rpcNames.length,
      unusedRpcsOrFunctionsCount: unusedRpcs.length,
      sampleUnusedRpcs: unusedRpcs.slice(0, 25),
      packagesApiRoutesChecked: apiRoutes.size,
      unmatchedApiRoutesCount: unmatchedApiRoutes.length,
      unmatchedApiRoutes: unmatchedApiRoutes.slice(0, 20),
    },
    null,
    2,
  ),
)
