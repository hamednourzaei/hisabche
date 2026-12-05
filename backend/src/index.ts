// ============================================
// backend/src/index.ts — Hisabche API Server v2.5
// FIXED: workspaceRoutes import — use default import
// FIXED: notificationRoutes — properly registered
// FIXED: debugRoutes — properly registered
// FIXED (v2.5): Removed global HTTP-level cache layer.
// FIXED (v2.6): accountingRoutes registered with prefix '/api/accounting'
//   to match what the frontend hooks actually request. Previously
//   accounting routes were defined as /api/accounts, /api/journal etc.
//   but the frontend requests /accounting/accounts, /accounting/journal
//   etc. (with baseURL /api). This prefix solves the mismatch without
//   touching any other route's registration pattern.
// ============================================

// MUST be first: `./db` reads SUPABASE_URL at import time, and imports are
// evaluated before any statement in this module's body. The `dotenv.config()`
// call further down therefore ran *after* db.ts had already thrown, so the
// server could never start from a local .env file — only from real environment
// variables, as on Render. Importing for side effects here loads .env before
// any other module is evaluated.
import 'dotenv/config'

import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import cors, { type FastifyCorsOptions } from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import { SharedRateLimitStore } from './utils/shared-rate-limit-store'
import { cacheService } from './services/cache.service'
import {
  registerInstanceAdminRoutes,
  registerSystemMetricsRoutes,
} from './routes/system-metrics.routes'
import { databaseHaRoutes } from './routes/database-ha.routes'
import { bindDefaultDistributedLeaseStore } from './db/fencing'
import { pressureMonitor } from './runtime/pressure'
import { assertNoTestMarkersInProduction, markTestRuntime } from './runtime/test-runtime'
import {
  enableMaintenanceRefresh,
  noteRequestForMaintenance,
  writeBlockReason,
} from './runtime/maintenance-mode'
import {
  adminInfrastructureService,
  enableInfrastructureRefresh,
  noteRequestForInfrastructure,
} from './services/admin/admin-infrastructure.service'
import { startInstanceHeartbeat } from './services/instance-registry'
import { MONITOR_BANNER_CSS, MONITOR_BANNER_JS } from './docs/monitor-banner'
import compress from '@fastify/compress'
import { constants as zlibConstants } from 'node:zlib'
import { COMPRESSIBLE_TYPES } from './utils/compress-types'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'

// ──────────────────────────────────────────────
// Middleware
// ──────────────────────────────────────────────
import { authenticate } from './middleware/auth.middleware'
import { correlateRequests } from './middleware/correlation.middleware'
import { adminRateLimitHook } from './middleware/admin-rate-limit.middleware'
import { registerTenantBudget } from './middleware/tenant-budget.middleware'
import { supabase } from './db'

