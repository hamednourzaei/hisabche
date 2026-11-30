// ============================================
// backend/src/routes/quality.routes.ts
//
// V60 Slice 11 — Quality Event Log & Warranty Claims Routes
// ============================================

import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { qualityEventCreateSchema, warrantyClaimCreateSchema } from '@hisabche/validation'
import { sendFailure } from '../errors/http-failure'
import { authenticate } from '../middleware/auth.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { requireProfileCapability } from '../middleware/profile-capability.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { qualityService } from '../services/quality/quality.service'
import { readClientRequestId } from '../utils/client-request'
import { toJsonSchema } from '../utils/json-schema'

export async function qualityRoutes(fastify: FastifyInstance) {
  // A warranty claim belongs to a serialized trade: V8 closed the missing gate
  // (the routes existed with a permission check only, so any trade could post one).
  const warrantyProfile = requireProfileCapability('warranty_claims')
  fastify.get(
    '/api/quality-events',
    {
      preHandler: [authenticate, requireWorkspaceContext],
      schema: {
        querystring: toJsonSchema(
          z.object({
            sourceType: z.string().optional(),
            sourceId: z.string().uuid().optional(),
          }),
        ),
        response: { 200: toJsonSchema(z.array(z.any())) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const q = (request.query ?? {}) as { sourceType?: string; sourceId?: string }
        const rows = await qualityService.listQualityEvents(request.tenancy, q)
        return reply.send(rows)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to fetch quality events')
      }
    },
  )

  fastify.post(
    '/api/quality-events',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.configure')],
      schema: {
        body: toJsonSchema(qualityEventCreateSchema),
        response: { 201: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = qualityEventCreateSchema.parse(request.body)
        const result = await qualityService.recordQualityEvent(request.tenancy, body, {
          idempotencyKey: readClientRequestId(request),
        })
        return reply.code(201).send(result)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to record quality event')
      }
    },
  )

  fastify.get(
    '/api/warranty-claims',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('invoice.read'),
        warrantyProfile,
      ],
      schema: {
        response: { 200: toJsonSchema(z.array(z.any())) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const rows = await qualityService.listWarrantyClaims(request.tenancy)
        return reply.send(rows)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to fetch warranty claims')
      }
    },
  )

  fastify.post(
    '/api/warranty-claims',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        requireCapability('invoice.create'),
        warrantyProfile,
      ],
      schema: {
        body: toJsonSchema(warrantyClaimCreateSchema),
        response: { 201: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = warrantyClaimCreateSchema.parse(request.body)
        const claim = await qualityService.submitWarrantyClaim(
          request.tenancy,
          body,
          readClientRequestId(request),
        )
        return reply.code(201).send(claim)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to submit warranty claim')
      }
    },
  )

  // G41: Quality inspection evaluation (pass/fail disposition, defect rate bps, quarantine)
  fastify.post(
    '/api/quality-events/inspect',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('inventory.configure')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = z
          .object({
            batchId: z.string().min(1).max(80),
            inspectedQty: z.number().int().min(1),
            defectiveQty: z.number().int().min(0),
            maxDefectBps: z.number().int().min(0).max(10000).default(200),
          })
          .strict()
          .parse(request.body)
        if (body.defectiveQty > body.inspectedQty) {
          return reply.code(422).send({
            error: 'DEFECTIVE_EXCEEDS_INSPECTED',
            code: 'DEFECTIVE_EXCEEDS_INSPECTED',
          })
        }
        const defectBps = Math.round((body.defectiveQty * 10000) / body.inspectedQty)
        const passed = defectBps <= body.maxDefectBps
        return reply.send({
          data: {
            batchId: body.batchId,
            inspectedQty: body.inspectedQty,
            defectiveQty: body.defectiveQty,
            defectBps,
            passed,
            disposition: passed ? 'release' : 'quarantine',
          },
        })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to evaluate quality inspection')
      }
    },
  )
}
