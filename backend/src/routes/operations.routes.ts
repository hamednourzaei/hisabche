// ============================================
// backend/src/routes/operations.routes.ts
//
// Registered with prefix '/api/operations' in index.ts.
//
// Budgets, batch/serial traceability, and timesheet billing — the three
// capabilities that constrain or describe day-to-day work rather than
// recording money directly.
// ============================================

import { businessDayOf } from '../utils/local-day'
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import {
  approveBudgetBodySchema,
  budgetBodySchema,
  budgetReportQuerySchema,
  checkBudgetSpendBodySchema,
  reviseBudgetBodySchema,
  routeReturnConditionDisposition,
  serialHoldSchema,
  serialReturnSchema,
  type ReturnCondition,
} from '@hisabche/validation'
import { BudgetService } from '../services/budgeting'
import { TraceabilityService } from '../services/traceability'
import { TimesheetsService } from '../services/timesheets'
import { holds } from '../services/authorization/authorization.domain'
import { ForbiddenError } from '../errors/auth.error'
import { BaseError } from '../errors/base.error'
import { authenticate } from '../middleware/auth.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { requireProfileCapability } from '../middleware/profile-capability.middleware'
import { readClientRequestId } from '../utils/client-request'
import { invalidateMoneyCaches } from '../utils/money-cache'
import { toJsonSchema } from '../utils/json-schema'

const receiveBatchSchema = z.object({
  productId: z.string().uuid(),
  batchNumber: z.string().min(1).max(80),
  quantity: z.number().positive(),
  expiryDate: z.string().nullable().optional(),
  manufacturedDate: z.string().nullable().optional(),
  costLayerId: z.string().uuid().nullable().optional(),
  warehouseId: z.string().uuid().nullable().optional(),
  receivedOn: z.string().optional(),
})

const receiveSerialsSchema = z.object({
  productId: z.string().uuid(),
  serialNumbers: z.array(z.string().min(1).max(120)).min(1).max(1000),
  unitCostMinor: z.number().int().min(0),
  batchId: z.string().uuid().nullable().optional(),
  costLayerId: z.string().uuid().nullable().optional(),
  warehouseId: z.string().uuid().nullable().optional(),
})

/** The units a recorded sale handed over (see TraceabilityService#assignSerialsToSale). */
const assignSerialsSchema = z.object({
  invoiceId: z.string().uuid(),
  productId: z.string().uuid(),
  serialNumbers: z.array(z.string().trim().min(1).max(120)).min(1).max(500),
})

const planIssueSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().positive(),
  strategy: z.enum(['fifo', 'fefo', 'manual']).optional(),
  asOf: z.string().optional(),
  manual: z
    .array(z.object({ batchId: z.string().uuid(), quantity: z.number().positive() }))
    .optional(),
})

/** Which batches a recorded sale took — the online twin of the device's issue claim. */
const issueBatchesSchema = planIssueSchema.extend({
  invoiceId: z.string().uuid(),
  consumerLine: z.string().max(120).optional(),
})

const logTimeSchema = z.object({
  projectId: z.string().uuid(),
  taskId: z.string().uuid().nullable().optional(),
  employeeId: z.string().uuid(),
  onDate: z.string().min(8),
  minutes: z.number().int().positive(),
  billable: z.boolean().optional(),
  rateMinor: z.number().int().min(0).nullable().optional(),
  description: z.string().max(500).optional(),
})

const billingConfigSchema = z.object({
  projectId: z.string().uuid(),
  method: z.enum(['hourly', 'fixed', 'non_billable']),
  defaultRateMinor: z.number().int().min(0),
  budgetCapMinor: z.number().int().min(0).nullable().optional(),
})