// ──────────────────────────────────────────────
// Routes
// ──────────────────────────────────────────────
import { authRoutes } from './routes/auth.routes'
import { emailOtpRoutes } from './routes/email-otp.routes'
import { guideProgressRoutes } from './routes/guide-progress.routes'
import { dashboardKpisRoutes } from './routes/dashboard-kpis.routes'
import { userStateRoutes } from './routes/user-state.routes'
import { syncRoutes } from './routes/sync.routes'
import { syncStreamRoutes } from './routes/sync-stream.routes'
import cmsRoutes from './routes/cms.routes'
import { invoiceRoutes } from './routes/invoice.routes'
import { invoicePdfRoutes } from './routes/invoice-pdf.routes'
import { invoicePublicRoutes } from './routes/invoice-public.routes'
import { updatesRoutes } from './routes/updates.routes'
import { updatesV2Routes } from './routes/updates-v2.routes'
import { productRoutes } from './routes/product.routes'
import { customerRoutes } from './routes/customer.routes'
import { customerProfileRoutes } from './routes/customer-profile.routes'
import { transactionRoutes } from './routes/transaction.routes'
import { warehouseRoutes } from './routes/warehouse.routes'
import { warehouseMapRoutes } from './routes/warehouse-map.routes'
import { payrollPdfRoutes } from './routes/payroll-pdf.routes'
import { paymentWebhookRoutes } from './routes/payment-webhook.routes'
import { inventoryReservationRoutes } from './routes/inventory-reservations.routes'
import { cycleCountRoutes } from './routes/cycle-count.routes'
import { unitsRoutes } from './routes/units.routes'
import { aiChatRoutes } from './routes/ai-chat.routes'
import { aiPipelineRoutes } from './routes/ai-pipeline.routes'
import { productUnitsRoutes } from './routes/product-units.routes'
import { currenciesRoutes } from './routes/currencies.routes'
import { inventoryInsightsRoutes } from './routes/inventory-insights.routes'
import { intelligenceForecastRoutes } from './routes/intelligence-forecast.routes'
import { humanResourcesRoutes } from './routes/human-resources.routes'
import { projectRoutes } from './routes/project.routes'
import { rollCuttingRoutes } from './routes/roll-cutting.routes'
import { workspaceRoutes } from './routes/workspace.routes'
import { permissionRoutes } from './routes/permission.routes'
import auditRoutes from './routes/audit.routes'
import { eventRoutes } from './routes/event.routes'
import analyticsRoutes from './routes/analytics.routes'
import { aiRoutes } from './routes/ai.routes'
import { accountingRoutes } from './routes/accounting.routes'
import { inventoryCostingRoutes } from './routes/inventory-costing.routes'
import { paymentsRoutes } from './routes/payments.routes'
import { conflictRoutes } from './routes/conflict.routes'
import { governanceRoutes } from './routes/governance.routes'
import { branchRoutes } from './routes/branch.routes'
import { supplierRoutes } from './routes/supplier.routes'
import { personalizationRoutes } from './routes/personalization.routes'
import { rulesRoutes } from './routes/rules.routes'
import { intelligenceRoutes } from './routes/intelligence.routes'
import { taxRoutes } from './routes/tax.routes'
import { posRoutes } from './routes/pos.routes'
import { financeOpsRoutes } from './routes/finance-ops.routes'
import { operationsRoutes } from './routes/operations.routes'
import { migrationRoutes } from './routes/migration.routes'
import { crmRoutes } from './routes/crm.routes'
import { manufacturingRoutes } from './routes/manufacturing.routes'
import { automationRoutes } from './routes/automation.routes'
import { escalationRoutes } from './routes/escalation.routes'
import { compensationRoutes } from './routes/compensation.routes'
import { savedViewsRoutes } from './routes/saved-views.routes'
import { analysisRoutes } from './routes/analysis.routes'
import { installmentRoutes } from './routes/installments.routes'
import { attendanceRoutes } from './routes/attendance.routes'
import { browserOrigins } from './utils/browser-origins'
import { attendanceLinkRoutes } from './routes/attendance-link.routes'
import { attendanceDeviceRoutes } from './routes/attendance-device.routes'
import { promotionRoutes } from './routes/promotions.routes'
import { priceListRoutes } from './routes/price-lists.routes'
import { loyaltyCreditRoutes } from './routes/loyalty-credit.routes'
import { lateFeeRoutes } from './routes/late-fees.routes'
import { translateRoutes } from './routes/translate.routes'
import { ingestRoutes } from './routes/ingest.routes'
import { notesRoutes } from './routes/notes.routes'
import { financingRoutes } from './routes/financing.routes'
import { customFieldRoutes } from './routes/custom-fields.routes'
import { customReportRoutes } from './routes/custom-reports.routes'
import { snapshotRoutes } from './routes/snapshots.routes'
import { mcpRoutes } from './routes/mcp.routes'
import { campaignRoutes } from './routes/campaigns.routes'
import { purchasingRoutes } from './routes/purchasing.routes'
import { billingRoutes } from './routes/billing.routes'
import { walletRoutes } from './routes/wallet.routes'
import { marketRoutes } from './routes/market.routes'
import { marketPublicRoutes } from './routes/market-public.routes'
import { productImagesRoutes } from './routes/product-images.routes'
import { referralRoutes } from './routes/referral.routes'
import { blogRoutes, isPublicBlogRequest } from './routes/blog.routes'
import { workflowRoutes } from './routes/workflow.routes'
import { notificationRoutes } from './routes/notification.routes'
import { debugRoutes } from './routes/debug.routes'
// ✅ اضافه کردن Activity Routes
import { activityRoutes } from './routes/activity.routes'
import { variantRoutes } from './routes/variant.routes'
import { repairRoutes } from './routes/repair.routes'
import { exchangeRoutes } from './routes/exchange.routes'
import { salonRoutes } from './routes/salon.routes'
import { workspaceProfileRoutes } from './routes/workspace-profile.routes'
import { contractsRoutes } from './routes/contracts.routes'
import { qualityRoutes } from './routes/quality.routes'
import { metalRatesRoutes } from './routes/metal-rates.routes'
import { fitmentRoutes } from './routes/fitment.routes'
import { warrantyRoutes } from './routes/warranty.routes'
import { invoiceReturnRoutes } from './routes/invoice-return.routes'
import { packageCreditsRoutes } from './routes/package-credits.routes'
import { serviceDeliveryRoutes } from './routes/service-delivery.routes'
import { orderDepositRoutes } from './routes/order-deposit.routes'
import { transportRoutes } from './routes/transport.routes'
import { appointmentRoutes } from './routes/appointment.routes'
import { projectDeliveriesRoutes } from './routes/project-deliveries.routes'
import { operationalCalendarRoutes } from './routes/operational-calendar.routes'
import { agricultureRoutes } from './routes/agriculture.routes'
import { tableServiceRoutes } from './routes/table-service.routes'
import { verticalOpsRoutes } from './routes/vertical-ops.routes'
import { odataRoutes } from './routes/odata.routes'
import adminRoutes from './routes/admin.routes'
import adminSecurityRoutes from './routes/admin-security.routes'
import adminCustomersRoutes from './routes/admin-customers.routes'
import adminBillingRoutes from './routes/admin-billing.routes'
import adminOfflineRoutes from './routes/admin-offline.routes'
import adminOpsRoutes from './routes/admin-ops.routes'
import adminSecretsRoutes from './routes/admin-secrets.routes'
import adminGatewaysRoutes from './routes/admin-gateways.routes'
import adminMonitorRoutes from './routes/admin-monitor.routes'
import capacityRoutes from './routes/capacity.routes'
import adminAiRoutes from './routes/admin-ai.routes'
import adminInsightsRoutes from './routes/admin-insights.routes'
import adminInfrastructureRoutes from './routes/admin-infrastructure.routes'
import {
  RouteMetricsCollector,
  currentInstanceSample,
  supabaseMetricsSink,
} from './services/monitoring/route-metrics'
import { sampleCoreGauges } from './services/monitoring/core-gauges'
import { coreForRoute } from './services/monitoring/core-registry'
import { createSampler } from './utils/system-metrics'
import { cloudMigrationRoutes } from './routes/cloud-migration.routes'
import { developerRoutes } from './routes/developer.routes'
import { ordersRoutes } from './routes/orders.routes'
import { isPublicApiPath, storefrontRoutes } from './routes/storefront.routes'
import { customerPortalRoutes } from './routes/customer-portal.routes'
import { engagementRoutes } from './routes/engagement.routes'
import { publicExperienceRoutes } from './routes/public-experience.routes'
import { coreOpsExtensionsRoutes } from './routes/core-ops-extensions.routes'
import { omegaCoreEnginesRoutes } from './routes/omega-core-engines.routes'
import { oauthRoutes } from './routes/oauth.routes'
import { marketplaceRoutes } from './routes/marketplace.routes'
import { sandboxRoutes } from './routes/sandbox.routes'
import { PUBLISHABLE_KEY_HEADER } from '@hisabche/validation'
import {
  API_KEY_RATE_LIMIT_PER_MINUTE,
  isApiKeyBucket,
  rateLimitBucket,
} from './services/developer/developer.domain'
import { developerService } from './services/developer/developer.service'

// ──────────────────────────────────────────────
// Plugins & Scheduler
// ──────────────────────────────────────────────
import { jobSchedulerPlugin } from './plugins/job-scheduler.plugin'
import { startScheduler } from './scheduler'
import { getMetrics, enterMetricsContext } from './utils/request-metrics'
import { slowestCalls, waitingMs } from './utils/supabase-fetch-metrics'
import { trustedProxies } from './utils/trusted-proxies'

// ──────────────────────────────────────────────
// Environment
// ──────────────────────────────────────────────
// .env is loaded by the `import 'dotenv/config'` at the top of this file — it
// has to happen before any other import, so it cannot live here. dotenv does
// nothing when no .env file exists, which is the case on Render.

const PORT = Number(process.env.PORT || 10000)
// Render needs every interface; a local process (the journey server) may ask for one.
const HOST = process.env.HOST || '0.0.0.0'
const isProduction = process.env.NODE_ENV === 'production'

