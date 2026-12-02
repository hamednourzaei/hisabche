// ============================================
// backend/src/routes/omega-core-engines.routes.ts
//
// Fastify routes for OMEGA 500 Core Engine extensions:
//   - POST /api/ops/omega/fraud-scan
//   - POST /api/ops/omega/ifrs16-schedule
//   - POST /api/ops/omega/customs-landed-cost
//   - POST /api/ops/omega/ssp-allocate
//   - POST /api/ops/omega/dropship-route
//   - POST /api/ops/omega/transfer-price
//   - POST /api/ops/omega/minority-interest
//   - POST /api/ops/omega/utility-validate
//   - POST /api/ops/omega/allergens-propagate
//   - POST /api/ops/omega/carbon-scope
//   - GET  /api/ops/omega/records
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  allergenPropagateInputSchema,
  approvalDelayPenaltySchema,
  assetMaintenanceRoaSchema,
  assetRevaluationInputSchema,
  balancedScorecardInputSchema,
  branchStockBalanceSchema,
  carbonScopeInputSchema,
  crossDockInputSchema,
  customsLandedCostInputSchema,
  dropshipRouteInputSchema,
  esgScorecardInputSchema,
  fraudScanInputSchema,
  hseComplianceInputSchema,
  ifrs16LeaseInputSchema,
  interCompanyLoanSchema,
  interProjectBillingSchema,
  minorityInterestInputSchema,
  projectEvmInputSchema,
  projectPocInputSchema,
  projectRetainageInputSchema,
  regionalBranchPriceSchema,
  reverseChargeVatSchema,
  sspAllocationInputSchema,
  taxJurisdictionInputSchema,
  transferPriceInputSchema,
  utilityValidationInputSchema,
  wavePickingInputSchema,
  whatIfSimulationSchema,
  workforceDemandInputSchema,
} from '@hisabche/validation'
import { sendFailure } from '../errors/http-failure'
import { authenticate } from '../middleware/auth.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import {
  requireAnyProfileCapability,
  requireProfileCapability,
} from '../middleware/profile-capability.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import {
  omegaCoreEnginesService,
  type OmegaRecordKind,
} from '../services/operations/omega-core-engines.service'

const persistMetaSchema = z.object({
  persist: z.boolean().optional(),
  idempotencyKey: z.string().min(1).max(128).optional(),
})

const recordsQuerySchema = z.object({
  kind: z.enum([
    'fraud_scans',
    'ifrs16_leases',
    'customs_declarations',
    'ssp_allocations',
    'dropship_orders',
    'transfer_pricing_records',
    'utility_bills',
    'carbon_records',
  ]),
  limit: z.coerce.number().int().min(1).max(200).optional(),
})

