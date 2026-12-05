// ============================================
// backend/src/routes/api/analytics.routes.ts
// FIXED: Reduced cache TTL for real-time updates
// ============================================

import { resolveTimeZone } from '../utils/local-day'
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { sendFailure } from '../errors/http-failure'
import { AnalyticsService } from '../services/analytics.service'
import { OrderDepositService } from '../services/sales/order-deposit.service'
import { authenticate } from '../middleware/auth.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { requireOnboardingComplete } from '../middleware/onboarding.middleware'
import { cacheMiddleware } from '../middleware/cache.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { holds } from '../services/authorization'
import {
  DASHBOARD_FIGURE_GROUPS,
  hiddenDashboardGroups,
  maskDashboardKpis,
} from '../services/analytics/dashboard-visibility.domain'
import { toJsonSchema } from '../utils/json-schema'
import { IndustryDashboardService } from '../services/analytics/industry-dashboard.service'
import {
  TRADE_TODAY_PARTS,
  TradeTodayService,
  type TradeTodayPart,
} from '../services/analytics/trade-today.service'

// ═══════════════════════════════════════════════════════════
// ✅ Production Schemas
// ═══════════════════════════════════════════════════════════

const SalesSummarySchema = z.object({
  totalRevenue: z.number(),
  totalInvoices: z.number(),
  averageInvoiceValue: z.number(),
  totalPaid: z.number(),
  totalUnpaid: z.number(),
  byCurrency: z.record(z.number()),
  // dashboard-fx-01: true when the figures above are in the books currency at
  // each invoice's rate; how many invoices could not be converted (left out).
  convertedToBooks: z.boolean().default(false),
  unconvertedInvoices: z.number().default(0),
  byPeriod: z.array(
    z.object({
      period: z.string(),
      revenue: z.number(),
      count: z.number(),
    }),
  ),
  topProducts: z.array(z.any()),
  topCustomers: z.array(z.any()),
  chartData: z.array(
    z.object({
      label: z.string(),
      value: z.number(),
      date: z.string(),
      // ✅ FIX: سرویس این دو فیلد را محاسبه می‌کرد، ولی چون در schema نبودند
      // Zod (که کلیدهای ناشناخته را strip می‌کند) آن‌ها را از پاسخ حذف می‌کرد.
      // نتیجه: خط «فاکتورها» و «مشتریان» در نمودار هیچ داده‌ای نداشت و تیک
      // زدنشان هیچ خطی اضافه نمی‌کرد. optional است چون مسیر fallback
      // (chartData: []) این فیلدها را ندارد.
      invoiceCount: z.number().optional(),
      customerCount: z.number().optional(),
    }),
  ),
})

const DashboardKPIsSchema = z.object({
  todaySales: z.number(),
  todayInvoices: z.number(),
  monthlyRevenue: z.number(),
  monthlyGrowth: z.number(),
  pendingPayments: z.number(),
  pendingPaymentsCount: z.number(),
  activeCustomers: z.number(),
  customerGrowth: z.number(),
  lowStockAlerts: z.number(),
  // ✅ FIX: این سه فیلد را سرویس محاسبه می‌کرد، اما چون در schema نبودند هم
  // Zod (.parse) و هم response serialization فست‌فای آن‌ها را حذف می‌کردند —
  // به همین دلیل چهار کارت اول داشبورد همیشه صفر نشان داده می‌شد.
  // default(0) برای زمانی است که کش ۶۰ ثانیه‌ای هنوز آبجکت قدیمی را دارد.
  totalSales: z.number().default(0),
  customerDebt: z.number().default(0),
  warehouseValue: z.number().default(0),
  // How many products are below zero — not subtracted from the value above,
  // named instead (QA-DASH-NEG). null = the database cannot say yet.
  negativeStockProducts: z.number().nullable().default(null),

  // The KPIs above sum invoice totals without regard to the currency each
  // invoice is denominated in. That is right for a single-currency workspace
  // and wrong for a mixed one, where 100 USD + 100 AFN was reported as 200.
  // These three carry the honest decomposition. Nothing is converted — the
  // repo has no working exchange-rate source. `.default()` on each so a
  // response still parses while the 60s KPI cache holds a pre-change object.
  byCurrency: z
    .record(
      z.object({
        totalSales: z.number(),
        totalPurchases: z.number(),
        customerDebt: z.number(),
        supplierPayable: z.number(),
        todaySales: z.number(),
        monthlyRevenue: z.number(),
        pendingPayments: z.number(),
      }),
    )
    .default({}),
  currencies: z.array(z.string()).default([]),
  mixedCurrency: z.boolean().default(false),
  // dashboard-fx-01 — see SalesSummarySchema.
  convertedToBooks: z.boolean().default(false),
  unconvertedInvoices: z.number().default(0),
  // Figure groups this person may not be told (dashboard-visibility.domain):
  // their fields are zero AND named here, so the client leaves the card out.
  hidden: z.array(z.enum(DASHBOARD_FIGURE_GROUPS)).default([]),
  // advances-02: money held for customers / paid to suppliers before the
  // invoice, per currency in MINOR units. Not revenue, not expense — a
  // balance. Empty when the person may not see sales or customers.
  openAdvances: z
    .object({ customer: z.record(z.number()), supplier: z.record(z.number()) })
    .default({ customer: {}, supplier: {} }),
  // The read failed: «unknown», not «nothing open».
  openAdvancesUnread: z.boolean().default(false),
})

const DateRangeSchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
})

export default async function analyticsRoutes(fastify: FastifyInstance) {
  const analyticsService = new AnalyticsService()
  const depositService = new OrderDepositService()

  // ══════════════════════════════════════════════════════
  // DASHBOARD KPIs
  // ═══════════════════════════════════════════════════════════

  // ✅ FIX: کاهش TTL از 300 به 30 ثانیه
  fastify.get(
    '/api/analytics/dashboard',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        // PART 7: a signed-in but not-yet-onboarded account cannot read the
        // dashboard through the API, by refresh, or by a direct URL. Must run
        // BEFORE the cache so an incomplete user is never served a cached KPI.
        requireOnboardingComplete,
        // Per MEMBER, not per workspace: the answer now depends on what the
        // person may see, and a shared entry would hand one member's figures
        // to the next.
        cacheMiddleware({ scope: 'member', ttl: 30, keyPrefix: 'dashboard' }),
      ],
      schema: {
        response: {
          200: toJsonSchema(DashboardKPIsSchema),
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // The device's zone decides where «today» starts; validated, with an
        // explicit default (utils/local-day.ts).
        const timeZone = resolveTimeZone((request.query as { tz?: unknown } | undefined)?.tz)
        const kpis = await analyticsService.getDashboardKpis(request.tenancy, timeZone)
        // Computed once for the business (the service caches it); what THIS
        // person may be told is decided here, after it.
        const hiddenGroups = hiddenDashboardGroups((capability) =>
          holds(request.tenancy, capability),
        )
        let openAdvances: unknown = { customer: {}, supplier: {} }
        let openAdvancesUnread = false
        if (!hiddenGroups.includes('sales') && !hiddenGroups.includes('customers')) {
          try {
            openAdvances = await depositService.openAdvances(request.tenancy)
          } catch (err) {
            fastify.log.error({ err }, 'open advances not read')
            openAdvancesUnread = true
          }
        }
        const validated = DashboardKPIsSchema.parse({
          ...maskDashboardKpis(kpis as Record<string, unknown>, hiddenGroups),
          openAdvances,
          openAdvancesUnread,
        })
        return reply.send(validated)
      } catch (err) {
        if (err instanceof z.ZodError) {
          fastify.log.error({ err: err.errors }, 'Dashboard validation failed')
          return reply.code(500).send({ error: 'Data validation failed' })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch dashboard KPIs' })
      }
    },
  )

  // ═══════════════════════════════════════════════════════════
  // SALES ANALYTICS
  // ═══════════════════════════════════════════════════════════

  // ✅ FIX: کاهش TTL از 120 به 30 ثانیه
  fastify.get(
    '/api/analytics/sales',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        // The sales series IS the invoices, summed by day.
        requireCapability('invoice.read'),
        cacheMiddleware({ scope: 'workspace', ttl: 30, keyPrefix: 'sales' }),
      ],
      schema: {
        querystring: toJsonSchema(DateRangeSchema),
        response: {
          200: toJsonSchema(SalesSummarySchema),
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const query = request.query as {
          days?: number
          startDate?: string
          endDate?: string
        }

        const today = new Date()
        const startDate =
          query.startDate ||
          new Date(today.getTime() - (query.days || 30) * 24 * 60 * 60 * 1000)
            .toISOString()
            .split('T')[0]
        const endDate = query.endDate || today.toISOString().split('T')[0]

        const dateRange: { startDate: string; endDate: string } = {
          startDate: startDate as string,
          endDate: endDate as string,
        }

        const summary = await analyticsService.getSalesSummary(request.tenancy, dateRange)
        const validated = SalesSummarySchema.parse(summary)
        return reply.send(validated)
      } catch (err) {
        if (err instanceof z.ZodError) {
          fastify.log.error({ err: err.errors }, 'Sales validation failed')
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch sales analytics' })
      }
    },
  )

  // ═══════════════════════════════════════════════════════════
  // INVENTORY ANALYTICS
  // ═══════════════════════════════════════════════════════════

  fastify.get(
    '/api/analytics/inventory',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'workspace', ttl: 60, keyPrefix: 'inventory' }),
      ],
      schema: {
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const summary = await analyticsService.getInventorySummary(request.tenancy)
        return reply.send(summary)
      } catch (err) {
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch inventory analytics' })
      }
    },
  )

  // ═══════════════════════════════════════════════════════════
  // FINANCIAL ANALYTICS
  // ═══════════════════════════════════════════════════════════

  fastify.get(
    '/api/analytics/financial',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'workspace', ttl: 60, keyPrefix: 'financial' }),
      ],
      schema: {
        querystring: toJsonSchema(
          z.object({
            startDate: z.string().optional(),
            endDate: z.string().optional(),
          }),
        ),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const query = request.query as {
          startDate?: string
          endDate?: string
        }

        const today = new Date()
        const startDate =
          query.startDate ||
          new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        const endDate = query.endDate || today.toISOString().split('T')[0]

        const dateRange: { startDate: string; endDate: string } = {
          startDate: startDate as string,
          endDate: endDate as string,
        }

        const summary = await analyticsService.getFinancialSummary(request.tenancy, dateRange)
        return reply.send(summary)
      } catch (err) {
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch financial analytics' })
      }
    },
  )

  // ═══════════════════════════════════════════════════════════
  // V69.5 INDUSTRY DASHBOARD PARTS (member-scoped, read-only)
  // The providers live in IndustryDashboardService; these routes only
  // authenticate, check the capability and send the answer.
  // ═══════════════════════════════════════════════════════════
  const industryDashboard = new IndustryDashboardService()

  /**
   * Which figure group each industry part is about. What hides it is the
   * capability that group already requires in `DASHBOARD_GROUP_REQUIRES` —
   * there is no second list of capabilities here.
   */
  const industryPartGroup = {
    lowStockVariants: 'stock',
    todaySessions: 'sales',
    packageCreditsLow: 'customers',
    openRepairTickets: 'sales',
    // «Today» for the priority trades (trade-today.service.ts, 5 Dec 2026).
    todayAppointments: 'sales',
    openTables: 'sales',
    goldToday: 'stock',
    fxPositions: 'sales',
    contractsDue: 'customers',
    tripsToday: 'sales',
  } as const

  function hiddenFor(request: FastifyRequest, part: keyof typeof industryPartGroup): boolean {
    return hiddenDashboardGroups((capability) => holds(request.tenancy, capability)).includes(
      industryPartGroup[part],
    )
  }

  fastify.get(
    '/api/analytics/dashboard/low-stock-variants',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireOnboardingComplete,
        cacheMiddleware({ scope: 'member', ttl: 30, keyPrefix: 'low-stock-variants' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (hiddenFor(request, 'lowStockVariants')) {
        return reply.send({
          items: [],
          totalLowStock: 0,
          variantsCount: null,
          hidden: true,
          unavailable: false,
        })
      }
      const result = await industryDashboard.lowStockVariants(request.tenancy)
      return reply.send(result)
    },
  )

  fastify.get(
    '/api/analytics/dashboard/today-sessions',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireOnboardingComplete,
        cacheMiddleware({ scope: 'member', ttl: 30, keyPrefix: 'today-sessions' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (hiddenFor(request, 'todaySessions')) {
        return reply.send({
          date: '',
          sessions: [],
          byStatus: {},
          byPractitioner: {},
          totalSessions: 0,
          depositsHeld: [],
          hidden: true,
          unavailable: false,
        })
      }
      const result = await industryDashboard.todaySessions(request.tenancy)
      return reply.send(result)
    },
  )

  fastify.get(
    '/api/analytics/dashboard/package-credits-low',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireOnboardingComplete,
        cacheMiddleware({ scope: 'member', ttl: 30, keyPrefix: 'package-credits-low' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (hiddenFor(request, 'packageCreditsLow')) {
        return reply.send({
          items: [],
          lowCount: 0,
          packagesCount: null,
          hidden: true,
          unavailable: false,
        })
      }
      const result = await industryDashboard.packageCreditsLow(request.tenancy)
      return reply.send(result)
    },
  )

  fastify.get(
    '/api/analytics/dashboard/open-repair-tickets',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireOnboardingComplete,
        cacheMiddleware({ scope: 'member', ttl: 30, keyPrefix: 'open-repair-tickets' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (hiddenFor(request, 'openRepairTickets')) {
        return reply.send({
          items: [],
          byStatus: {},
          totalOpen: 0,
          totalTickets: null,
          hidden: true,
          unavailable: false,
        })
      }
      const result = await industryDashboard.openRepairTickets(request.tenancy)
      return reply.send(result)
    },
  )

  // ─── «Today» for the priority trades (5 Dec 2026) ───────────────────────
  // One route, the part in the path; each part reads the service that owns it.
  const tradeToday = new TradeTodayService()
  fastify.get(
    '/api/analytics/dashboard/trade-today/:part',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireOnboardingComplete,
        cacheMiddleware({ scope: 'member', ttl: 30, keyPrefix: 'trade-today' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = z.object({ part: z.enum(TRADE_TODAY_PARTS) }).safeParse(request.params)
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Unknown part', code: 'VALIDATION_ERROR' })
      }
      const part: TradeTodayPart = parsed.data.part
      if (hiddenFor(request, part)) {
        return reply.send({ part, rows: [], unavailable: false, hidden: true })
      }
      try {
        return reply.send(await tradeToday.read(request.tenancy, part))
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to read today')
      }
    },
  )
}