// ──────────────────────────────────────────────
// Server Instance
// ──────────────────────────────────────────────
const server = Fastify({
  logger: {
    // Tests drive the whole app through inject(); debug-level request logs
    // would bury the actual assertion output.
    level: process.env.VITEST ? 'silent' : isProduction ? 'info' : 'debug',
    ...(isProduction
      ? {}
      : {
          transport: {
            target: 'pino-pretty',
            options: {
              translateTime: 'HH:MM:ss Z',
              ignore: 'pid,hostname',
            },
          },
        }),
  },
  connectionTimeout: 30000,
  // The real client address behind Render's load balancer and Cloudflare —
  // and ONLY behind them. See utils/trusted-proxies.ts.
  trustProxy: trustedProxies(),
  // Logos and stamps are sent inline as base64 data URIs, which inflate the
  // payload by ~33%. Fastify's 1 MB default meant any photo over ~750 KB — an
  // ordinary phone camera shot — was rejected with a bare 413 before it ever
  // reached validation. 8 MB covers a full-resolution image with headroom.
  bodyLimit: 8 * 1024 * 1024,
})

// ──────────────────────────────────────────────
// STARTUP LOGGING
// ──────────────────────────────────────────────
server.log.info(`🚀 Starting Hisabche API v2.5...`)
server.log.info(`📦 Environment: ${process.env.NODE_ENV || 'development'}`)

// ──────────────────────────────────────────────
// 1. PERFORMANCE MONITORING MIDDLEWARE
// ──────────────────────────────────────────────
let inflightRequests = 0

// V63 · M-1/M-2 — one in-memory collector per process. Observations are
// bucketed by route TEMPLATE and minute; `start()` flushes the closed minutes
// every fifteen seconds. Nothing is written per request.
const systemSampler = createSampler(() => inflightRequests)
const routeMetrics = new RouteMetricsCollector({
  sink: supabaseMetricsSink,
  sample: () => {
    const pressure = pressureMonitor.snapshot()
    return currentInstanceSample(systemSampler(), pressure)
  },
  // Job queue + database vitals: one exact-count sample per closed minute,
  // inside the SAME flush — never a second sampler (mission §5.3).
  gauges: () => sampleCoreGauges(),
})

/**
 * Uncount a request exactly once, however it ended.
 *
 * ⚠️ onResponse DOES NOT RUN for a reply that was hijacked (the /docs metrics
 * stream) or whose client went away mid-request (a closed tab, a cancelled
 * query). Counted only there, every such request stayed «in flight» forever:
 * the counter only grew, and inflightAtStart in the perf log — 14 on a quiet
 * server — was mostly ghosts. The raw response's 'close' fires in every case.
 */
// Per-request bookkeeping kept beside the request, not as untyped fields on it.
const requestStartedAt = new WeakMap<object, number>()
const countedInflight = new WeakSet<object>()
/** The business core this request belongs to — paired begin/end for inflight. */
const requestCore = new WeakMap<object, string>()

function releaseInflight(request: object): void {
  if (!countedInflight.has(request)) return
  countedInflight.delete(request)
  inflightRequests = Math.max(0, inflightRequests - 1)
  const coreId = requestCore.get(request)
  if (coreId !== undefined) {
    requestCore.delete(request)
    routeMetrics.endOperation(coreId)
  }
}

function elapsedSince(request: object): number {
  return Date.now() - (requestStartedAt.get(request) ?? Date.now())
}

/**
 * This hook runs BEFORE the CORS plugin is registered (inside buildServer), so a 503 it sends
 * had no Access-Control-Allow-Origin: the browser reported a «CORS error», the web app could
 * not read the 503 or its Retry-After, and the person saw a network failure instead of «busy,
 * try again». Found by the browser journeys (14 Nov 2026). The SAME allow-list as APP_CORS.
 * Guard: overload-503-cors.test.ts
 */
function exposeToBrowser(request: FastifyRequest, reply: FastifyReply): void {
  const origin = request.headers.origin
  if (!origin || !browserOrigins(isProduction).includes(origin)) return
  reply.header('Access-Control-Allow-Origin', origin)
  reply.header('Access-Control-Allow-Credentials', 'true')
  reply.header('Vary', 'Origin')
}

/** Requests a minute, per client address, for a request that carries a session (see 6.4). */
const SIGNED_IN_RATE_LIMIT_PER_MINUTE = 300
/** Requests a minute, per client address, without one. */
const ANONYMOUS_RATE_LIMIT_PER_MINUTE = 100

server.addHook('onRequest', async (request, reply) => {
  requestStartedAt.set(request, Date.now())
  // context شمارنده‌ی کوئری را برای این درخواست فعال می‌کند.
  enterMetricsContext(inflightRequests)
  inflightRequests += 1
  countedInflight.add(request)
  // Core attribution at the operation boundary: routing has already resolved
  // the template, so the inflight gauge is per business core, not per URL.
  const coreId = coreForRoute(request.routeOptions?.url ?? '(unmatched)').id
  requestCore.set(request, coreId)
  routeMetrics.beginOperation(coreId)
  reply.raw.once('close', () => releaseInflight(request))

  const pathOnly = request.url.split('?')[0]
  if (
    request.method !== 'OPTIONS' &&
    pathOnly !== '/ready' &&
    pathOnly !== '/health' &&
    pathOnly !== '/metrics'
  ) {
    const pressure = pressureMonitor.snapshot()
    if (pressure.overloaded) {
      exposeToBrowser(request, reply)
      reply.header('Retry-After', String(pressure.retryAfterSeconds))
      return reply.status(503).send({
        error: 'SERVICE_OVERLOADED',
        reason: pressure.reason,
        retryAfterSeconds: pressure.retryAfterSeconds,
      })
    }
    // V63 #68 — the same 503, now also raised by the owner's maintenance switch
    // (runtime/maintenance-mode.ts). Admin and sign-in routes stay writable
    // during maintenance so the switch can always be turned back off.
    noteRequestForMaintenance()
    noteRequestForInfrastructure()
    const writeBlocked = writeBlockReason(request.method, pathOnly ?? '')
    if (writeBlocked) {
      exposeToBrowser(request, reply)
      const notice = adminInfrastructureService.getSettings().maintenanceNotice.trim()
      return reply.status(503).send({
        error: 'SERVICE_READ_ONLY',
        reason: writeBlocked,
        message:
          writeBlocked === 'maintenance'
            ? notice || 'The service is in maintenance; writes are paused'
            : 'Primary database is temporarily unavailable; writes are paused',
      })
    }
  }
})

