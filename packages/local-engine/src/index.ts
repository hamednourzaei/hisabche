// ============================================
// packages/local-engine/src/index.ts
//
// The embedded Hisabche Local Business Engine.
// Dispatches in-memory requests to SQLite-backed route handlers.
// ============================================

import { endpointAvailability, isUnsetValue, type CapabilityKey } from '@hisabche/validation'
import { requireLocalProfileCapability } from './auth'
import { resolveContext } from './context'
import type { LocalDb } from './db'
import { HttpError, OfflineNotAvailableError } from './errors'
import { Router } from './router'
import { registerAccountingRoutes } from './routes/accounting'
import { registerAnalysisRoutes } from './routes/analysis'
import { registerAttendanceRoutes } from './routes/attendance'
import { registerBackupRoutes } from './routes/backup'
import { registerBranchRoutes } from './routes/branches'
import { registerBudgetRoutes } from './routes/budgets'
import { registerCostingRoutes } from './routes/costing'
import { registerCustomerRoutes } from './routes/customers'
import { registerDashboardRoutes } from './routes/dashboard'
import { registerEmployeeRoutes } from './routes/employees'
import { registerExchangeRateRoutes } from './routes/exchange-rates'
import { registerFxTradeDraftRoutes } from './routes/fx-trade-drafts'
import { registerContractRoutes } from './routes/contracts'
import { registerTableServiceRoutes } from './routes/table-service'
import { registerFeedRoutes } from './routes/feed'
import { registerImportRoutes } from './routes/import'
import { registerInsightRoutes } from './routes/insights'
import { registerInstallmentRoutes } from './routes/installments'
import { registerInvoiceReturnsRoutes } from './routes/invoice-returns'
import { registerInvoiceRoutes } from './routes/invoices'
import { registerMeRoutes } from './routes/me'
import { registerPartyStatementRoutes, registerPaymentRoutes } from './routes/payments'
import { registerPayrollRoutes } from './routes/payroll'
import { registerPricingRoutes } from './routes/pricing'
import { registerProductRoutes } from './routes/products'
import { registerPurchasingRoutes } from './routes/purchasing'
import { registerReportRoutes } from './routes/reports'
import { registerShelfRoutes } from './routes/shelves'
import { registerStockInsightRoutes } from './routes/stock-insights'
import { registerTillRoutes } from './routes/till'
import { registerTransferRoutes } from './routes/transfers'
import { registerUnitRoutes } from './routes/units'
import { registerVariantsRoutes } from './routes/variants'
import { registerSerialsRoutes } from './routes/serials'
import { registerBatchesRoutes } from './routes/batches'
import { registerMetalRatesRoutes } from './routes/metal-rates'
import { registerFitmentsRoutes } from './routes/fitments'
import { registerWarrantiesRoutes } from './routes/warranties'
import { registerOrderDepositsRoutes } from './routes/order-deposits'
import { registerSalesOrderRoutes } from './routes/sales-orders'
import { registerProjectRoutes } from './routes/projects'
import { registerRollRoutes } from './routes/rolls'
import { registerPackageCreditsRoutes } from './routes/package-credits'
import { registerCourierDeliveryRoutes } from './routes/courier-deliveries'
import { registerServiceDeliveryRoutes } from './routes/service-delivery'
import { registerBookingsRoutes } from './routes/bookings'
import { registerAppointmentsRoutes } from './routes/appointments'
import { registerTaxRoutes } from './routes/tax'
import { registerWarehouseRoutes } from './routes/warehouses'
import { registerWorkspaceProfileRoutes } from './routes/workspace-profile'
import { registerWorkspaceRoutes } from './routes/workspace'
import { registerAssetRoutes } from './routes/assets'
import { registerAgricultureRoutes } from './routes/agriculture'
import { registerVerticalOpsRoutes } from './routes/vertical-ops'
import { registerManufacturingLocalRoutes } from './routes/manufacturing-local'
import { registerApprovalsLocalRoutes } from './routes/approvals-local'
import type {
  LocalContext,
  LocalEngineRequest,
  LocalEngineResponse,
  RouteHandlerContext,
} from './types'

