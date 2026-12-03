// ============================================
// backend/src/routes/engagement.routes.ts
//
// Core C10 — 10 Customer Engagement Micro-Engines & Public Portal (/p/:slug/*)
// Authenticated staff/owner routes + rate-limited public customer routes.
// ============================================

import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  engagementConfirmationCardCreateSchema,
  engagementGroupSessionCreateSchema,
  engagementInquiryCreateSchema,
  engagementNotifyMeCreateSchema,
  engagementPeerLinkCreateSchema,
  engagementVisualApprovalCreateSchema,
} from '@hisabche/validation'

import { authenticate } from '../middleware/auth.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import {
  EngagementError,
  engagementService,
  type EngagementService,
} from '../services/engagement/engagement.service'
import {
  PublicExperienceError,
  publicExperienceService,
} from '../services/public-experience/public-experience.service'

const idParams = z.object({ id: z.string().uuid() })
const slugParams = z.object({ slug: z.string().trim().min(2).max(80) })
const slugTokenParams = z.object({
  slug: z.string().trim().min(2).max(80),
  token: z.string().trim().min(8).max(128),
})

const settingsUpdateBody = z
  .object({
    slug: z.string().trim().min(2).max(80),
    settings: z.record(z.string(), z.unknown()),
  })
  .strict()

const livePulseBody = z
  .object({
    color: z.enum(['QUIET', 'MODERATE', 'BUSY', 'OFFLINE']),
    waitMinutes: z.number().int().min(0).max(600).nullable(),
    remainingCount: z.number().int().min(0).max(100000).nullable(),
    note: z.string().trim().max(240).nullable().optional(),
    overloaded: z.boolean().optional(),
  })
  .strict()

const peerCheckBody = z
  .object({
    peerWorkspaceId: z.string().uuid(),
    inStock: z.boolean(),
  })
  .strict()

const publicApprovalDecideBody = z
  .object({
    decision: z.enum(['APPROVED', 'REVISION_REQUESTED']),
    revisionNote: z.string().trim().max(500).optional(),
  })
  .strict()

const publicGroupActBody = z
  .object({
    action: z.enum(['VOTE', 'JOIN']),
    itemId: z.string().trim().min(1).max(64).optional(),
    vote: z.enum(['UP', 'DOWN']).optional(),
    participantToken: z.string().trim().min(8).max(128).optional(),
  })
  .strict()

const publicPassportTransferBody = z
  .object({
    newOwnerPhone: z.string().trim().min(5).max(32),
  })
  .strict()

const publicBookBody = z
  .object({
    serviceName: z.string().trim().min(1).max(160),
    slotIso: z.string().trim().min(10).max(64),
    customerName: z.string().trim().min(1).max(120),
    customerPhone: z.string().trim().min(5).max(32),
  })
  .strict()