server.addHook('onResponse', async (request, reply) => {
  // فاز ۰ — یک خط ساختاریافته به‌ازای هر درخواست، تا بتوان جدول
  // «Endpoint / تعداد Query / زمان DB / زمان کل» را مستقیماً از لاگ Render
  // ساخت. OPTIONS ها حذف می‌شوند چون نویز محض‌اند.
  releaseInflight(request)
  if (request.method === 'OPTIONS') return

  const total = elapsedSince(request)
  const m = getMetrics()
  const db = m?.db

  request.log.info(
    {
      perf: true,
      method: request.method,
      route: request.routeOptions?.url ?? request.url.split('?')[0],
      status: reply.statusCode,
      totalMs: total,
      dbMs: m?.dbTimeMs ?? null,
      queries: m?.queryCount ?? null,

      // `overheadMs` is only meaningful when the database time is measured.
      //
      // Nearly every read in this codebase goes through supabase-js, which is
      // an HTTP call to PostgREST and is NOT counted by `getMetrics()`. So a
      // request reporting `queries: 0` has not necessarily avoided the
      // database — it has avoided the INSTRUMENTED one.
      //
      // The old line subtracted zero and reported the whole 2,043 ms of
      // `GET /api/workspaces` as overhead, which reads as "the time is in
      // middleware or serialisation" and sends whoever acts on it to optimise
      // the wrong layer. Null says "not known", which is the truth.
      // Everything spent waiting on Supabase (PostgREST + RPC + GoTrue). The
      // calls of one request can run in parallel, so this may exceed totalMs.
      supabaseMs: db ? db.restMs + db.rpcMs + db.authMs + db.otherMs : null,
      restCalls: db?.restCalls ?? null,
      restMs: db?.restMs ?? null,
      rpcCalls: db?.rpcCalls ?? null,
      rpcMs: db?.rpcMs ?? null,
      authCalls: db?.authCalls ?? null,
      authMs: db?.authMs ?? null,
      newConnections: db?.newConnections ?? null,
      inflightAtStart: m?.inflightAtStart ?? null,
      slowest: m ? slowestCalls() : null,
      // Wall time with a Supabase call open (parallel calls counted once), and
      // what is left: our own code, serialisation, and waiting for a turn.
      waitingMs: db ? waitingMs() : null,
      overheadMs: db ? Math.max(0, total - waitingMs()) : null,
      dbInstrumented: Boolean(db),

      cacheHits: m?.cacheHits ?? null,
      cacheMisses: m?.cacheMisses ?? null,
      userId: request.userId ?? null,

      // The resolved workspace lives on `request.tenancy`, set by
      // `requireWorkspaceContext`. Reading `request.workspaceId` — a property
      // nothing assigns — logged null on every request ever made, so the logs
      // could never show whether tenancy resolved or which shop a slow query
      // belonged to.
      workspaceId: request.tenancy?.workspaceId ?? null,
    },
    '📊 perf',
  )
})

// Every request made WITH AN API KEY is written to the key's request log
// (docs/developer-platform-02-migration.sql): route PATTERN, status, duration.
// Fire-and-forget — a log must never slow down or fail the response.
server.addHook('onResponse', async (request, reply) => {
  const key = request.apiKey
  if (!key) return
  developerService.recordRequest({
    workspaceId: key.workspaceId,
    keyId: key.id,
    method: request.method,
    route: request.routeOptions.url ?? 'unmatched',
    status: reply.statusCode,
    durationMs: Math.round(reply.elapsedTime),
  })
})

// V63 · M-2 — traffic, per route template. `request.url` is deliberately
// never read: it carries ids, slugs and query strings, and a metric table
// must not be a second copy of customer activity.
server.addHook('onResponse', async (request, reply) => {
  if (request.method === 'OPTIONS') return
  const header = reply.getHeader('content-length')
  const parsed = typeof header === 'number' ? header : Number(header)
  const bytesOut = header === undefined || !Number.isFinite(parsed) ? null : parsed
  const m = getMetrics()
  routeMetrics.observe({
    route: request.routeOptions.url ?? '(unmatched)',
    method: request.method,
    statusCode: reply.statusCode,
    durationMs: reply.elapsedTime,
    bytesOut,
    userId: request.userId ?? undefined,
    workspaceId: request.tenancy?.workspaceId,
    // Measured dependency wait (wall time with a Supabase call open) and the
    // concurrency sample — null/undefined when uninstrumented, never zero.
    dependencyWaitMs: m?.db ? waitingMs() : null,
    inflightAtStart: m?.inflightAtStart ?? undefined,
  })
})

server.addHook('onSend', async (request, reply, payload) => {
  const duration = elapsedSince(request)

  const infra = adminInfrastructureService.getSettings()
  reply.header('X-Response-Time-MS', duration.toString())
  reply.header('X-Content-Type-Options', 'nosniff')
  reply.header('X-Frame-Options', 'DENY')
  reply.header('X-XSS-Protection', '1; mode=block')
  reply.header('X-Hisabche-Edge-Proxy', infra.nginxProxyEnabled ? 'nginx' : 'direct')
  reply.header(
    'X-Hisabche-Rate-Limit',
    infra.rateLimitingEnabled
      ? `${infra.rateLimitRps}r/s;burst=${infra.rateLimitBurst}`
      : 'disabled',
  )
  if (infra.hstsEnabled) {
    reply.header(
      'Strict-Transport-Security',
      `max-age=${infra.hstsMaxAge}; includeSubDomains; preload`,
    )
  }
  const bypassHeaderName = infra.cacheBypassHeader.toLowerCase()
  const headerRequestedBypass = bypassHeaderName
    ? Boolean(request.headers[bypassHeaderName])
    : false
  if (infra.cacheBypassEnabled || headerRequestedBypass) {
    reply.header('X-Hisabche-Cache-Bypass', '1')
    reply.header('Cache-Control', 'no-store')
  }

  if (duration > 500) {
    request.log.warn(`⚠️ SLOW: ${request.method} ${request.url} - ${duration}ms`)
  }

  return payload
})

// ──────────────────────────────────────────────
// 1b. CORRELATION — before authentication so even a 401 can be traced.
// ──────────────────────────────────────────────
server.addHook('onRequest', correlateRequests)

