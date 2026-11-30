// ============================================
// backend/src/routes/table-service.routes.ts
//
// V8 Wave 4 — the server side of restaurant / cafe table service.
//
// Two gates on every route, in this order:
//   requireProfileCapability('table_service') — is table service ON for this
//     business? A hardware shop may not open a floor plan by calling the API.
//   requireCapability('invoice.read' | 'invoice.create') — may THIS PERSON
//     read the floor, or seat a table? Seating a table is the start of a sale,
//     so it needs the sales permission; there is no separate POS permission yet
//     and inventing one would be a permission-policy decision (owner).
//
// A session never posts money or stock; the invoice is created by the existing
// sales flow. That is why nothing here touches the ledger.
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import { sendFailure } from '../errors/http-failure'
import { authenticate } from '../middleware/auth.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { requireProfileCapability } from '../middleware/profile-capability.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { tableService } from '../services/table-service.service'

const createTableSchema = z.object({
  name: z.string().trim().min(1).max(80),
  area: z.string().trim().max(80).optional(),
  seats: z.number().int().min(1).max(200),
})

const openSessionSchema = z.object({
  tableId: z.string().uuid(),
  guests: z.number().int().min(1).max(200),
  idempotencyKey: z.string().min(1).max(200).optional(),
})

const advanceSessionSchema = z.object({
  stage: z.enum(['ordered', 'served']),
})

export async function tableServiceRoutes(fastify: FastifyInstance) {
  const tableServiceGate = requireProfileCapability('table_service')
  const floorRead = [
    authenticate,
    requireWorkspaceContext,
    requireCapability('invoice.read'),
    tableServiceGate,
  ]
  const floorWrite = [
    authenticate,
    requireWorkspaceContext,
    requireCapability('invoice.create'),
    tableServiceGate,
  ]

  fastify.get(
    '/api/table-service/tables',
    { preHandler: floorRead },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const tables = await tableService.listTables(request.tenancy)
      return reply.send({ data: tables })
    },
  )

  fastify.post(
    '/api/table-service/tables',
    { preHandler: floorWrite },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = createTableSchema.parse(request.body)
        const created = await tableService.createTable(request.tenancy, body)
        return reply.status(201).send({ data: created })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to create the table')
      }
    },
  )

  fastify.get(
    '/api/table-service/sessions',
    { preHandler: floorRead },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const sessions = await tableService.listSessions(request.tenancy)
      return reply.send({ data: sessions })
    },
  )

  fastify.post(
    '/api/table-service/sessions',
    { preHandler: floorWrite },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = openSessionSchema.parse(request.body)
        const opened = await tableService.openSession(request.tenancy, body)
        const status = opened.status === 'already_open' ? 200 : 201
        return reply.status(status).send({ data: opened })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to seat the table')
      }
    },
  )

  fastify.patch(
    '/api/table-service/sessions/:id',
    { preHandler: floorWrite },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const body = advanceSessionSchema.parse(request.body)
        const advanced = await tableService.advanceSession(request.tenancy, id, body.stage)
        return reply.send({ data: advanced })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to move the table session')
      }
    },
  )

  fastify.delete(
    '/api/table-service/sessions/:id',
    { preHandler: floorWrite },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const closed = await tableService.closeSession(request.tenancy, id)
        return reply.send({ data: closed })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to close the table session')
      }
    },
  )
}
