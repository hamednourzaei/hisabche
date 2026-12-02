// ============================================
// backend/src/routes/core-ops-extensions.routes.ts
//
// Fastify routes for the 5 operational core extensions:
//   - GET  /api/ops/cross-sell
//   - POST /api/ops/joint-cost/allocate
//   - GET  /api/ops/cold-storage-logs
//   - POST /api/ops/cold-storage-logs
//   - GET  /api/ops/checklists
//   - POST /api/ops/checklists
//   - POST /api/ops/shelf-labels
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  coldStorageLogCreateSchema,
  crossSellQuerySchema,
  jointCostAllocationInputSchema,
  operationalChecklistCreateSchema,
  shelfLabelBatchSchema,
} from '@hisabche/validation'
import { sendFailure } from '../errors/http-failure'
import { authenticate } from '../middleware/auth.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { coreOpsExtensionsService } from '../services/operations/core-ops-extensions.service'

export async function coreOpsExtensionsRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/api/ops/cross-sell',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const q = crossSellQuerySchema.parse(request.query ?? {})
        const pairs = await coreOpsExtensionsService.getCrossSellPairs(request.tenancy, q)
        return reply.send({ pairs })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to compute cross-sell pairs')
      }
    },
  )

  fastify.post(
    '/api/ops/joint-cost/allocate',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = jointCostAllocationInputSchema.parse(request.body)
        const result = await coreOpsExtensionsService.allocateAndRecordJointCost(
          request.tenancy,
          body,
        )
        return reply.code(201).send(result)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to allocate joint cost')
      }
    },
  )

  fastify.get(
    '/api/ops/cold-storage-logs',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const logs = await coreOpsExtensionsService.listColdStorageLogs(request.tenancy)
        return reply.send({ logs })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to fetch cold storage logs')
      }
    },
  )

  fastify.post(
    '/api/ops/cold-storage-logs',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = coldStorageLogCreateSchema.parse(request.body)
        const log = await coreOpsExtensionsService.createColdStorageLog(request.tenancy, body)
        return reply.code(201).send(log)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to record cold storage log')
      }
    },
  )

  fastify.get(
    '/api/ops/checklists',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { date } = z
          .object({
            date: z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
          })
          .parse(request.query ?? {})
        const checklists = await coreOpsExtensionsService.listOperationalChecklists(
          request.tenancy,
          date,
        )
        return reply.send({ checklists })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to fetch operational checklists')
      }
    },
  )

  fastify.post(
    '/api/ops/checklists',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = operationalChecklistCreateSchema.parse(request.body)
        const checklist = await coreOpsExtensionsService.createOperationalChecklist(
          request.tenancy,
          body,
        )
        return reply.code(201).send(checklist)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to save operational checklist')
      }
    },
  )

  fastify.post(
    '/api/ops/shelf-labels',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = shelfLabelBatchSchema.parse(request.body)
        const labels = coreOpsExtensionsService.generateShelfLabels(body)
        return reply.send({ labels })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to generate shelf labels')
      }
    },
  )
}
