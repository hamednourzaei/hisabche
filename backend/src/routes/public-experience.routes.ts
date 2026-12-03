// ============================================
// backend/src/routes/public-experience.routes.ts
//
// Public (/api/public/*) + Authenticated Staff/Owner routes for:
//   - Shareable Product Showcases
//   - Public Booking Pages, Slots & Bookings (manual | automatic)
//   - Availability Rules & Exceptions
//   - Shareable Links + QR & Booking Approvals
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  availabilityExceptionInputSchema,
  availabilityRuleInputSchema,
  bookingDecisionSchema,
  createBookingPageSchema,
  createPublicLinkSchema,
  createShowcaseSchema,
  publicCancelBookingSchema,
  publicCreateBookingSchema,
  publicHoldBookingSchema,
  publicSlotsQuerySchema,
  sendPublicLinkSchema,
  slugSchema,
  updateBookingPageSchema,
  updateShowcaseSchema,
  upsertBookingPageServicesSchema,
  upsertShowcaseItemsSchema,
} from '@hisabche/validation'
import { authenticate } from '../middleware/auth.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { AppointmentService } from '../services/crm/appointment.service'
import {
  PublicExperienceError,
  PublicExperienceService,
} from '../services/public-experience/public-experience.service'
import { PlanLimitError } from '../services/plan-limits.service'

const idParams = z.object({ id: z.string().uuid() })
const slugParams = z.object({ slug: slugSchema })
const tokenParams = z.object({ token: z.string().trim().min(8).max(128) })