export async function operationsRoutes(fastify: FastifyInstance) {
  const budgetService = new BudgetService()
  const traceabilityService = new TraceabilityService()
  const timesheetsService = new TimesheetsService()

  const fail = (reply: FastifyReply, err: unknown, fallback: string) => {
    if (err instanceof z.ZodError) {
      return reply.code(400).send({ error: 'Validation failed', details: err.errors })
    }
    if (err instanceof BaseError && err.statusCode < 500) {
      const code = /^[A-Z][A-Z_]{6,}/.exec(err.message)?.[0]
      return reply.code(err.statusCode).send({ error: err.message, code: code ?? err.name })
    }
    fastify.log.error(err)
    return reply.code(500).send({ error: fallback })
  }

  const financeRead = [
    authenticate,
    requireWorkspaceContext,
    requireCapability('report.financial.read'),
  ]
  const stockRead = [authenticate, requireWorkspaceContext, requireCapability('inventory.read')]
  const stockWrite = [authenticate, requireWorkspaceContext, requireCapability('product.write')]
  const configure = [authenticate, requireWorkspaceContext, requireCapability('account.manage')]
  const budgetRead = [authenticate, requireWorkspaceContext, requireCapability('budget.read')]
  const budgetManage = [authenticate, requireWorkspaceContext, requireCapability('budget.manage')]
  const budgetApprove = [authenticate, requireWorkspaceContext, requireCapability('budget.approve')]

  // V8 Wave 1: the traceability and timesheet families were reachable with a
  // stock/report permission alone, so any trade could read or write records that
  // belong to another engine (OWASP API5). Each family now carries its own
  // profile capability. Budgets stay shared core and carry no industry gate.
  const batchesGate = requireProfileCapability('batch_expiry')
  const serialsGate = requireProfileCapability('serialized_items')
  const projectCostingGate = requireProfileCapability('project_costing')
  const timesheetBillingGate = requireProfileCapability('timesheet_billing')
  const batchRead = [...stockRead, batchesGate]
  const batchWrite = [...stockWrite, batchesGate]
  const serialRead = [...stockRead, serialsGate]
  const serialWrite = [...stockWrite, serialsGate]
  const timesheetRead = [
    authenticate,
    requireWorkspaceContext,
    requireCapability('report.operational.read'),
    projectCostingGate,
  ]
  const timesheetBillingRead = [...financeRead, timesheetBillingGate]

  // ══════════════════════════════════════════ BUDGETS

  fastify.get(
    '/budgets',
    { preHandler: budgetRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        return reply.send(await budgetService.list(request.tenancy))
      } catch (err) {
        return fail(reply, err, 'Failed to fetch budgets')
      }
    },
  )

  fastify.put(
    '/budgets/:id',
    {
      preHandler: budgetManage,
      // ⚠️ The id is in the URL, not the body. The body schema used to require it,
      // so every save from the client (which sends `{ id, ...body }` split) was a
      // 400 «body must have required property 'id'» before any code ran.
      schema: {
        body: toJsonSchema(budgetBodySchema.omit({ id: true })),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const body = budgetBodySchema.parse({ ...(request.body as object), id })
        return reply.send(await budgetService.upsert(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to save the budget')
      }
    },
  )

  // The whole budgets page in one call: performance per budget, totals and
  // the sub-period series. Registered before `/budgets/:id/*`.
  fastify.get(
    '/budgets/report',
    { preHandler: budgetRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const query = budgetReportQuerySchema.parse(request.query ?? {})
        return reply.send(
          await budgetService.performanceReport(
            request.tenancy,
            query.onDate ?? businessDayOf(new Date(), request.tenancy.timeZone),
            { type: query.type, status: query.status, branchId: query.branchId },
          ),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to build the budget report')
      }
    },
  )

  fastify.post(
    '/budgets/:id/submit',
    { preHandler: budgetManage, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        return reply.send(await budgetService.submit(request.tenancy, id))
      } catch (err) {
        return fail(reply, err, 'Failed to submit the budget')
      }
    },
  )

  fastify.post(
    '/budgets/:id/approve',
    { preHandler: budgetApprove, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const body = approveBudgetBodySchema.parse(request.body ?? {})
        return reply.send(await budgetService.approve(request.tenancy, id, body.override))
      } catch (err) {
        return fail(reply, err, 'Failed to approve the budget')
      }
    },
  )

  fastify.post(
    '/budgets/:id/archive',
    { preHandler: budgetApprove, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        return reply.send(await budgetService.archive(request.tenancy, id))
      } catch (err) {
        return fail(reply, err, 'Failed to archive the budget')
      }
    },
  )

  fastify.post(
    '/budgets/:id/revise',
    {
      preHandler: budgetApprove,
      schema: {
        body: toJsonSchema(reviseBudgetBodySchema),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const body = reviseBudgetBodySchema.parse(request.body)
        return reply.send(await budgetService.revise(request.tenancy, id, body))
      } catch (err) {
        return fail(reply, err, 'Failed to revise the budget')
      }
    },
  )

  fastify.get(
    '/budgets/:id/revisions',
    { preHandler: budgetRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        return reply.send(await budgetService.revisions(request.tenancy, id))
      } catch (err) {
        return fail(reply, err, 'Failed to fetch budget revisions')
      }
    },
  )

  // Asked BEFORE the money is committed. That is what makes it a control
  // rather than a report.
  fastify.post(
    '/budgets/check',
    {
      preHandler: financeRead,
      schema: {
        body: toJsonSchema(checkBudgetSpendBodySchema),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = checkBudgetSpendBodySchema.parse(request.body)
        return reply.send(await budgetService.checkSpend(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to check the budget')
      }
    },
  )

  fastify.get(
    '/budgets/variance',
    { preHandler: budgetRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { onDate } = request.query as { onDate?: string }
        return reply.send(
          await budgetService.getVariance(
            request.tenancy,
            onDate ?? businessDayOf(new Date(), request.tenancy.timeZone),
          ),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to build the variance report')
      }
    },
  )

  // ══════════════════════════════════════════ TRACEABILITY

  fastify.get(
    '/batches',
    { preHandler: batchRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { productId } = request.query as { productId?: string }
        return reply.send(
          await traceabilityService.listBatches(request.tenancy, {
            ...(productId ? { productId } : {}),
          }),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to fetch batches')
      }
    },
  )

  fastify.post(
    '/batches',
    {
      preHandler: batchWrite,
      schema: { body: toJsonSchema(receiveBatchSchema), response: { 201: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = receiveBatchSchema.parse(request.body)
        return reply.code(201).send(await traceabilityService.receiveBatch(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to receive the batch')
      }
    },
  )

  // Which batches an issue WOULD take. FEFO by default; consumes nothing.
  // ─── PATCH /batches/:id ────────────────────────────────
  // Correcting the expiry someone typed. Dates only — see the service.
  fastify.patch(
    '/batches/:id',
    {
      preHandler: batchWrite,
      schema: { response: { 200: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const body = z
          .object({
            expiryDate: z.string().nullable().optional(),
            manufacturedDate: z.string().nullable().optional(),
          })
          .strict()
          .parse(request.body)
        return reply.send(await traceabilityService.updateBatchDates(request.tenancy, id, body))
      } catch (err) {
        return fail(reply, err, 'Failed to update the batch')
      }
    },
  )

  // ─── WP-05 — block / unblock a batch ───────────────────────────────────────
  // A supplier recall or a delivery that failed inspection is a fact about a
  // CARTON. The goods stay on the shelf and their value stays on the books;
  // what changes is that FEFO refuses them (the shared `planAllocation` core,
  // on the server and on the device). Writing them off is a separate act.
  const batchRecallBodySchema = z.object({ reason: z.string().trim().min(1).max(500) }).strict()
  // Blocking stock is a stock decision, not a catalogue edit: the device asks
  // for the same capability (`stock.adjust`), so one person can do it in both
  // places offline and online.
  const batchRecall = [authenticate, requireWorkspaceContext, requireCapability('stock.adjust')]

  fastify.post(
    '/batches/:id/recall',
    {
      preHandler: [...batchRecall, batchesGate],
      schema: {
        body: toJsonSchema(batchRecallBodySchema),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const body = batchRecallBodySchema.parse(request.body)
        return reply.send(await traceabilityService.recallBatch(request.tenancy, id, body))
      } catch (err) {
        return fail(reply, err, 'Failed to block the batch')
      }
    },
  )

  fastify.delete(
    '/batches/:id/recall',
    {
      preHandler: [...batchRecall, batchesGate],
      schema: { response: { 200: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        return reply.send(await traceabilityService.releaseBatchRecall(request.tenancy, id))
      } catch (err) {
        return fail(reply, err, 'Failed to release the batch recall')
      }
    },
  )

  fastify.post(
    '/batches/plan-issue',
    {
      preHandler: batchRead,
      schema: { body: toJsonSchema(planIssueSchema), response: { 200: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = planIssueSchema.parse(request.body)
        return reply.send(await traceabilityService.planIssue(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to plan the issue')
      }
    },
  )

  // Which batches a recorded SALE took (V55 final completion). The offline
  // engine claims the same way (local routes/batches.ts) against the SAME
  // shared planAllocation core; the service refuses a replayed claim.
  fastify.post(
    '/batches/issue',
    {
      preHandler: batchWrite,
      schema: { body: toJsonSchema(issueBatchesSchema), response: { 200: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = issueBatchesSchema.parse(request.body)
        return reply.send(
          await traceabilityService.issueBatchesForSale(request.tenancy, {
            invoiceId: body.invoiceId,
            productId: body.productId,
            quantity: body.quantity,
            ...(body.strategy !== undefined ? { strategy: body.strategy } : {}),
            ...(body.asOf !== undefined ? { asOf: body.asOf } : {}),
            ...(body.manual !== undefined ? { manual: body.manual } : {}),
            ...(body.consumerLine !== undefined ? { consumerLine: body.consumerLine } : {}),
          }),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to issue from the batches')
      }
    },
  )

  fastify.post(
    '/serials',
    {
      preHandler: serialWrite,
      schema: {
        body: toJsonSchema(receiveSerialsSchema),
        response: { 201: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = receiveSerialsSchema.parse(request.body)
        return reply.code(201).send(await traceabilityService.receiveSerials(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to receive the serial numbers')
      }
    },
  )

  fastify.post(
    '/serials/issue',
    {
      preHandler: serialWrite,
      schema: {
        body: toJsonSchema(assignSerialsSchema),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = assignSerialsSchema.parse(request.body)
        return reply.send(await traceabilityService.assignSerialsToSale(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to assign the serial numbers')
      }
    },
  )

  // Hold a unit for a customer (with optional expiry) / release it (retail-ops-01 + mobile-serial-01).
  fastify.post(
    '/serials/:id/hold',
    { preHandler: serialWrite, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        if (!z.string().uuid().safeParse(id).success)
          return reply.code(400).send({ error: 'Invalid id' })
        const body = serialHoldSchema.parse(request.body)
        return reply.send(
          await traceabilityService.holdSerial(request.tenancy, id, body.customerId, {
            expiresAt: body.expiresAt ?? null,
            holdMinutes: body.holdMinutes ?? null,
          }),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to hold the unit')
      }
    },
  )

  fastify.post(
    '/serials/holds/release-expired',
    { preHandler: serialWrite, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        return reply.send(await traceabilityService.releaseExpiredHolds(request.tenancy))
      } catch (err) {
        return fail(reply, err, 'Failed to release expired serial holds')
      }
    },
  )

  // Return a sold phone/IMEI with condition routing (routeReturnedSerial) and financial reversal
  // against its original sale invoice via InvoiceReturnService.
  fastify.post(
    '/serials/:id/return',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('invoice.create'),
        serialsGate,
      ],
      schema: { response: { 200: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        if (!z.string().uuid().safeParse(id).success)
          return reply.code(400).send({ error: 'Invalid id' })
        const body = serialReturnSchema.parse(request.body)
        const disposition = routeReturnConditionDisposition({
          conditionCode: body.conditionCode as ReturnCondition,
          restockChoice: body.restockChoice ?? 'restock',
        })
        if (disposition.requiresStockAdjust && !holds(request.tenancy, 'stock.adjust')) {
          throw new ForbiddenError('RETURN_STOCK_DECISION_NOT_PERMITTED')
        }
        if (
          body.refundAmount &&
          body.refundAmount > 0 &&
          !holds(request.tenancy, 'payment.record')
        ) {
          throw new ForbiddenError('RETURN_REFUND_NOT_PERMITTED')
        }
        const result = await traceabilityService.returnSoldSerial(request.tenancy, id, {
          conditionCode: body.conditionCode as ReturnCondition,
          restockChoice: disposition.restockChoice,
          returnNumber: body.returnNumber,
          returnDate: body.returnDate,
          reasonCode: body.reasonCode,
          notes: body.notes,
          refundMethod: body.refundMethod,
          refundAmount: body.refundAmount,
          clientRequestId: readClientRequestId(request),
        })
        await invalidateMoneyCaches(request.tenancy.workspaceId)
        return reply.send(result)
      } catch (err) {
        return fail(reply, err, 'Failed to return the serial unit')
      }
    },
  )

  fastify.get(
    '/serials/holds',
    { preHandler: serialRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { productId } = request.query as { productId?: string }
        if (!productId || !z.string().uuid().safeParse(productId).success) {
          return reply.code(400).send({ error: 'productId is required' })
        }
        return reply.send(await traceabilityService.serialHolds(request.tenancy, productId))
      } catch (err) {
        return fail(reply, err, 'Failed to read the held units')
      }
    },
  )

  fastify.get(
    '/serials',
    { preHandler: serialRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { productId, status, invoiceId } = request.query as {
          productId?: string
          status?: string
          invoiceId?: string
        }
        return reply.send(
          await traceabilityService.listSerials(request.tenancy, {
            ...(productId ? { productId } : {}),
            ...(status ? { status } : {}),
            ...(invoiceId ? { invoiceId } : {}),
          }),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to fetch serial numbers')
      }
    },
  )

  // Expired, near-expiry, fresh — and what the expired stock is WORTH, which
  // is what a write-off decision actually needs.
  fastify.get(
    '/expiry',
    { preHandler: batchRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { asOf, nearExpiryDays } = request.query as Record<string, string | undefined>
        return reply.send(
          await traceabilityService.getExpiryReport(
            request.tenancy,
            asOf ?? businessDayOf(new Date(), request.tenancy.timeZone),
            Number(nearExpiryDays) || 30,
          ),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to build the expiry report')
      }
    },
  )

  // The trail from a document back to the exact physical goods.
  fastify.get(
    '/lot-trail/:consumerType/:consumerId',
    { preHandler: batchRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { consumerType, consumerId } = request.params as {
          consumerType: string
          consumerId: string
        }
        return reply.send(
          await traceabilityService.getTrail(request.tenancy, consumerType, consumerId),
        )
      } catch (err) {
        return fail(reply, err, 'Failed to fetch the lot trail')
      }
    },
  )

  // ══════════════════════════════════════════ TIMESHEETS

  fastify.get(
    '/timesheets/:projectId',
    {
      preHandler: timesheetRead,
      schema: { response: { 200: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { projectId } = request.params as { projectId: string }
        return reply.send(await timesheetsService.getSummary(request.tenancy, projectId))
      } catch (err) {
        return fail(reply, err, 'Failed to fetch the timesheet summary')
      }
    },
  )

  fastify.post(
    '/timesheets',
    {
      preHandler: timesheetRead,
      schema: { body: toJsonSchema(logTimeSchema), response: { 201: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = logTimeSchema.parse(request.body)
        return reply.code(201).send(await timesheetsService.logTime(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to log time')
      }
    },
  )

  fastify.put(
    '/timesheets/config',
    {
      preHandler: [...configure, timesheetBillingGate],
      schema: { body: toJsonSchema(billingConfigSchema), response: { 200: toJsonSchema(z.any()) } },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = billingConfigSchema.parse(request.body)
        return reply.send(await timesheetsService.setConfig(request.tenancy, body))
      } catch (err) {
        return fail(reply, err, 'Failed to save the billing config')
      }
    },
  )

  // The invoice lines this project's unbilled time would produce. Bills
  // nothing; `markBilled` is what takes the hours.
  fastify.get(
    '/timesheets/:projectId/billing-preview',
    { preHandler: timesheetBillingRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { projectId } = request.params as { projectId: string }
        return reply.send(await timesheetsService.previewBilling(request.tenancy, projectId))
      } catch (err) {
        return fail(reply, err, 'Failed to preview the billing')
      }
    },
  )

  fastify.get(
    '/timesheets/:projectId/profitability',
    { preHandler: timesheetBillingRead, schema: { response: { 200: toJsonSchema(z.any()) } } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { projectId } = request.params as { projectId: string }
        return reply.send(await timesheetsService.getProfitability(request.tenancy, projectId))
      } catch (err) {
        return fail(reply, err, 'Failed to compute profitability')
      }
    },
  )
}