// ──────────────────────────────────────────────
// 2. AUTH MIDDLEWARE
// ──────────────────────────────────────────────
server.addHook('preHandler', async (request, reply) => {
  const url = request.url

  const publicPaths = [
    '/docs',
    '/live',
    '/ready',
    // ⚠️ A CRAWLER CANNOT AUTHENTICATE.
    //
    // Search Console reported `robots.txt` on this host as «Blocked due to
    // unauthorized request (401)» — the global auth hook below was answering
    // the one file whose entire purpose is to be readable by anonymous
    // machines. A robots.txt that cannot be fetched is not a permissive
    // robots.txt: Google treats a 401 as «unknown», which is why the API host
    // sat in the report as a crawl error for weeks.
    '/robots.txt',
    '/api/health',
    '/api/slo',
    // Live CPU/RAM percentages for the /docs bar — public by decision (routes/system-metrics.routes.ts).
    '/api/system/metrics',
    '/api/auth/login',
    '/api/auth/signup',
    // ⚠️ The refresh token IS the credential here; there is no valid access
    // token by definition. Without this entry every renewal answered 401.
    '/api/auth/refresh',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    // ⚠️ Deliberately public, and ONLY what is registered under it: the
    // tokenised invoice view (invoice-public.routes.ts), the tokenised CRM task
    // link (crm.routes.ts) and the storefront (storefront.routes.ts), each with
    // its own check. Before this entry the global hook answered 401 to every
    // one of them — the /public-invoice and /public-task pages have never
    // worked for the person the link was sent to (BUG-077). A route added here
    // must be public by design: storefront-orders.test.ts lists them all.
    '/api/public/',
    // ⚠️ The TV wall cannot hold an MFA session. Its credential is a wall
    // token, verified inside every route under `/api/wall/`, and those routes
    // reach aggregate counts only (admin-monitor.routes.ts).
    '/api/wall/',
    // ⚠️ External payment provider webhooks authenticate via raw-body HMAC signatures
    // (`verifyWebhookSignature`), never a user bearer JWT or client x-workspace-id.
    '/api/webhooks/stripe',
    '/api/payments/gateway/webhook/',
  ]

  // Exact-match public endpoints (no prefix matching: `/api/billing/plans` must
  // not open `/api/billing/plans/...` or anything else under billing).
  // The plan list is public by design — `usePlans()` is deliberately not
  // auth-gated so the landing page can quote the same prices `/billing` shows.
  // Without this entry every visitor's pricing section got a 401 and no price.
  // `/api/oauth/token` is called by an app's SERVER with its client secret and
  // a one-time code — there is no user session by definition (RFC 6749 §4.1.3).
  // `/mcp` authenticates the integration credential ITSELF (mcp.routes.ts): this
  // hook would hold an API key to the route allowlist, and the gateway is not a
  // Public API route — it is the door to them. Every tool call it makes goes
  // back through this hook, on a route the allowlist does name.
  // `/api/billing/orders` (POST only — the route is the only one at that exact
  // path) is «buy first, register later»: the handler verifies a token when one
  // is sent and binds the order to it, otherwise issues a claim token (audit L-01).
  const exactPublicPaths = [
    '/api/billing/plans',
    '/api/billing/orders',
    '/api/oauth/token',
    '/api/oauth/revoke',
    '/mcp',
  ]
  const [path, rawQuery = ''] = url.split('?')

  if (publicPaths.some((p) => url.startsWith(p))) return
  if (path !== undefined && exactPublicPaths.includes(path)) return
  // The public blog: reading it, and the view beacon. Signed-in blog routes
  // (comment, like, stars, «me») authenticate in their own preHandler.
  if (path !== undefined && isPublicBlogRequest(request.method, path)) return
  // Brand-asset content URLs rendered inside <img> / CSS url() carry an HMAC
  // signature (?path=...&exp=...&sig=...) verified inside workspace.routes.ts;
  // unsigned requests still require a bearer JWT.
  if (
    request.method === 'GET' &&
    path !== undefined &&
    /^\/api\/workspaces\/[0-9a-f-]{36}\/brand-assets\/(logo|stamp|signature)\/content$/i.test(
      path,
    ) &&
    Boolean(new URLSearchParams(rawQuery).get('sig')?.trim())
  ) {
    return
  }
  if (request.method === 'OPTIONS') return

  await authenticate(request, reply)
})

// ──────────────────────────────────────────────
// 3. HEALTH CHECKS
// ──────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════
// robots.txt
//
// ⚠️ NOTHING ON THIS HOST BELONGS IN A SEARCH INDEX.
//
// It is an API: every path either needs a token or returns somebody's data.
// A crawler that indexes it wastes crawl budget the marketing site needs, and
// any endpoint that ever answers without auth becomes a public search result.
//
// `Disallow: /` is the whole policy, stated once. There is deliberately no
// sitemap line — there is nothing here to find.
// ══════════════════════════════════════════════════════════════════════════
const API_ROBOTS = ['User-agent: *', 'Disallow: /', ''].join('\n')

server.get('/robots.txt', async (_request, reply) =>
  reply
    .type('text/plain; charset=utf-8')
    // A day: long enough to stop re-fetching, short enough that a change to
    // this policy is not stuck in caches for a week.
    .header('Cache-Control', 'public, max-age=86400')
    .send(API_ROBOTS),
)

server.get('/api/health', async () => ({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: process.uptime(),
  env: process.env.NODE_ENV,
  version: '2.5.0',
  // The exact build this instance runs (Render sets it per deploy). During a
  // rolling deploy two instances can differ — this is how to tell.
  commit: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? null,
  // ⚠️ Configured, not connected: REDIS_URL being set says nothing about
  // whether this instance reached Redis. `redisConnected` does.
  cache: process.env.REDIS_URL ? 'redis' : 'memory',
  redisConnected: cacheService.isShared,
}))

registerSystemMetricsRoutes(server, () => inflightRequests)
registerInstanceAdminRoutes(server)
databaseHaRoutes(server)

server.get('/live', async () => ({
  status: 'ok',
  timestamp: new Date().toISOString(),
}))

// The load balancer's question: can this instance serve? It reads the STATUS
// CODE, not the body — so a database it cannot reach is a 503.
//
// ⚠️ This answered 200 with `database: 'disconnected'` in the body: a health
// check would have kept sending traffic to an instance with no database.
// Redis is deliberately NOT part of it: every instance shares the one Redis,
// and without it the backend still serves correctly (uncached, rate limit per
// instance) — failing readiness on it would take every instance out at once.
server.get('/ready', async (_request, reply) => {
  let connected: boolean
  try {
    const { error } = await supabase.from('products').select('id').limit(1)
    connected = !error
  } catch {
    connected = false
  }
  return reply.status(connected ? 200 : 503).send({
    status: connected ? 'ok' : 'error',
    database: connected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  })
})

server.get('/api', async () => ({
  name: 'Hisabche API',
  version: '2.5.0',
  status: 'complete',
  docs: '/docs',
  health: '/api/health',
  live: '/live',
  ready: '/ready',
}))

server.get('/api/slo', async () => ({
  service: 'Hisabche API',
  version: '2.5.0',
  slo: {
    availability: '99.9%',
    p95Latency: '< 200ms',
    p99Latency: '< 500ms',
    errorRate: '< 0.1%',
  },
  timestamp: new Date().toISOString(),
}))

// ──────────────────────────────────────────────
// 4. 404 HANDLER
// ──────────────────────────────────────────────
server.setNotFoundHandler((request, reply) => {
  reply.status(404).send({
    statusCode: 404,
    error: 'Not Found',
    message: `Route ${request.method} ${request.url} not found`,
    path: request.url,
    method: request.method,
  })
})