export function buildPublicExperienceRoutes(
  service: PublicExperienceService = new PublicExperienceService(),
  appointments: AppointmentService = new AppointmentService(),
) {
  return async function publicExperienceRoutes(fastify: FastifyInstance) {
    const handle =
      (fn: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>) =>
      async (request: FastifyRequest, reply: FastifyReply) => {
        try {
          return await fn(request, reply)
        } catch (err) {
          if (err instanceof z.ZodError) {
            return reply.code(400).send({
              error: 'VALIDATION_ERROR',
              code: 'VALIDATION_ERROR',
              details: err.issues,
            })
          }
          if (err instanceof PublicExperienceError) {
            return reply.code(err.statusCode).send({
              error: err.message,
              code: err.code,
              ...(err.extra ?? {}),
            })
          }
          if (err instanceof PlanLimitError) {
            return reply.code(err.statusCode).send({
              error: err.message,
              code: err.code,
              feature: err.feature,
              limit: err.limit,
              used: err.used,
            })
          }
          const code = (err as { code?: string })?.code
          if (code === 'BOOKING_NOT_FOUND') {
            return reply.code(404).send({ error: 'BOOKING_NOT_FOUND', code })
          }
          if (
            code === 'BOOKING_EXPIRED' ||
            code === 'BOOKING_NOT_PENDING' ||
            code === 'SLOT_CONFLICT'
          ) {
            return reply.code(409).send({ error: code, code })
          }
          if (code === 'BOOKING_CANNOT_CANCEL') {
            return reply.code(409).send({ error: code, code })
          }
          throw err
        }
      }

    const publicRateLimit = { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }

    // ─── Public Showcase & Booking Endpoints ─────────────────────────────────

    fastify.get(
      '/api/public/showcase/:slug',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        const query = z
          .object({
            page: z.coerce.number().int().min(1).default(1),
            limit: z.coerce.number().int().min(1).max(100).default(24),
            l: z.string().trim().max(128).optional(),
          })
          .parse(request.query)
        return reply.send(
          await service.getPublicShowcaseBySlug(
            slug,
            query.page,
            query.limit,
            query.l ? query.l : undefined,
          ),
        )
      }),
    )

    fastify.get(
      '/api/public/booking-page/:slug',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        const query = z.object({ l: z.string().trim().max(128).optional() }).parse(request.query)
        return reply.send(await service.getPublicBookingPage(slug, query.l ? query.l : undefined))
      }),
    )

    fastify.get(
      '/api/public/booking-page/:slug/slots',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        const query = publicSlotsQuerySchema.parse(request.query)
        return reply.send(await service.getPublicSlots(slug, query))
      }),
    )

    fastify.post(
      '/api/public/booking-page/:slug/hold',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        const body = publicHoldBookingSchema.parse(request.body)
        return reply.code(201).send(
          await service.holdPublicSlot(slug, {
            serviceProductId: body.serviceProductId,
            staffEmployeeId: body.staffEmployeeId,
            startTime: body.startTime,
            idempotencyKey: body.idempotencyKey,
            honeypot: body.honeypot,
          }),
        )
      }),
    )

    fastify.post(
      '/api/public/booking-page/:slug/book',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        const body = publicCreateBookingSchema.parse(request.body)
        return reply.code(201).send(await service.bookPublicSlot(slug, body))
      }),
    )

    fastify.get(
      '/api/public/booking/:token',
      publicRateLimit,
      handle(async (request, reply) => {
        const { token } = tokenParams.parse(request.params)
        const booking = await appointments.getPublicBookingByToken(token)
        if (!booking)
          return reply.code(404).send({ error: 'BOOKING_NOT_FOUND', code: 'BOOKING_NOT_FOUND' })
        return reply.send(booking)
      }),
    )

    fastify.post(
      '/api/public/booking/:token/cancel',
      publicRateLimit,
      handle(async (request, reply) => {
        const { token } = tokenParams.parse(request.params)
        const body = publicCancelBookingSchema.parse(request.body ?? {})
        const result = await appointments.cancelPublicBookingByToken(token, body.reason)
        if (!result)
          return reply.code(404).send({ error: 'BOOKING_NOT_FOUND', code: 'BOOKING_NOT_FOUND' })
        return reply.send(result)
      }),
    )

    // ─── Staff / Owner Authenticated Routes ──────────────────────────────────

    const auth = [authenticate, requireWorkspaceContext]

    fastify.get(
      '/api/showcases',
      { preHandler: [...auth, requireCapability('product.read')] },
      handle(async (request, reply) =>
        reply.send({ data: await service.listShowcases(request.tenancy.workspaceId) }),
      ),
    )

    fastify.post(
      '/api/showcases',
      { preHandler: [...auth, requireCapability('showcase.manage')] },
      handle(async (request, reply) => {
        const body = createShowcaseSchema.parse(request.body)
        return reply.code(201).send({
          data: await service.createShowcase(request.tenancy.workspaceId, request.userId, body),
        })
      }),
    )

    fastify.patch(
      '/api/showcases/:id',
      { preHandler: [...auth, requireCapability('showcase.manage')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const body = updateShowcaseSchema.parse(request.body)
        return reply.send({
          data: await service.updateShowcase(request.tenancy.workspaceId, id, body),
        })
      }),
    )

    fastify.get(
      '/api/showcases/:id/items',
      { preHandler: [...auth, requireCapability('product.read')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        return reply.send({
          data: await service.getShowcaseItems(request.tenancy.workspaceId, id),
        })
      }),
    )

    fastify.put(
      '/api/showcases/:id/items',
      { preHandler: [...auth, requireCapability('showcase.manage')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const body = upsertShowcaseItemsSchema.parse(request.body)
        return reply.send({
          data: await service.upsertShowcaseItems(request.tenancy.workspaceId, id, body.items),
        })
      }),
    )

    fastify.get(
      '/api/booking-pages',
      { preHandler: [...auth, requireCapability('booking.view_own')] },
      handle(async (request, reply) =>
        reply.send({ data: await service.listBookingPages(request.tenancy.workspaceId) }),
      ),
    )

    fastify.post(
      '/api/booking-pages',
      { preHandler: [...auth, requireCapability('bookingpage.manage')] },
      handle(async (request, reply) => {
        const body = createBookingPageSchema.parse(request.body)
        return reply.code(201).send({
          data: await service.createBookingPage(request.tenancy.workspaceId, request.userId, body),
        })
      }),
    )

    fastify.patch(
      '/api/booking-pages/:id',
      { preHandler: [...auth, requireCapability('bookingpage.manage')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const body = updateBookingPageSchema.parse(request.body)
        return reply.send({
          data: await service.updateBookingPage(request.tenancy.workspaceId, id, body),
        })
      }),
    )

    fastify.get(
      '/api/booking-pages/:id/services',
      { preHandler: [...auth, requireCapability('booking.view_own')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        return reply.send({
          data: await service.getBookingPageServices(request.tenancy.workspaceId, id),
        })
      }),
    )

    fastify.put(
      '/api/booking-pages/:id/services',
      { preHandler: [...auth, requireCapability('bookingpage.manage')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const body = upsertBookingPageServicesSchema.parse(request.body)
        return reply.send({
          data: await service.upsertBookingPageServices(
            request.tenancy.workspaceId,
            id,
            body.services,
          ),
        })
      }),
    )

    fastify.get(
      '/api/availability',
      { preHandler: [...auth, requireCapability('booking.view_own')] },
      handle(async (request, reply) =>
        reply.send({ data: await service.getAvailability(request.tenancy.workspaceId) }),
      ),
    )

    fastify.put(
      '/api/availability/rules',
      { preHandler: [...auth, requireCapability('availability.manage_own')] },
      handle(async (request, reply) => {
        const body = z
          .object({ rules: z.array(availabilityRuleInputSchema).max(200) })
          .parse(request.body)
        return reply.send({
          data: await service.replaceAvailabilityRules(request.tenancy.workspaceId, body.rules),
        })
      }),
    )

    fastify.post(
      '/api/availability/exceptions',
      { preHandler: [...auth, requireCapability('availability.manage_own')] },
      handle(async (request, reply) => {
        const body = availabilityExceptionInputSchema.parse(request.body)
        return reply.code(201).send({
          data: await service.createAvailabilityException(request.tenancy.workspaceId, body),
        })
      }),
    )

    fastify.delete(
      '/api/availability/exceptions/:id',
      { preHandler: [...auth, requireCapability('availability.manage_own')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        return reply.send({
          data: await service.deleteAvailabilityException(request.tenancy.workspaceId, id),
        })
      }),
    )

    fastify.get(
      '/api/public-links',
      { preHandler: [...auth, requireCapability('publiclink.send')] },
      handle(async (request, reply) =>
        reply.send({ data: await service.listPublicLinks(request.tenancy.workspaceId) }),
      ),
    )

    fastify.post(
      '/api/public-links',
      { preHandler: [...auth, requireCapability('publiclink.create')] },
      handle(async (request, reply) => {
        const body = createPublicLinkSchema.parse(request.body)
        return reply.code(201).send({
          data: await service.createPublicLink(request.tenancy.workspaceId, request.userId, body),
        })
      }),
    )

    fastify.post(
      '/api/public-links/:id/revoke',
      { preHandler: [...auth, requireCapability('publiclink.create')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        return reply.send({
          data: await service.revokePublicLink(request.tenancy.workspaceId, request.userId, id),
        })
      }),
    )

    fastify.delete(
      '/api/public-links/:id',
      { preHandler: [...auth, requireCapability('publiclink.create')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        return reply.send({
          data: await service.deletePublicLink(request.tenancy.workspaceId, request.userId, id),
        })
      }),
    )

    fastify.post(
      '/api/public-links/:id/send',
      { preHandler: [...auth, requireCapability('publiclink.send')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const body = sendPublicLinkSchema.parse(request.body)
        return reply.send({
          data: await service.sendPublicLink(request.tenancy.workspaceId, request.userId, id, body),
        })
      }),
    )

    fastify.get(
      '/api/bookings/pending',
      { preHandler: [...auth, requireCapability('booking.view_own')] },
      handle(async (request, reply) => {
        const query = z
          .object({ staffEmployeeId: z.string().uuid().optional() })
          .parse(request.query)
        return reply.send({
          data: await appointments.listPendingBookings(
            request.tenancy.workspaceId,
            query.staffEmployeeId,
          ),
        })
      }),
    )

    fastify.post(
      '/api/bookings/:id/approve',
      { preHandler: [...auth, requireCapability('booking.approve')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const body = bookingDecisionSchema.parse(request.body ?? {})
        return reply.send({
          data: await appointments.decidePublicBooking(
            request.tenancy.workspaceId,
            id,
            request.userId,
            'approve',
            body.reason,
          ),
        })
      }),
    )

    fastify.post(
      '/api/bookings/:id/decline',
      { preHandler: [...auth, requireCapability('booking.approve')] },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const body = bookingDecisionSchema.parse(request.body ?? {})
        return reply.send({
          data: await appointments.decidePublicBooking(
            request.tenancy.workspaceId,
            id,
            request.userId,
            'decline',
            body.reason,
          ),
        })
      }),
    )
  }
}

export const publicExperienceRoutes = buildPublicExperienceRoutes()
