import fs from 'node:fs'

const routeFiles = [
  'backend/src/routes/dashboard-kpis.routes.ts',
  'backend/src/routes/invoice.routes.ts',
  'backend/src/routes/pos.routes.ts',
  'backend/src/routes/warehouse.routes.ts',
  'backend/src/routes/product.routes.ts',
  'backend/src/routes/accounting.routes.ts',
  'backend/src/routes/customer.routes.ts',
  'backend/src/routes/human-resources.routes.ts',
  'backend/src/routes/operations.routes.ts',
  'backend/src/routes/workspace.routes.ts',
]

const summary = []
for (const f of routeFiles) {
  if (!fs.existsSync(f)) {
    summary.push({ file: f, missing: true })
    continue
  }
  const s = fs.readFileSync(f, 'utf8')
  const routes = [...s.matchAll(/fastify\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g)].map(
    (m) => `${m[1].toUpperCase()} ${m[2]}`,
  )
  const caps = [
    ...new Set([...s.matchAll(/requireCapability\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1])),
  ]
  const hasPagination = /page|limit|cursor/.test(s)
  summary.push({
    file: f,
    routeCount: routes.length,
    caps,
    hasPagination,
    sampleRoutes: routes.slice(0, 6),
  })
}

const matrixSrc = fs.readFileSync(
  'packages/validation/src/schemas/offline-endpoint-matrix.ts',
  'utf8',
)
const availCount = [...matrixSrc.matchAll(/'available'/g)].length
const onlineCount = [...matrixSrc.matchAll(/'online_required'/g)].length
const notSuppCount = [...matrixSrc.matchAll(/'not_supported'/g)].length

console.log(
  JSON.stringify({ summary, offlineMatrix: { availCount, onlineCount, notSuppCount } }, null, 2),
)