// ──────────────────────────────────────────────
// 5. ERROR HANDLER
// ──────────────────────────────────────────────
server.setErrorHandler((error, request, reply) => {
  const errorMessage = error instanceof Error ? error.message : String(error)
  const errorStack = error instanceof Error ? error.stack : undefined

  request.log.error({
    message: errorMessage,
    stack: errorStack,
    url: request.url,
    method: request.method,
  })

  const err = error as {
    statusCode?: number
    message?: string
    name?: string
    context?: unknown
  }
  const status = err.statusCode || 500
  const message = err.message || 'Internal Server Error'

  reply.status(status).send({
    statusCode: status,
    error: err.name || 'Error',
    message,
    path: request.url,
    method: request.method,
    // Structured facts a screen needs beside the sentence (e.g. a credit-limit refusal carries the
    // limit, the exposure and the excess). Never a replacement for the message, and never a secret.
    ...(err.context && typeof err.context === 'object' ? { context: err.context } : {}),
  })
})

// ──────────────────────────────────────────────
// 6. START SERVER
// ──────────────────────────────────────────────
/**
 * Register every plugin and route on the server, without listening.
 *
 * Split out of `start()` so tests can build the real application in-process
 * and drive it with `server.inject()`. The previous smoke tests fetched
 * https://hisabche.onrender.com over the network, which made a unit-test run
 * depend on production being up and turned ordinary latency into flaky
 * failures.
 *
 * Registration order is unchanged — plugin order is behaviour in Fastify.
 */