export * from './auth'
export * from './context'
export * from './db'
export * from './errors'
export * from './export'
export * from './router'
export * from './types'
export * from './services/repair-transitions'
export * from './services/engagement-offline'
export * from './services/core-ops-offline'
export * from './services/omega-core-offline'
export * from './sync'

const LOCAL_ROUTE_PROFILE_GUARDS: ReadonlyArray<readonly [RegExp, readonly CapabilityKey[]]> = [
  [/^\/local-fx(?:\/|$)/, ['currency_exchange']],
  [/^\/local-ops\/crop-cycles(?:\/|$)/, ['crop_cycle']],
  [/^\/local-ops\/livestock-groups(?:\/|$)/, ['livestock_register']],
  [
    /^\/local-ops\/manufacturing-defs(?:\/|$)/,
    ['recipe_bom', 'production_batch', 'quality_inspection', 'cost_allocation'],
  ],
  [/^\/products\/[^/]+\/fitments(?:\/|$)/, ['auto_fitments']],
  [/^\/vehicles(?:\/|$)/, ['auto_fitments']],
  [/^\/local-auto(?:\/|$)/, ['auto_fitments']],
  [/^\/products\/[^/]+\/variants(?:\/|$)/, ['variants']],
  [/^\/warranties(?:\/|$)/, ['serialized_items', 'warranty_claims']],
  [/^\/local-contracts(?:\/|$)/, ['contracts_recurring']],
  [/^\/metal-rates(?:\/|$)/, ['gold_purity', 'gold_trade', 'making_charges']],
  [/^\/local-rolls(?:\/|$)/, ['roll_cutting', 'length_pricing', 'area_pricing']],
  [/^\/local-tables(?:\/|$)/, ['table_service']],
  [/^\/deliveries(?:\/|$)/, ['fleet_dispatch', 'delivery_pod']],
  [/^\/(?:local-)?package-credits(?:\/|$)/, ['package_credits']],
  [/^\/local-projects(?:\/|$)/, ['project_costing', 'timesheet_billing']],
  [
    /^\/service-delivery(?:\/|$)/,
    ['work_queue_sla', 'resource_capacity', 'package_credits', 'clinical_record'],
  ],
  [/^\/resource-bookings(?:\/|$)/, ['resource_capacity', 'clinical_record']],
  [/^\/operations\/serials(?:\/|$)/, ['serialized_items', 'work_queue_sla']],
]

export interface LocalEngine {
  request<T = unknown>(req: LocalEngineRequest): Promise<LocalEngineResponse<T>>
  /** The registered routes — read-only, for tests that must cover the whole table. */
  routeTable(): ReadonlyArray<{ method: string; path: string }>
}

