// ============================================
// backend/src/routes/operational-calendar.routes.ts
//
// Wave C — the operational calendar (core C5).
//
//   GET    /api/operational-events?from=&to=&types=&branchId=
//   POST   /api/operational-events
//   PATCH  /api/operational-events/:id
//   POST   /api/operational-events/:id/reschedule
//   POST   /api/operational-events/:id/cancel
//   DELETE /api/operational-events/:id
//
// ⚠️ TWO GATES, NOT ONE. `requireCapability` answers «may this person?»;
// `requireAnyProfileCapability` answers «is a time axis switched on for this
// business?». The calendar is the projection of appointments and deliveries, so
// it rides the same profile capabilities those engines already declare.
//
// ⚠️ THE ROLE IS READ FROM `request.tenancy.role` by the middleware, never from
// the body.
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  CalendarQuerySchema,
  CreateOperationalEventSchema,
  RescheduleOperationalEventSchema,
  UpdateOperationalEventSchema,
} from '@hisabche/validation'

import { BaseError } from '../errors/base.error'
import { authenticate } from '../middleware/auth.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { requireAnyProfileCapability } from '../middleware/profile-capability.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { operationalCalendarService } from '../services/operations/operational-calendar.service'

const CALENDAR_PROFILE = requireAnyProfileCapability([
  'resource_capacity',
  'clinical_record',
  'delivery_pod',
  'fleet_dispatch',
])

const READ = [
  authenticate,
  requireWorkspaceContext,
  requireCapability('calendar.read'),
  CALENDAR_PROFILE,
]

const MANAGE = [
  authenticate,
  requireWorkspaceContext,
  requireCapability('calendar.manage'),
  CALENDAR_PROFILE,
]

function fail(fastify: FastifyInstance, reply: FastifyReply, err: unknown, fallback: string) {
  if (err instanceof BaseError) {
    return reply.code(err.statusCode).send({ error: err.name, message: err.message })
  }
  fastify.log.error(err)
  return reply.code(500).send({ error: 'Internal Server Error', message: fallback })
}

export async function operationalCalendarRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/api/operational-events',
    { preHandler: READ },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const query = CalendarQuerySchema.parse(request.query)
        return reply.send(await operationalCalendarService.list(request.tenancy, query))
      } catch (err) {
        if (err instanceof BaseError) return fail(fastify, reply, err, '')
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: 'from and to are required ISO dates',
        })
      }
    },
  )

  fastify.post(
    '/api/operational-events',
    { preHandler: MANAGE },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const input = CreateOperationalEventSchema.parse(request.body)
        return reply.code(201).send(await operationalCalendarService.create(request.tenancy, input))
      } catch (err) {
        return fail(fastify, reply, err, 'Failed to create the calendar event')
      }
    },
  )

  fastify.patch(
    '/api/operational-events/:id',
    { preHandler: MANAGE },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const input = UpdateOperationalEventSchema.parse(request.body)
        return reply.send(await operationalCalendarService.update(request.tenancy, id, input))
      } catch (err) {
        return fail(fastify, reply, err, 'Failed to update the calendar event')
      }
    },
  )

  fastify.post(
    '/api/operational-events/:id/reschedule',
    { preHandler: MANAGE },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const input = RescheduleOperationalEventSchema.parse(request.body)
        return reply.send(await operationalCalendarService.reschedule(request.tenancy, id, input))
      } catch (err) {
        return fail(fastify, reply, err, 'Failed to reschedule the calendar event')
      }
    },
  )

  fastify.post(
    '/api/operational-events/:id/cancel',
    { preHandler: MANAGE },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        return reply.send(await operationalCalendarService.cancel(request.tenancy, id))
      } catch (err) {
        return fail(fastify, reply, err, 'Failed to cancel the calendar event')
      }
    },
  )

  fastify.delete(
    '/api/operational-events/:id',
    { preHandler: MANAGE },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        await operationalCalendarService.archive(request.tenancy, id)
        return reply.code(204).send()
      } catch (err) {
        return fail(fastify, reply, err, 'Failed to archive the calendar event')
      }
    },
  )
}