export async function buildServer(options: { testRuntime?: boolean } = {}): Promise<typeof server> {
  // V63 · S-2 — an explicit, irreversible marker. Nothing else can turn the
  // MFA bypass on; a plain VITEST in a production process refuses at start().
  if (options.testRuntime) markTestRuntime()
  else bindDefaultDistributedLeaseStore()

  // ─── 6.1 COMPRESSION ──────────────────────
  await server.register(compress, {
    global: true,
    threshold: 1024,
    // Brotli first for clients that accept it (every browser, Electron, RN's
    // fetch). Quality 4, not the library's maximum 11: measured on a 500-row
    // sync page, q11 costs ~80–380 ms per response against ~2 ms for q4, for
    // a size q4 already brings within a few percent (wire-codec.test.ts).
    encodings: ['br', 'gzip', 'deflate'],
    brotliOptions: { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } },
    // The library defaults plus Hisabche Sync Binary. event-stream stays
    // excluded: a compressed SSE stream is buffered and stops being live.
    customTypes: COMPRESSIBLE_TYPES,
  })

  // ─── 6.2 CORS ─────────────────────────────
  const APP_CORS: FastifyCorsOptions = {
    origin: browserOrigins(isProduction),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    // ⚠️ Every custom header a client sends must be listed. `Idempotency-Key`
    // (packages/api/src/hooks/invoices.ts, read in utils/client-request.ts) was
    // missing: the browser's preflight rejected it and POST /api/invoices never
    // left the browser — creating an invoice on the web failed with a CORS error.
    // Guarded by __tests__/cors-allowed-headers.test.ts.
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-client-id',
      'Accept',
      'X-Auth-Transport',
      'Idempotency-Key',
      // Which business the request is for. The client sends it on every
      // request; without it here the browser blocks them all (BUG-006).
      'x-workspace-id',
      'etag',
      'X-Admin-Step-Up-Timestamp',
      'X-Hisabche-Bypass-Cache',
      // The only credential of the TV wall (the wall page of the admin app). Missing,
      // the browser preflight refused every wall request (V63 audit, 12 Nov 2026).
      'x-wall-token',
      'hisabche-publishable-key',
    ],
    // ✅ FIX (کندی): بدون maxAge مرورگر برای هر درخواست یک OPTIONS جداگانه
    // می‌فرستد (در لاگ‌ها به‌وضوح دیده می‌شود). خود OPTIONS سریع است، اما
    // یک رفت‌وبرگشت شبکه‌ی کامل تا سرور اضافه می‌کند. با کش ۲۴ ساعته‌ی
    // preflight، این رفت‌وبرگشت از مسیر تمام درخواست‌های بعدی حذف می‌شود.
    maxAge: 86400,
  }

  // ⚠️ /api/public/ IS CALLED FROM CUSTOMERS' OWN WEBSITES.
  // The storefront, and the invoice / portal / task views a shop may embed.
  // Their origins cannot be listed here: a publishable key carries its own
  // list (storefront.routes.ts), and a token-addressed view is protected by
  // the token, not by who asks. So these paths — and only these — answer any
  // origin, WITHOUT credentials (no cookie or session ever rides along).
  const STOREFRONT_CORS: FastifyCorsOptions = {
    origin: true,
    credentials: false,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-workspace-id',
      'Idempotency-Key',
      PUBLISHABLE_KEY_HEADER,
      // The wall display presents its scoped token as a header; a browser
      // will not send the httpOnly cookie cross-origin without credentials.
      'x-wall-token',
    ],
    maxAge: 86400,
  }

  await server.register(cors, {
    delegator: (request, callback) =>
      callback(null, isPublicApiPath(request.url ?? '') ? STOREFRONT_CORS : APP_CORS),
  })

  // ─── 6.3 SWAGGER ──────────────────────────
  await server.register(swagger, {
    openapi: {
      info: {
        title: 'Hisabche API',
        description: 'Business Operating System API v2.5',
        version: '2.5.0',
        contact: {
          name: 'Hisabche Team',
          email: 'support@hisabche.com',
        },
      },
      servers: [
        {
          url: isProduction ? 'https://api.hisabche.com' : 'http://localhost:10000',
          description: isProduction ? 'Production Server' : 'Development Server',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
      security: [{ bearerAuth: [] }],
    },
  })

  await server.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false,
      persistAuthorization: true,
    },
    staticCSP: true,
    // The live CPU/RAM bar at the top (docs/monitor-banner.ts). Theme files are
    // served from /docs itself, so the strict CSP above allows them.
    theme: {
      css: [{ filename: 'monitor.css', content: MONITOR_BANNER_CSS }],
      js: [{ filename: 'monitor.js', content: MONITOR_BANNER_JS }],
    },
  })

  // ─── 6.4 RATE LIMIT ────────────────────────
  await server.register(rateLimit, {
    // One budget across all instances (Redis), not one per process.
    store: SharedRateLimitStore,
    // An API key has its own bucket and budget (developer.domain.ts).
    // ⚠️ THE BUCKET IS THE ADDRESS, not the person: this hook runs on `onRequest`, before
    // `authenticate`, so `request.userId` is still empty and `keyGenerator` falls back to the
    // IP. Everyone in one shop behind one connection shares it — and one dashboard load is ~33
    // calls, so three page views in a minute answered 429 (browser journeys, 14 Nov 2026).
    // A request that carries a session gets a larger budget; the key stays the IP, so made-up
    // tokens cannot mint fresh buckets. Anonymous traffic keeps 100. Guard: rate-limit-budgets.test.ts
    max: (request, key) =>
      isApiKeyBucket(key)
        ? API_KEY_RATE_LIMIT_PER_MINUTE
        : /^Bearer\s+\S/i.test(String(request.headers.authorization ?? ''))
          ? SIGNED_IN_RATE_LIMIT_PER_MINUTE
          : ANONYMOUS_RATE_LIMIT_PER_MINUTE,
    timeWindow: '1 minute',
    // ⚠️ A CORS preflight is not a request the user made. The plugin hooks
    // `onRequest`, so without this line every `OPTIONS` that `@fastify/cors`
    // answers was counted in the same 100/min budget as the call itself: a
    // page fires 10–20 calls, each with a preflight, and four page views left
    // the app answering 429 to its own shell (`/api/auth/me`,
    // `/api/governance/my-capabilities`, notifications, currency, employees).
    // Live audit B1, 28 Oct 2026.
    allowList: (request) =>
      request.method === 'OPTIONS' || !adminInfrastructureService.getSettings().rateLimitingEnabled,
    keyGenerator: (request) => {
      const userId = request.userId
      return rateLimitBucket(request.headers.authorization, userId || request.ip || 'anonymous')
    },
    errorResponseBuilder: (_request, context) => {
      const afterMs =
        typeof context.after === 'number'
          ? context.after
          : parseInt(String(context.after), 10) || 60000
      // ⚠️ `statusCode` IS WHAT MAKES THIS A 429. The plugin throws whatever
      // this returns; without it the error handler below read «no status» as
      // 500, so every rate-limited request on the server answered «Internal
      // Server Error» instead of «slow down».
      return {
        statusCode: 429,
        code: 'RATE_LIMITED',
        message: 'Too many requests',
        success: false,
        error: 'Too many requests',
        retryAfter: Math.ceil(afterMs / 1000),
        limit: context.max,
      }
    },
  })

  // ⚠️ V63 · S-5 — a tighter budget for the console, on top of the global one
  // (that plugin enforces 100/min for the whole API; an admin session gets 60).
  // Registered as a hook, not a plugin, so it runs before every admin route
  // regardless of which file registered it.
  server.addHook('onRequest', adminRateLimitHook)

  // Part C step 3 (5 Dec 2026): a per-workspace budget on reports, exports and
  // imports, so one business's heavy burst cannot crowd out anyone's sales.
  // Before the routes: it is an onRoute hook (tenant-budget.middleware.ts).
  registerTenantBudget(server)

  // ⚠️ V63 · S-4 — an admin API response is personalised (customer names,
  // balances, sessions). `no-store` keeps it out of every shared cache; the
  // database reads behind it are already uncached for money paths.
  server.addHook('onSend', async (request, reply, payload) => {
    const url = request.url ?? ''
    const path = url.indexOf('?') === -1 ? url : url.slice(0, url.indexOf('?'))
    if (path === '/api/admin' || path.startsWith('/api/admin/')) {
      reply.header('Cache-Control', 'no-store')
    }
    return payload
  })

  // ─── 6.5 REGISTER ROUTES ──────────────────
  server.log.info('📦 Registering routes...')

  await server.register(authRoutes)
  // V54 5.1: email codes — infrastructure, off until EMAIL_OTP_ENABLED=true.
  await server.register(emailOtpRoutes)
  await server.register(guideProgressRoutes)
  await server.register(dashboardKpisRoutes)
  await server.register(userStateRoutes)
  await server.register(syncRoutes)
  await server.register(syncStreamRoutes)
  await server.register(cmsRoutes)
  await server.register(invoiceRoutes)
  await server.register(invoicePdfRoutes)
  await server.register(invoicePublicRoutes)
  // The desktop update feed. Unauthenticated on purpose — see the module.
  await server.register(updatesRoutes)
  await server.register(updatesV2Routes)
  await server.register(productRoutes)
  await server.register(productImagesRoutes)
  await server.register(customerRoutes)
  await server.register(customerProfileRoutes)
  await server.register(transactionRoutes)
  await server.register(warehouseRoutes)
  await server.register(warehouseMapRoutes)
  await server.register(inventoryReservationRoutes)
  await server.register(payrollPdfRoutes)
  await server.register(paymentWebhookRoutes)
  await server.register(cycleCountRoutes)
  await server.register(unitsRoutes)
  await server.register(aiChatRoutes)
  await server.register(aiPipelineRoutes)
  await server.register(productUnitsRoutes)
  await server.register(currenciesRoutes)
  await server.register(inventoryInsightsRoutes)
  await server.register(intelligenceForecastRoutes)
  await server.register(humanResourcesRoutes)
  await server.register(projectRoutes)
  await server.register(rollCuttingRoutes)
  await server.register(workspaceRoutes)
  await server.register(permissionRoutes)
  await server.register(auditRoutes)
  await server.register(eventRoutes)
  await server.register(analyticsRoutes)
  await server.register(aiRoutes)
  // ✅ FIXED (v2.6): accountingRoutes با prefix ثبت می‌شود
  await server.register(accountingRoutes, { prefix: '/api/accounting' })
  await server.register(inventoryCostingRoutes, { prefix: '/api/inventory' })
  await server.register(paymentsRoutes, { prefix: '/api/payments' })
  await server.register(conflictRoutes, { prefix: '/api/conflicts' })
  await server.register(governanceRoutes, { prefix: '/api/governance' })
  await server.register(branchRoutes, { prefix: '/api/branches' })
  await server.register(supplierRoutes, { prefix: '/api/suppliers' })
  await server.register(personalizationRoutes, { prefix: '/api/personalization' })
  await server.register(rulesRoutes, { prefix: '/api/rules' })
  await server.register(intelligenceRoutes, { prefix: '/api/intelligence' })
  await server.register(taxRoutes, { prefix: '/api/tax' })
  await server.register(posRoutes, { prefix: '/api/pos' })
  await server.register(financeOpsRoutes, { prefix: '/api/finance' })
  await server.register(operationsRoutes, { prefix: '/api/operations' })
  await server.register(migrationRoutes, { prefix: '/api/migrations' })
  await server.register(crmRoutes)
  await server.register(manufacturingRoutes)
  await server.register(automationRoutes)
  await server.register(escalationRoutes)
  await server.register(compensationRoutes)
  await server.register(savedViewsRoutes)
  await server.register(analysisRoutes)
  await server.register(installmentRoutes)
  await server.register(attendanceRoutes)
  // An employee's personal attendance link, and the page behind it (public, by token).
  await server.register(attendanceLinkRoutes)
  // Fingerprint / face / card terminals: the registry, and the door their
  // events come in by (public, by device key).
  await server.register(attendanceDeviceRoutes)
  await server.register(promotionRoutes)
  await server.register(priceListRoutes)
  await server.register(loyaltyCreditRoutes)
  await server.register(lateFeeRoutes)
  await server.register(translateRoutes)
  await server.register(ingestRoutes)
  await server.register(notesRoutes)
  await server.register(financingRoutes)
  await server.register(customFieldRoutes)
  await server.register(customReportRoutes)
  await server.register(snapshotRoutes)
  await server.register(mcpRoutes)
  await server.register(campaignRoutes)
  await server.register(purchasingRoutes)
  await server.register(workflowRoutes)
  await server.register(variantRoutes)
  // QA document packs (10 Nov 2026): repair slips, money changer, salon.
  await server.register(repairRoutes)
  await server.register(exchangeRoutes)
  await server.register(salonRoutes)
  await server.register(workspaceProfileRoutes)
  await server.register(contractsRoutes)
  await server.register(qualityRoutes)
  await server.register(metalRatesRoutes)
  await server.register(fitmentRoutes)
  await server.register(warrantyRoutes)
  await server.register(invoiceReturnRoutes)
  await server.register(packageCreditsRoutes)
  await server.register(serviceDeliveryRoutes)
  await server.register(orderDepositRoutes)
  await server.register(transportRoutes)
  await server.register(appointmentRoutes)
  await server.register(projectDeliveriesRoutes)
  await server.register(operationalCalendarRoutes)
  await server.register(agricultureRoutes)
  await server.register(verticalOpsRoutes)
  await server.register(tableServiceRoutes)
  await server.register(odataRoutes)

  // ✅ ثبت Route‌های دیباگ (فقط برای دیباگ)
  await server.register(debugRoutes)

  // ✅ ثبت Route‌های Notification
  await server.register(notificationRoutes)

  // ✅ ثبت Route‌های Activity
  await server.register(activityRoutes)

  await server.register(jobSchedulerPlugin)
  await server.register(billingRoutes)
  await server.register(walletRoutes)
  await server.register(marketRoutes)
  await server.register(marketPublicRoutes)
  await server.register(referralRoutes)
  await server.register(blogRoutes)
  // API keys and outbound webhooks (docs/developer-platform-migration.sql).
  await server.register(developerRoutes)
  // Sales orders + storefront settings; and the public storefront API.
  await server.register(ordersRoutes)
  await server.register(storefrontRoutes)
  // Customer portal links, and the portal itself (public, by token).
  await server.register(customerPortalRoutes)
  // Core C10 — 10 Customer Engagement Micro-Engines & Public Portal (/p/:slug/*).
  await server.register(engagementRoutes)
  await server.register(publicExperienceRoutes)
  // Core Ops Extensions — Cross-sell, Joint Cost, Cold Storage, Checklists, Shelf Labels.
  await server.register(coreOpsExtensionsRoutes)
  // OMEGA 500 Core Engines — Fraud, IFRS 16, Customs, SSP, Dropship, Transfer Pricing, Utilities, Carbon.
  await server.register(omegaCoreEnginesRoutes)
  // OAuth apps, consent, the token endpoint, the marketplace and its review.
  await server.register(oauthRoutes)
  await server.register(marketplaceRoutes)
  await server.register(sandboxRoutes)
  await server.register(adminRoutes)
  await server.register(adminSecurityRoutes)
  await server.register(adminCustomersRoutes)
  await server.register(adminBillingRoutes)
  await server.register(adminOfflineRoutes)
  await server.register(adminOpsRoutes)
  await server.register(adminSecretsRoutes)
  await server.register(adminGatewaysRoutes)
  await server.register(adminMonitorRoutes)
  await server.register(capacityRoutes)
  await server.register(adminAiRoutes)
  await server.register(adminInsightsRoutes)
  await server.register(adminInfrastructureRoutes)
  await server.register(cloudMigrationRoutes)

  server.log.info('✅ All routes registered successfully')

  return server
}

