// ============================================
// backend/src/routes/project-deliveries.routes.ts
//
// A translation project's languages and delivered files (owner, 5 Dec 2026),
// plus the customer's private download link — ProjectDeliveryService.
// Guards match the project routes they extend (member of the workspace).
// ============================================

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'

import { authenticate } from '../middleware/auth.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { sendFailure } from '../errors/http-failure'
import { ProjectDeliveryService } from '../services/project-deliveries/project-delivery.service'

const LANGUAGE = z
  .string()
  .trim()
  .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/, 'LANGUAGE_CODE_INVALID')
const languagesBody = z
  .object({ sourceLanguage: LANGUAGE.nullable(), targetLanguage: LANGUAGE.nullable() })
  .strict()
  .refine(
    (data) =>
      data.sourceLanguage === null ||
      data.targetLanguage === null ||
      data.sourceLanguage !== data.targetLanguage,
    { message: 'LANGUAGES_SAME', path: ['targetLanguage'] },
  )
const addBody = z
  .object({
    base64: z.string().min(1),
    fileName: z.string().min(1).max(260),
    note: z.string().max(1000).optional(),
  })
  .strict()
const projectParams = z.object({ id: z.string().uuid() })
const deliveryParams = z.object({ id: z.string().uuid(), deliveryId: z.string().uuid() })

/** The customer's link, on this API's own origin. */
function linkOf(request: FastifyRequest, token: string): string {
  return `${request.protocol}://${request.headers.host ?? ''}/api/public/deliveries/${token}`
}

export async function projectDeliveriesRoutes(fastify: FastifyInstance) {
  const service = new ProjectDeliveryService()
  const member = [authenticate, requireWorkspaceContext]
  // A change to a job or a file handed to a customer: the same capability the
  // project money routes require.
  const writer = [authenticate, requireWorkspaceContext, requireCapability('invoice.create')]

  fastify.get('/api/translation/jobs', { preHandler: member }, async (request, reply) => {
    try {
      return reply.send({ data: await service.listJobs(request.tenancy.workspaceId) })
    } catch (err) {
      return sendFailure(reply, fastify.log, err, 'Failed to read the jobs')
    }
  })

  fastify.get('/api/projects/:id/translation', { preHandler: member }, async (request, reply) => {
    try {
      const { id } = projectParams.parse(request.params)
      const languages = await service.languagesOf(request.tenancy.workspaceId, id)
      return reply.send({ data: languages })
    } catch (err) {
      return sendFailure(reply, fastify.log, err, 'Failed to read the languages')
    }
  })

  fastify.put('/api/projects/:id/translation', { preHandler: writer }, async (request, reply) => {
    try {
      const { id } = projectParams.parse(request.params)
      const body = languagesBody.parse(request.body)
      const data = await service.setLanguages(request.tenancy.workspaceId, id, body)
      return reply.send({ data })
    } catch (err) {
      return sendFailure(reply, fastify.log, err, 'Failed to save the languages')
    }
  })

  fastify.get('/api/projects/:id/deliveries', { preHandler: member }, async (request, reply) => {
    try {
      const { id } = projectParams.parse(request.params)
      return reply.send({ data: await service.list(request.tenancy.workspaceId, id) })
    } catch (err) {
      return sendFailure(reply, fastify.log, err, 'Failed to read the deliveries')
    }
  })

  fastify.post('/api/projects/:id/deliveries', { preHandler: writer }, async (request, reply) => {
    try {
      const { id } = projectParams.parse(request.params)
      const body = addBody.parse(request.body)
      const { delivery, token } = await service.add(request.tenancy, id, body)
      return reply.code(201).send({ data: { ...delivery, link: linkOf(request, token) } })
    } catch (err) {
      return sendFailure(reply, fastify.log, err, 'Failed to deliver the file')
    }
  })

  fastify.post(
    '/api/projects/:id/deliveries/:deliveryId/link',
    { preHandler: writer },
    async (request, reply) => {
      try {
        const { id, deliveryId } = deliveryParams.parse(request.params)
        const { delivery, token } = await service.renewLink(
          request.tenancy.workspaceId,
          id,
          deliveryId,
        )
        return reply.send({ data: { ...delivery, link: linkOf(request, token) } })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to renew the link')
      }
    },
  )

  // The customer's link: no sign-in, rate-limited, answers a 60-second redirect.
  fastify.get(
    '/api/public/deliveries/:token',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      try {
        const { token } = z.object({ token: z.string() }).parse(request.params)
        const url = await service.openLink(token)
        reply.header('Cache-Control', 'no-store')
        reply.header('Referrer-Policy', 'no-referrer')
        return reply.redirect(url, 302)
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to open the link')
      }
    },
  )
}