export async function omegaCoreEnginesRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/api/ops/omega/records',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('report.financial.read'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const query = recordsQuerySchema.parse(request.query ?? {})
        const records = await omegaCoreEnginesService.listPersistedRecords(
          request.tenancy,
          query.kind as OmegaRecordKind,
          query.limit,
        )
        return reply.send({ kind: query.kind, records })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to list OMEGA records')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/fraud-scan',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('report.financial.read'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = fraudScanInputSchema.partial().parse(raw)
        const meta = persistMetaSchema.parse(raw)
        const result = await omegaCoreEnginesService.runFraudScan(request.tenancy, {
          ...body,
          ...meta,
        })
        return reply.send(result)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to run fraud scan')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/ifrs16-schedule',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('report.financial.read'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = ifrs16LeaseInputSchema.parse(raw)
        const meta = persistMetaSchema
          .extend({
            leaseLabel: z.string().min(1).max(120).optional(),
            contractId: z.string().uuid().optional(),
          })
          .parse(raw)
        return reply.send(
          await omegaCoreEnginesService.scheduleIfrs16Lease(request.tenancy, body, meta),
        )
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to generate IFRS 16 lease schedule')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/customs-landed-cost',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('purchase.write'),
        requireAnyProfileCapability(['procurement_planning', 'three_way_match']),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = customsLandedCostInputSchema.parse(raw)
        const meta = persistMetaSchema
          .extend({ purchaseOrderId: z.string().uuid().optional() })
          .parse(raw)
        return reply.send(
          await omegaCoreEnginesService.computeCustomsLandedCost(request.tenancy, body, meta),
        )
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to compute customs landed cost')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/ssp-allocate',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('report.financial.read'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = sspAllocationInputSchema.parse(raw)
        const meta = persistMetaSchema
          .extend({ invoiceId: z.string().uuid().optional() })
          .parse(raw)
        return reply.send(await omegaCoreEnginesService.allocateSsp(request.tenancy, body, meta))
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to allocate SSP transaction price')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/dropship-route',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('purchase.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = dropshipRouteInputSchema.parse(raw)
        const meta = persistMetaSchema
          .extend({ salesOrderId: z.string().uuid().optional() })
          .parse(raw)
        return reply.send(await omegaCoreEnginesService.routeDropship(request.tenancy, body, meta))
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to route dropship order')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/transfer-price',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('report.financial.read'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = transferPriceInputSchema.parse(raw)
        const meta = persistMetaSchema.parse(raw)
        return reply.send(
          await omegaCoreEnginesService.computeTransferPrice(request.tenancy, body, meta),
        )
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to calculate transfer price')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/minority-interest',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('report.financial.read'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = minorityInterestInputSchema.parse(raw)
        const meta = persistMetaSchema.parse(raw)
        return reply.send(
          await omegaCoreEnginesService.computeMinorityInterest(request.tenancy, body, meta),
        )
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to calculate minority interest')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/utility-validate',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = utilityValidationInputSchema.parse(raw)
        const meta = persistMetaSchema
          .extend({ meterLabel: z.string().min(1).max(120).optional() })
          .parse(raw)
        return reply.send(
          await omegaCoreEnginesService.validateUtility(request.tenancy, body, meta),
        )
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to validate utility bill')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/allergens-propagate',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('inventory.read'),
        requireProfileCapability('recipe_bom'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = allergenPropagateInputSchema.parse(request.body)
        return reply.send(
          omegaCoreEnginesService.propagateAllergens(request.tenancy, body.ingredientAllergens),
        )
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to propagate recipe allergens')
      }
    },
  )

  fastify.post(
    '/api/ops/omega/carbon-scope',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const raw = request.body ?? {}
        const body = carbonScopeInputSchema.parse(raw)
        const meta = persistMetaSchema
          .extend({ periodLabel: z.string().min(1).max(120).optional() })
          .parse(raw)
        return reply.send(
          await omegaCoreEnginesService.computeCarbonScope(request.tenancy, body, meta),
        )
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to compute Scope 1/2/3 emissions')
      }
    },
  )

  const handlePure =
    <TOut>(
      schema: z.ZodType<TOut, z.ZodTypeDef, unknown>,
      run: (t: FastifyRequest['tenancy'], body: TOut) => unknown,
      errMsg: string,
    ) =>
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = schema.parse(request.body)
        return reply.send(run(request.tenancy, parsed))
      } catch (err) {
        return sendFailure(reply, fastify.log, err, errMsg)
      }
    }

  const finAuth = [
    authenticate,
    requireWorkspaceContext,
    requireCapability('report.financial.read'),
  ]
  const invAuth = [authenticate, requireWorkspaceContext, requireCapability('inventory.read')]
  const projectAuth = [...finAuth, requireProfileCapability('project_costing')]
  const forecastAuth = [...finAuth, requireProfileCapability('owner_forecast')]
  const approvalAuth = [...finAuth, requireProfileCapability('approval_workflow')]

  fastify.post(
    '/api/ops/omega/approval-delay-penalty',
    { preHandler: approvalAuth },
    handlePure(
      approvalDelayPenaltySchema,
      (t, b) => omegaCoreEnginesService.computeApprovalDelayPenalty(t, b),
      'Failed to calculate approval delay penalty',
    ),
  )
  fastify.post(
    '/api/ops/omega/reverse-charge-vat',
    { preHandler: finAuth },
    handlePure(
      reverseChargeVatSchema,
      (t, b) => omegaCoreEnginesService.computeReverseChargeVat(t, b),
      'Failed to calculate reverse-charge VAT',
    ),
  )
  fastify.post(
    '/api/ops/omega/tax-jurisdiction',
    { preHandler: finAuth },
    handlePure(
      taxJurisdictionInputSchema,
      (t, b) => omegaCoreEnginesService.resolveTaxJurisdiction(t, b),
      'Failed to determine tax jurisdiction',
    ),
  )
  fastify.post(
    '/api/ops/omega/asset-revaluation',
    { preHandler: finAuth },
    handlePure(
      assetRevaluationInputSchema,
      (t, b) => omegaCoreEnginesService.revalueAsset(t, b),
      'Failed to compute asset revaluation',
    ),
  )
  fastify.post(
    '/api/ops/omega/asset-maintenance-roa',
    { preHandler: finAuth },
    handlePure(
      assetMaintenanceRoaSchema,
      (t, b) => omegaCoreEnginesService.evaluateAssetMaintenanceAndRoa(t, b),
      'Failed to compute asset maintenance and ROA',
    ),
  )
  fastify.post(
    '/api/ops/omega/project-poc',
    { preHandler: projectAuth },
    handlePure(
      projectPocInputSchema,
      (t, b) => omegaCoreEnginesService.computeProjectPoc(t, b),
      'Failed to compute project PoC revenue',
    ),
  )
  fastify.post(
    '/api/ops/omega/project-evm',
    { preHandler: projectAuth },
    handlePure(
      projectEvmInputSchema,
      (t, b) => omegaCoreEnginesService.computeProjectEvm(t, b),
      'Failed to compute project EVM',
    ),
  )
  fastify.post(
    '/api/ops/omega/project-retainage',
    { preHandler: projectAuth },
    handlePure(
      projectRetainageInputSchema,
      (t, b) => omegaCoreEnginesService.computeProjectRetainage(t, b),
      'Failed to compute project retainage',
    ),
  )
  fastify.post(
    '/api/ops/omega/inter-project-billing',
    { preHandler: projectAuth },
    handlePure(
      interProjectBillingSchema,
      (t, b) => omegaCoreEnginesService.computeInterProjectBilling(t, b),
      'Failed to compute inter-project billing',
    ),
  )
  fastify.post(
    '/api/ops/omega/regional-branch-price',
    { preHandler: invAuth },
    handlePure(
      regionalBranchPriceSchema,
      (t, b) => omegaCoreEnginesService.computeRegionalPrice(t, b),
      'Failed to compute regional branch price',
    ),
  )
  fastify.post(
    '/api/ops/omega/inter-company-loan',
    { preHandler: finAuth },
    handlePure(
      interCompanyLoanSchema,
      (t, b) => omegaCoreEnginesService.computeInterCompanyLoanSchedule(t, b),
      'Failed to compute inter-company loan',
    ),
  )
  fastify.post(
    '/api/ops/omega/branch-stock-rebalance',
    { preHandler: invAuth },
    handlePure(
      branchStockBalanceSchema,
      (t, b) => omegaCoreEnginesService.rebalanceBranchStock(t, b),
      'Failed to rebalance branch stock',
    ),
  )
  fastify.post(
    '/api/ops/omega/wave-picking',
    { preHandler: invAuth },
    handlePure(
      wavePickingInputSchema,
      (t, b) => omegaCoreEnginesService.buildWavePickingPlan(t, b),
      'Failed to plan wave picking',
    ),
  )
  fastify.post(
    '/api/ops/omega/cross-docking',
    { preHandler: invAuth },
    handlePure(
      crossDockInputSchema,
      (t, b) => omegaCoreEnginesService.computeCrossDocking(t, b),
      'Failed to allocate cross-docking',
    ),
  )
  fastify.post(
    '/api/ops/omega/what-if-simulation',
    { preHandler: forecastAuth },
    handlePure(
      whatIfSimulationSchema,
      (t, b) => omegaCoreEnginesService.simulateWhatIfFinancials(t, b),
      'Failed to run what-if financial simulation',
    ),
  )
  fastify.post(
    '/api/ops/omega/workforce-demand',
    { preHandler: forecastAuth },
    handlePure(
      workforceDemandInputSchema,
      (t, b) => omegaCoreEnginesService.computeWorkforceDemand(t, b),
      'Failed to forecast workforce demand',
    ),
  )
  fastify.post(
    '/api/ops/omega/balanced-scorecard',
    { preHandler: forecastAuth },
    handlePure(
      balancedScorecardInputSchema,
      (t, b) => omegaCoreEnginesService.evaluateBalancedScorecard(t, b),
      'Failed to compute balanced scorecard',
    ),
  )
  fastify.post(
    '/api/ops/omega/esg-scorecard',
    { preHandler: invAuth },
    handlePure(
      esgScorecardInputSchema,
      (t, b) => omegaCoreEnginesService.evaluateEsgScorecard(t, b),
      'Failed to compute ESG scorecard',
    ),
  )
  fastify.post(
    '/api/ops/omega/hse-compliance',
    { preHandler: invAuth },
    handlePure(
      hseComplianceInputSchema,
      (t, b) => omegaCoreEnginesService.evaluateHse(t, b),
      'Failed to evaluate HSE compliance',
    ),
  )
}