async function start() {
  try {
    // V63 · S-2 — a production process must never carry a test marker: that is
    // the switch that removes platform-admin MFA. Fail before binding a port.
    const markerCheck = assertNoTestMarkersInProduction()
    if (!markerCheck.ok) {
      console.error(`[startup] refusing to start: ${markerCheck.reason}`)
      process.exit(1)
    }

    if (process.env.NODE_ENV === 'production' && process.env.FENCING_ALLOW_LOCAL_ONLY !== '1') {
      bindDefaultDistributedLeaseStore()
    }

    await buildServer()
    // V63 #68 — only a real process mirrors the maintenance switch; a test that
    // builds a server never reads a row it did not seed.
    enableMaintenanceRefresh()
    enableInfrastructureRefresh()

    // ─── 6.6 START LISTENING ──────────────────
    await server.listen({ port: PORT, host: HOST })

    console.log(`\n🚀 Server running on ${HOST}:${PORT} — v2.5`)
    console.log(`📚 Swagger UI: /docs`)
    console.log(`💚 Health: /api/health | /live | /ready`)
    console.log(
      `🔍 Cache: per-route only (cacheMiddleware), global HTTP cache layer removed in v2.5`,
    )
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}\n`)

    // ─── 6.7 START SCHEDULER ──────────────────
    startScheduler()
    // The admin «servers» page reads these (services/instance-registry.ts).
    startInstanceHeartbeat(() => inflightRequests)

    // V63 · M-1 — without this the event-loop snapshot is always 0.
    pressureMonitor.start()

    // V63 · M-2 — flush CLOSED minutes only. Within one minute this is a
    // no-op, so a slow or fast timer cannot double-count.
    const metricsFlush = setInterval(() => {
      void routeMetrics.flushClosedMinutes().catch((err: unknown) => {
        server.log.warn({ err }, 'route metrics flush failed')
      })
    }, 15_000)
    metricsFlush.unref()
  } catch (err) {
    const error = err as Error
    server.log.error(error)
    process.exit(1)
  }
}

// ──────────────────────────────────────────────
// 7. GRACEFUL SHUTDOWN
// ──────────────────────────────────────────────
async function shutdown(signal: string) {
  try {
    server.log.info(`Received ${signal}, shutting down...`)
    await server.close()
    process.exit(0)
  } catch (err) {
    const error = err as Error
    server.log.error(error)
    process.exit(1)
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

// ─── Start ────────────────────────────────────
// Tests import this module to build the app and drive it with `inject()`;
// binding a port and starting the scheduler there would be both unnecessary and
// flaky. Production is untouched — `VITEST` is only ever set by the test runner.
if (!process.env.VITEST) {
  start()
}

export default server