export function createLocalEngine(db: LocalDb): LocalEngine {
  const router = new Router()

  // Register all offline domain modules
  registerProductRoutes(router)
  registerCustomerRoutes(router)
  registerInvoiceRoutes(router)
  registerInvoiceReturnsRoutes(router)
  registerPaymentRoutes(router)
  registerPartyStatementRoutes(router)
  registerWarehouseRoutes(router)
  registerTransferRoutes(router)
  registerShelfRoutes(router)
  registerAccountingRoutes(router)
  registerReportRoutes(router)
  registerCostingRoutes(router)
  registerAnalysisRoutes(router)
  registerPurchasingRoutes(router)
  registerStockInsightRoutes(router)
  registerExchangeRateRoutes(router)
  registerFxTradeDraftRoutes(router)
  registerContractRoutes(router)
  registerTableServiceRoutes(router)
  registerBackupRoutes(router)
  registerWorkspaceRoutes(router)
  registerWorkspaceProfileRoutes(router)
  registerMeRoutes(router)
  registerDashboardRoutes(router)
  registerFeedRoutes(router)
  registerBranchRoutes(router)
  registerImportRoutes(router)
  registerInsightRoutes(router)
  registerUnitRoutes(router)
  registerEmployeeRoutes(router)
  registerPayrollRoutes(router)
  registerAttendanceRoutes(router)
  registerBudgetRoutes(router)
  registerInstallmentRoutes(router)
  registerPricingRoutes(router)
  registerTillRoutes(router)
  registerVariantsRoutes(router)
  registerSerialsRoutes(router)
  registerBatchesRoutes(router)
  registerMetalRatesRoutes(router)
  registerFitmentsRoutes(router)
  registerWarrantiesRoutes(router)
  registerOrderDepositsRoutes(router)
  registerSalesOrderRoutes(router)
  registerProjectRoutes(router)
  registerRollRoutes(router)
  registerPackageCreditsRoutes(router)
  registerCourierDeliveryRoutes(router)
  registerServiceDeliveryRoutes(router)
  registerBookingsRoutes(router)
  registerAppointmentsRoutes(router)
  registerTaxRoutes(router)
  registerAssetRoutes(router)
  registerAgricultureRoutes(router)
  registerVerticalOpsRoutes(router)
  registerManufacturingLocalRoutes(router)
  registerApprovalsLocalRoutes(router)

  return {
    routeTable: () => router.table(),
    async request<T = unknown>(req: LocalEngineRequest): Promise<LocalEngineResponse<T>> {
      try {
        const ctx: LocalContext = resolveContext(db, req.headers, {
          method: req.method,
          path: req.path,
        })
        const match = router.find(req.method, req.path)
        // The matrix says WHICH feature and whether the device can ever run it.
        const verdict = endpointAvailability(req.method, req.path)

        // A literal online-only path must not fall into a parameter route that happens to match:
        // `GET /invoices/sales-by-seller` and `GET /employees/org-chart` reached `/invoices/:id` /
        // `/employees/:id` and answered 404 «not found» instead of «needs the internet»
        // (12 Nov 2026). The matrix row is the more specific answer, so it wins.
        if (!match || (verdict !== null && verdict.status !== 'available')) {
          throw new OfflineNotAvailableError(
            verdict?.feature ?? req.path,
            verdict?.status === 'not_supported' ? 'not_supported' : 'online_required',
          )
        }

        const queryParams = {
          ...match.query,
          // ⚠️ A FILTER NOBODY SET IS ABSENT, NOT AN EMPTY STRING (26 Oct 2026).
          // The shared list hooks send `{ isActive: undefined, lowStock: undefined,
          // … }`. `String(undefined ?? '')` made each of them `''`, and every
          // route's «was it asked for?» test is `query.x !== undefined`: `''`
          // passed it, `'' === 'true'` is false, so `isActive` became «only
          // INACTIVE products» and the invoice picker listed none of them with
          // 10 grams of gold in stock. An unset value is dropped here, once, for
          // every route.
          ...Object.fromEntries(
            Object.entries(req.params || {})
              .filter(([, v]) => !isUnsetValue(v))
              .map(([k, v]) => [k, String(v)]),
          ),
        }

        const handlerContext: RouteHandlerContext = {
          db,
          ctx,
          params: match.params,
          query: queryParams,
          body: req.body,
          headers: req.headers || {},
        }

        const matchedGuard = LOCAL_ROUTE_PROFILE_GUARDS.find(([pattern]) => pattern.test(req.path))
        if (matchedGuard) {
          requireLocalProfileCapability(handlerContext, matchedGuard[1])
        }

        const result = await match.handler(handlerContext)

        // Check if handler explicitly specified a status code
        if (
          result !== null &&
          typeof result === 'object' &&
          '__status' in result &&
          '__data' in result
        ) {
          const custom = result as { __status: number; __data: unknown }
          return {
            status: custom.__status,
            data: custom.__data as T,
          }
        }

        // Standard REST status: 201 for resource creation POSTs, 200 otherwise
        let status = 200
        if (req.method === 'POST') {
          const isAction =
            req.path.includes('/cancel') ||
            req.path.includes('/reverse') ||
            req.path.includes('/inspect') ||
            req.path.includes('/place')
          status = isAction ? 200 : 201
        }

        return {
          status,
          data: result as T,
        }
      } catch (err) {
        if (err instanceof HttpError) {
          return {
            status: err.status,
            data: err.toJSON() as unknown as T,
          }
        }

        const message = err instanceof Error ? err.message : String(err)
        return {
          status: 500,
          data: {
            error: message,
            code: 'INTERNAL_ERROR',
          } as unknown as T,
        }
      }
    },
  }
}
