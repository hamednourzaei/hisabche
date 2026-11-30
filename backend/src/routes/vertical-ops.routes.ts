// ============================================
// backend/src/routes/vertical-ops.routes.ts
//
// Fastify routes for the 13 specialized single-core capabilities.
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  SPECIALIZED_VERTICAL_CAPABILITIES,
  createVerticalOpSchema,
  specializedVerticalCapabilitySchema,
  updateVerticalOpStatusSchema,
} from '@hisabche/validation'
import { sendFailure } from '../errors/http-failure'
import { authenticate } from '../middleware/auth.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { verifyWorkspaceProfileCapability } from '../middleware/profile-capability.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { verticalOpsService } from '../services/vertical-ops.service'

export async function verticalOpsRoutes(fastify: FastifyInstance) {
  const read = [authenticate, requireWorkspaceContext, requireCapability('invoice.read')]
  const write = [authenticate, requireWorkspaceContext, requireCapability('invoice.create')]

  fastify.get(
    '/api/vertical-ops',
    { preHandler: read },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const q = request.query as { capabilityKey?: unknown }
        const capabilityKey =
          typeof q.capabilityKey === 'string' && q.capabilityKey.length > 0
            ? specializedVerticalCapabilitySchema.parse(q.capabilityKey)
            : undefined
        const allowed = await verifyWorkspaceProfileCapability(
          request,
          reply,
          capabilityKey ?? SPECIALIZED_VERTICAL_CAPABILITIES,
        )
        if (!allowed) return reply
        const rows = await verticalOpsService.list(request.tenancy, capabilityKey)
        return reply.send({ data: rows })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to read vertical operations')
      }
    },
  )

  fastify.post(
    '/api/vertical-ops',
    { preHandler: write },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = createVerticalOpSchema.parse(request.body)
        const allowed = await verifyWorkspaceProfileCapability(request, reply, body.capabilityKey)
        if (!allowed) return reply
        const created = await verticalOpsService.record(request.tenancy, body)
        return reply.status(201).send({ data: created })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to record vertical operation')
      }
    },
  )

  fastify.patch(
    '/api/vertical-ops/:id',
    { preHandler: write },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const allowed = await verifyWorkspaceProfileCapability(
          request,
          reply,
          SPECIALIZED_VERTICAL_CAPABILITIES,
        )
        if (!allowed) return reply
        const { id } = request.params as { id: string }
        const body = updateVerticalOpStatusSchema.parse(request.body)
        const updated = await verticalOpsService.updateStatus(
          request.tenancy,
          id,
          body.status,
          body.notes,
        )
        return reply.send({ data: updated })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to update vertical operation')
      }
    },
  )
}
