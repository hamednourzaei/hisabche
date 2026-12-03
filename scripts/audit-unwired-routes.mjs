// Every backend route, and whether any client code calls it.
import fs from 'node:fs'
import path from 'node:path'
// Run from the repo root: `node scripts/audit-unwired-routes.mjs`.
// A route listed here has no caller in any client — a decision nobody can make
// on screen (payroll «paid», leave «approved» were both found this way).
const ROOT = process.cwd().split(path.sep).join('/') + '/'

function files(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir)) {
    if (
      ['node_modules', '__tests__', '.next', 'dist', 'out', 'build', 'android', 'ios'].includes(
        name,
      )
    )
      continue
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) files(full, out)
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(full)
  }
  return out
}

// ── server ──
const routes = []
for (const file of files(ROOT + 'backend/src/routes')) {
  const src = fs.readFileSync(file, 'utf8')
  const re =
    /\b(?:fastify|app|server|instance)\.(get|post|put|patch|delete)\s*(?:<[^>]*>)?\(\s*['"`]([^'"`]+)['"`]/g
  let m
  while ((m = re.exec(src))) {
    routes.push({ method: m[1].toUpperCase(), path: m[2], file: path.basename(file) })
  }
}

// ── clients ──
const CLIENT_ROOTS = [
  'packages/api/src',
  'packages/ui/src',
  'packages/app-shell/src',
  'packages/app-bridge/src',
  'packages/store/src',
  'apps/web/app',
  'apps/web/lib',
  'apps/desktop/src',
  'apps/desktop/electron',
  'apps/mobile/src',
  'apps/mobile/app',
  'apps/admin/hooks',
  'apps/admin/app',
  'apps/admin/components',
  'apps/admin/lib',
]
const calls = []
for (const root of CLIENT_ROOTS) {
  for (const file of files(ROOT + root)) {
    const src = fs.readFileSync(file, 'utf8')
    // Any string or template that looks like an API path.
    const re =
      /['"`](\/(?:api\/)?[a-z][a-z0-9\-_/]*(?:\$\{[^}`]*\}[a-z0-9\-_/]*)*(?:\/[a-z0-9\-_]*)*(?:\.pdf|\.yml)?)(?:\?[^'"`]*)?['"`]/gi
    let m
    while ((m = re.exec(src))) calls.push(m[1])
  }
}
const norm = (p) =>
  ('/' + p.replace(/^\/api\//, '/').replace(/^\//, ''))
    .replace(/\$\{[^}]*\}/g, ':p')
    .replace(/\/+$/, '')
const callSet = new Set(calls.map(norm))
const callList = [...callSet]

function served(route) {
  const bare = norm(route.path)
  const pattern = new RegExp(
    '^' + bare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:[A-Za-z_]+\??/g, '[^/]+') + '$',
  )
  return callList.some((call) => pattern.test(call) || pattern.test(call.replace(/:p/g, 'x')))
}

const INFRA_ONLY_ALLOWLIST = {
  'POST /api/payments/gateway/webhook/:provider': 'External payment gateway HMAC webhook',
  'GET /api/health/db': 'DB HA/fencing health probe',
  'GET /api/health/fencing': 'Writer fencing health probe',
  'GET /api/debug/routes': 'Dev/admin route inspection utility',
  'GET /api/debug/check/:path': 'Dev/admin route check utility',
  'GET /api/debug/info': 'Dev/admin runtime info utility',
  'GET /api/sync/stream': 'SSE sync stream for local-engine',
  'POST /api/sync/lease': 'Local-engine sync lease acquisition',
  'DELETE /api/sync/lease': 'Local-engine sync lease release',
  'GET /api/sync/health': 'Sync subsystem health probe',
  'GET /api/system/metrics': 'Public /docs live CPU/RAM metrics bar',
  'GET /api/system/metrics/stream': 'SSE stream for system metrics',
  'POST /api/oauth/token': 'RFC 6749 OAuth token exchange',
  'POST /api/oauth/revoke': 'RFC 7009 OAuth token revocation',
  'GET /api/updates/:platform/latest.yml': 'Electron auto-updater feed',
  'GET /api/updates/:platform/:fileName': 'Electron auto-updater binary download',
  'GET /api/updates/v2/check': 'Updater-core compatibility check',
  'POST /api/updates/v2/telemetry': 'Updater-core rollout telemetry',
  'GET /api/admin/monitor/stream': 'Admin SSE monitor stream',
  'GET /api/wall/overview': 'TV wall token-authenticated overview',
  'GET /api/public/offline/licence-key': 'Public offline licence verification key',
  'GET /api/public/cms/pages/:locale/:slug': 'Public CMS SSR page fetch',
  'GET /api/public/invoices/:token': 'Public tokenized invoice view',
  'GET /api/public/portal/:token': 'Public customer portal token view',
  'GET /api/public/tasks/:token': 'Public CRM task token view',
  'PATCH /api/public/tasks/:token/status': 'Public CRM task status transition',
  'PATCH /api/public/tasks/:token/customer-outcome': 'Public CRM task outcome submission',
  'GET /api/public/attendance/:token': 'Public attendance kiosk token view',
  'POST /api/public/attendance/:token': 'Public attendance punch',
  'POST /api/public/attendance/:token/phone': 'Public attendance phone punch',
  'POST /api/public/p/:slug/book': 'Public portal booking endpoint (covered by Public Experience)',
  'POST /api/public/p/:slug/inquire': 'Public portal inquiry endpoint',
  'GET /api/public/p/:slug/approve/:token': 'Public portal visual approval token view',
  'POST /api/public/p/:slug/approve/:token': 'Public portal visual approval decision',
  'GET /api/public/p/:slug/group/:token': 'Public portal group buying token view',
  'POST /api/public/p/:slug/group/:token': 'Public portal group buying join',
  'GET /api/public/p/:slug/passport/:token': 'Public portal passport token view',
  'POST /api/public/p/:slug/passport/:token/transfer': 'Public portal passport transfer',
  'POST /api/public/booking-page/:slug/hold': 'Public booking slot hold endpoint',
  'GET /api/workspaces/:id/brand-assets/:assetType/content':
    'Signed <img> URL served directly by browser',
  'POST /api/events/emit': 'Internal/automation event emission',
  'POST /api/events/process': 'Background event worker trigger',
  'POST /api/events/seed': 'Internal event seed helper',
  'POST /api/events/cleanup': 'Background event retention cleanup',
  'POST /api/audit/log': 'Internal audit log ingestion endpoint',
  'POST /api/permissions/seed': 'Workspace default permission seeder',
  'POST /api/permissions/check': 'Programmatic permission check API',
  'POST /api/notifications/outbox': 'Background notification outbox worker',
  'POST /api/custom-reports/scheduled/trigger': 'Scheduled report cron trigger',
  'GET /api/odata/:dataset': 'External BI OData feed',
  'POST /api/admin/capacity/benchmarks/run': 'Admin capacity benchmark CLI/job runner',
  'GET /api/admin/webhook-events': 'Admin webhook inspection feed',
}

const missing = routes.filter((route) => route.path.startsWith('/api/') && !served(route))
const unexplained = missing.filter(
  (route) =>
    !Object.prototype.hasOwnProperty.call(INFRA_ONLY_ALLOWLIST, `${route.method} ${route.path}`),
)
const byFile = {}
for (const route of missing) (byFile[route.file] ||= []).push(route.method + ' ' + route.path)
console.log(
  'routes:',
  routes.length,
  '· client path strings:',
  callSet.size,
  '· with no caller:',
  missing.length,
  '· unexplained:',
  unexplained.length,
)
for (const file of Object.keys(byFile).sort()) {
  console.log('\n' + file)
  for (const line of byFile[file]) {
    const tag = Object.prototype.hasOwnProperty.call(INFRA_ONLY_ALLOWLIST, line)
      ? ' [INFRA_ONLY]'
      : ' [UNEXPLAINED]'
    console.log('  ' + line + tag)
  }
}
if (process.argv.includes('--strict') && unexplained.length > 0) {
  console.error(
    `\nFAIL: ${unexplained.length} unwired route(s) missing caller or INFRA_ONLY allowlist entry.`,
  )
  process.exit(1)
}
