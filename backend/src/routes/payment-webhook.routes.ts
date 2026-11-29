// ============================================
// backend/src/routes/payment-webhook.routes.ts
//
// V58 · P0-4 & V100 · P0-4.1 — Provider Webhook Surface (Isolated Raw-Body Plugin)
//
// Registered endpoints:
//   - POST /api/webhooks/stripe                (Platform Stripe subscription billing)
//   - POST /api/payments/gateway/webhook/:provider  (Customer payment gateway callbacks)
//
// Security contract:
//   1. Registered in `publicPaths` (no user JWT / no browser session / never trusts x-workspace-id).
//   2. Scoped `application/json` parser preserves exact raw bytes (`parseAs: 'string'`).
//   3. Verifies `t=<unix-seconds>,v1=<hex-hmac>` HMAC-SHA256 signature against RAW bytes
//      and bounded replay window (`verifyWebhookSignature`, timingSafeEqual).
//   4. Delegates persistence and workspace ownership resolution to gateway-webhook.service.ts.
// ============================================

import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import WebhookService from '../services/webhook.service'
import {
  applyProviderGatewayWebhook,
  CrossTenantPaymentRefusedError,
  providerGatewayWebhookSchema,
  recordWebhookTelemetryFailure,
  resolveProviderWebhookSecret,
} from '../services/payments/gateway-webhook.service'
import {
  DEFAULT_TOLERANCE_SECONDS,
  verifyWebhookSignature,
} from '../services/payments/webhook-signature.domain'

/** Stripe event envelope — only what mapping needs. */
interface StripeEnvelope {
  id?: unknown
  type?: unknown
  data?: { object?: unknown }
}

export async function paymentWebhookRoutes(fastify: FastifyInstance) {
  // Raw-body parser, this plugin only (never re-serialize JSON before HMAC check).
  fastify.addContentTypeParser<string>(
    'application/json',
    { parseAs: 'string' },
    (_request, body, done) => done(null, body),
  )

  fastify.post(
    '/api/webhooks/stripe',
    // No authenticate: the signature IS the authentication.
    async (request: FastifyRequest, reply: FastifyReply) => {
      const secret = process.env.STRIPE_WEBHOOK_SECRET
      if (!secret) {
        request.log.warn('Stripe webhook received but STRIPE_WEBHOOK_SECRET is not configured')
        return reply.code(503).send({
          error: 'webhook_not_configured',
          message: 'Webhook secret is not configured on the server.',
        })
      }

      const rawBody = typeof request.body === 'string' ? request.body : ''
      if (!rawBody) {
        return reply.code(400).send({ error: 'invalid_payload' })
      }

      const outcome = verifyWebhookSignature(rawBody, request.headers['stripe-signature'], secret)
      if (!outcome.ok) {
        request.log.warn({ reason: outcome.reason }, 'Stripe webhook signature refused')
        return reply.code(400).send({ error: 'invalid_signature', reason: outcome.reason })
      }

      let envelope: StripeEnvelope
      try {
        envelope = JSON.parse(rawBody) as StripeEnvelope
      } catch {
        return reply.code(400).send({ error: 'invalid_payload' })
      }
      if (typeof envelope.id !== 'string' || typeof envelope.type !== 'string') {
        return reply.code(400).send({ error: 'invalid_payload' })
      }

      const webhookService = new WebhookService()
      const result = await webhookService.processWebhook({
        id: envelope.id,
        type: envelope.type,
        data: (envelope.data?.object as Record<string, unknown> | undefined) ?? {},
        timestamp: outcome.timestamp,
      })

      return reply.code(200).send({ received: true, handled: result.success })
    },
  )

  // V100 P0 (4.1): Provider-neutral raw-body signed payment gateway callback
  fastify.post(
    '/api/payments/gateway/webhook/:provider',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { provider } = z
        .object({ provider: z.string().trim().min(2).max(40) })
        .parse(request.params)
      const normalizedProvider = provider.toLowerCase()

      const secret = await resolveProviderWebhookSecret(normalizedProvider)
      if (!secret) {
        return reply.code(503).send({
          status: 'BLOCKED_EXTERNAL_CREDENTIAL',
          code: 'GATEWAY_WEBHOOK_NOT_CONFIGURED',
          provider: normalizedProvider,
          error: 'No customer payment gateway webhook secret configured on server',
        })
      }

      const rawBody = typeof request.body === 'string' ? request.body : ''
      if (!rawBody) {
        return reply
          .code(400)
          .send({ error: 'INVALID_WEBHOOK_PAYLOAD', code: 'INVALID_WEBHOOK_PAYLOAD' })
      }

      const sigHeader =
        request.headers['x-hisabche-signature'] ?? request.headers['stripe-signature']
      const outcome = verifyWebhookSignature(
        rawBody,
        sigHeader,
        secret,
        new Date(),
        DEFAULT_TOLERANCE_SECONDS,
      )
      if (!outcome.ok) {
        const code =
          outcome.reason === 'missing_header'
            ? 'GATEWAY_SIGNATURE_REQUIRED'
            : outcome.reason === 'timestamp_out_of_tolerance'
              ? 'GATEWAY_TIMESTAMP_EXPIRED'
              : 'GATEWAY_SIGNATURE_INVALID'
        await recordWebhookTelemetryFailure({
          provider: normalizedProvider,
          rawBody,
          status: 'rejected_signature',
          provenance: 'webhook_rejected_signature',
          errorCode: code,
          signatureVerified: false,
        })
        return reply.code(401).send({ error: code, code, reason: outcome.reason })
      }

      let parsedJson: unknown
      try {
        parsedJson = JSON.parse(rawBody)
      } catch {
        return reply
          .code(400)
          .send({ error: 'INVALID_WEBHOOK_PAYLOAD', code: 'INVALID_WEBHOOK_PAYLOAD' })
      }

      const bodyResult = providerGatewayWebhookSchema.safeParse(parsedJson)
      if (!bodyResult.success) {
        return reply.code(400).send({
          error: 'INVALID_WEBHOOK_PAYLOAD',
          code: 'INVALID_WEBHOOK_PAYLOAD',
          message: bodyResult.error.errors[0]?.message ?? 'Invalid webhook payload',
        })
      }

      try {
        const data = await applyProviderGatewayWebhook({
          provider: normalizedProvider,
          rawBody,
          payload: bodyResult.data,
          onWarning: ({ paymentId, err }) => {
            request.log.warn({ paymentId, err }, 'Downstream webhook activity failed')
          },
        })
        return reply.send({ data })
      } catch (err) {
        if (err instanceof CrossTenantPaymentRefusedError) {
          return reply.code(403).send({ error: err.code, code: err.code })
        }
        throw err
      }
    },
  )
}