export function buildEngagementRoutes(service: EngagementService) {
  return async function engagementRoutes(fastify: FastifyInstance) {
    const read = [authenticate, requireWorkspaceContext, requireCapability('customer.read')]
    const write = [authenticate, requireWorkspaceContext, requireCapability('customer.write')]

    const fail = (reply: FastifyReply, err: unknown) => {
      if (err instanceof z.ZodError) {
        return reply.code(400).send({ error: 'VALIDATION_FAILED', details: err.errors })
      }
      if (err instanceof EngagementError) {
        return reply.code(err.statusCode).send({ error: err.code, code: err.code })
      }
      fastify.log.error(err)
      return reply.code(500).send({ error: 'INTERNAL_SERVER_ERROR' })
    }

    const handle =
      (fn: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>) =>
      async (request: FastifyRequest, reply: FastifyReply) => {
        try {
          return await fn(request, reply)
        } catch (err) {
          return fail(reply, err)
        }
      }

    // ─── Owner Settings & Live Pulse ──────────────────────────────────────────
    fastify.get(
      '/api/settings/engagement',
      { preHandler: read },
      handle(async (request, reply) => reply.send(await service.getSettings(request.tenancy))),
    )

    fastify.put(
      '/api/settings/engagement',
      { preHandler: write },
      handle(async (request, reply) => {
        if (request.tenancy.role !== 'owner') {
          return reply.code(403).send({ error: 'OWNER_ONLY_ENGAGEMENT_TOGGLES' })
        }
        const body = settingsUpdateBody.parse(request.body)
        return reply.send(await service.updateSettings(request.tenancy, body.slug, body.settings))
      }),
    )

    fastify.get(
      '/api/engagement/overview',
      { preHandler: read },
      handle(async (request, reply) => reply.send(await service.getOverview(request.tenancy))),
    )

    fastify.put(
      '/api/engagement/live-pulse',
      { preHandler: write },
      handle(async (request, reply) => {
        const body = livePulseBody.parse(request.body)
        return reply.send(await service.updateLivePulse(request.tenancy, body))
      }),
    )

    // ─── Inquiries, Visual Approvals, Notify-Me, Cards, Groups, Peers ─────────
    fastify.get(
      '/api/engagement/inquiries',
      { preHandler: read },
      handle(async (request, reply) =>
        reply.send({ data: await service.listInquiries(request.tenancy) }),
      ),
    )

    fastify.get(
      '/api/engagement/visual-approvals',
      { preHandler: read },
      handle(async (request, reply) =>
        reply.send({ data: await service.listVisualApprovals(request.tenancy) }),
      ),
    )

    fastify.post(
      '/api/engagement/visual-approvals',
      { preHandler: write },
      handle(async (request, reply) => {
        const body = engagementVisualApprovalCreateSchema.parse(request.body)
        return reply.code(201).send(await service.createVisualApproval(request.tenancy, body))
      }),
    )

    fastify.get(
      '/api/engagement/notify-me',
      { preHandler: read },
      handle(async (request, reply) =>
        reply.send({ data: await service.listNotifyMe(request.tenancy) }),
      ),
    )

    fastify.post(
      '/api/engagement/notify-me',
      { preHandler: write },
      handle(async (request, reply) => {
        const body = engagementNotifyMeCreateSchema.parse(request.body)
        return reply.code(201).send(await service.createNotifyMe(request.tenancy, body))
      }),
    )

    fastify.post(
      '/api/engagement/notify-me/:id/notify',
      { preHandler: write },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        return reply.send(await service.markNotifyMeNotified(request.tenancy, id))
      }),
    )

    fastify.get(
      '/api/engagement/confirmation-cards',
      { preHandler: read },
      handle(async (request, reply) =>
        reply.send({ data: await service.listConfirmationCards(request.tenancy) }),
      ),
    )

    fastify.post(
      '/api/engagement/confirmation-cards',
      { preHandler: write },
      handle(async (request, reply) => {
        const body = engagementConfirmationCardCreateSchema.parse(request.body)
        return reply.code(201).send(await service.createConfirmationCard(request.tenancy, body))
      }),
    )

    fastify.post(
      '/api/engagement/confirmation-cards/:id/lock',
      { preHandler: write },
      handle(async (request, reply) => {
        const { id } = idParams.parse(request.params)
        return reply.send(await service.lockConfirmationCard(request.tenancy, id))
      }),
    )

    fastify.get(
      '/api/engagement/group-sessions',
      { preHandler: read },
      handle(async (request, reply) =>
        reply.send({ data: await service.listGroupSessions(request.tenancy) }),
      ),
    )

    fastify.post(
      '/api/engagement/group-sessions',
      { preHandler: write },
      handle(async (request, reply) => {
        const body = engagementGroupSessionCreateSchema.parse(request.body)
        return reply.code(201).send(await service.createGroupSession(request.tenancy, body))
      }),
    )

    fastify.get(
      '/api/engagement/peer-links',
      { preHandler: read },
      handle(async (request, reply) =>
        reply.send({ data: await service.listPeerLinks(request.tenancy) }),
      ),
    )

    fastify.post(
      '/api/engagement/peer-links',
      { preHandler: write },
      handle(async (request, reply) => {
        if (request.tenancy.role !== 'owner') {
          return reply.code(403).send({ error: 'OWNER_ONLY_PEER_NETWORK' })
        }
        const body = engagementPeerLinkCreateSchema.parse(request.body)
        return reply.code(201).send(await service.createPeerLink(request.tenancy, body))
      }),
    )

    fastify.delete(
      '/api/engagement/peer-links/:id',
      { preHandler: write },
      handle(async (request, reply) => {
        if (request.tenancy.role !== 'owner') {
          return reply.code(403).send({ error: 'OWNER_ONLY_PEER_NETWORK' })
        }
        const { id } = idParams.parse(request.params)
        return reply.send(await service.revokePeerLink(request.tenancy, id))
      }),
    )

    fastify.post(
      '/api/engagement/peer-links/check',
      { preHandler: read },
      handle(async (request, reply) => {
        const body = peerCheckBody.parse(request.body)
        return reply.send(
          await service.checkPeerAvailability(request.tenancy, body.peerWorkspaceId, body.inStock),
        )
      }),
    )

    // ─── Public Customer Portal Routes (/api/public/p/:slug/*) ────────────────
    const publicRateLimit = { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }

    fastify.get(
      '/api/public/p/:slug',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        return reply.send(await service.getPublicPortalHome(slug))
      }),
    )

    fastify.post(
      '/api/public/p/:slug/book',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        const rawBody = request.body as Record<string, unknown>
        // When structured booking payload is provided (serviceProductId + startTime + idempotencyKey),
        // create a REAL appointment through PublicExperienceService -> AppointmentService.
        if (
          rawBody &&
          typeof rawBody.serviceProductId === 'string' &&
          typeof rawBody.startTime === 'string' &&
          typeof rawBody.idempotencyKey === 'string'
        ) {
          try {
            const created = await publicExperienceService.bookPublicSlot(slug, {
              serviceProductId: rawBody.serviceProductId,
              staffEmployeeId:
                typeof rawBody.staffEmployeeId === 'string' ? rawBody.staffEmployeeId : null,
              resourceId: typeof rawBody.resourceId === 'string' ? rawBody.resourceId : null,
              startTime: rawBody.startTime,
              customerName: String(rawBody.customerName ?? ''),
              customerPhone: String(rawBody.customerPhone ?? ''),
              notes: typeof rawBody.notes === 'string' ? rawBody.notes : undefined,
              idempotencyKey: rawBody.idempotencyKey,
            })
            return reply.code(201).send(created)
          } catch (err) {
            if (err instanceof PublicExperienceError) {
              return reply
                .code(err.statusCode)
                .send({ error: err.message, code: err.code, ...(err.extra ?? {}) })
            }
            throw err
          }
        }
        // Fallback for legacy quick-request callers without slot/service UUIDs:
        const body = publicBookBody.parse(request.body)
        const result = await service.submitPublicInquiry(slug, {
          customerName: body.customerName,
          customerPhone: body.customerPhone,
          answers: { serviceName: body.serviceName, slotIso: body.slotIso },
          notes: `Booking request: ${body.serviceName} @ ${body.slotIso}`,
        })
        return reply.code(201).send({ status: 'BOOKING_REQUESTED', ...result })
      }),
    )

    fastify.post(
      '/api/public/p/:slug/inquire',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug } = slugParams.parse(request.params)
        const body = engagementInquiryCreateSchema.parse(request.body)
        return reply.code(201).send(await service.submitPublicInquiry(slug, body))
      }),
    )

    fastify.get(
      '/api/public/p/:slug/approve/:token',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug, token } = slugTokenParams.parse(request.params)
        return reply.send(await service.getPublicApproval(slug, token))
      }),
    )

    fastify.post(
      '/api/public/p/:slug/approve/:token',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug, token } = slugTokenParams.parse(request.params)
        const body = publicApprovalDecideBody.parse(request.body)
        return reply.send(
          await service.decidePublicApproval(slug, token, body.decision, body.revisionNote),
        )
      }),
    )

    fastify.get(
      '/api/public/p/:slug/group/:token',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug, token } = slugTokenParams.parse(request.params)
        return reply.send(await service.getPublicGroup(slug, token))
      }),
    )

    fastify.post(
      '/api/public/p/:slug/group/:token',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug, token } = slugTokenParams.parse(request.params)
        const body = publicGroupActBody.parse(request.body)
        return reply.send(await service.actPublicGroup(slug, token, body))
      }),
    )

    fastify.get(
      '/api/public/p/:slug/passport/:token',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug, token } = slugTokenParams.parse(request.params)
        return reply.send(await service.getPublicPassport(slug, token))
      }),
    )

    fastify.post(
      '/api/public/p/:slug/passport/:token/transfer',
      publicRateLimit,
      handle(async (request, reply) => {
        const { slug, token } = slugTokenParams.parse(request.params)
        const body = publicPassportTransferBody.parse(request.body)
        return reply.send(await service.transferPublicPassport(slug, token, body.newOwnerPhone))
      }),
    )
  }
}

export const engagementRoutes = buildEngagementRoutes(engagementService)
