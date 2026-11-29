// ============================================
// backend/src/services/payments/gateway-webhook.service.ts
//
// Server-side gateway webhook verification telemetry and atomic settlement application.
// Keeps database access, secret lookups, and workspace ownership derivation out of
// route handlers so payment webhook routes stay free of direct DB queries and tenancy hints.
// ============================================

import { createHash } from 'node:crypto'
import { z } from 'zod'
import { supabase } from '../../db'
import { ConflictError, DatabaseError, NotFoundError } from '../../errors/database.error'
import { getSecret } from '../secrets/secret-store'
import { currencyScale } from '../../utils/money-units'

export const providerGatewayWebhookSchema = z
  .object({
    eventId: z.string().trim().min(1).max(160),
    eventType: z.string().trim().min(1).max(80).default('payment.state_changed'),
    paymentId: z.string().uuid(),
    workspaceId: z.string().uuid().optional(),
    processorState: z.enum(['queued_offline', 'pending_capture', 'captured', 'declined', 'voided']),
    externalRef: z.string().trim().min(1).max(120),
    feeMinor: z.number().int().min(0).default(0),
    amountMinor: z.number().int().min(0),
    currency: z
      .string()
      .trim()
      .min(3)
      .max(8)
      .transform((c) => c.toUpperCase()),
    reason: z.string().trim().max(300).optional(),
  })
  .strict()

export type ProviderGatewayWebhookPayload = z.infer<typeof providerGatewayWebhookSchema>

export class CrossTenantPaymentRefusedError extends Error {
  readonly code = 'CROSS_TENANT_PAYMENT_REFUSED'
  readonly statusCode = 403
  constructor() {
    super('CROSS_TENANT_PAYMENT_REFUSED')
  }
}

export async function resolveProviderWebhookSecret(provider: string): Promise<string | null> {
  const key = provider.trim().toLowerCase()
  const vaultSecret = await getSecret(`payment_gateway.${key}.webhook_secret`)
  if (vaultSecret) return vaultSecret
  const envSpecific = process.env[`PAYMENT_WEBHOOK_SECRET_${key.toUpperCase()}`]
  if (envSpecific && envSpecific.trim() !== '') return envSpecific.trim()
  const envDefault = process.env.PAYMENT_WEBHOOK_SECRET
  return envDefault && envDefault.trim() !== '' ? envDefault.trim() : null
}

export async function recordWebhookTelemetryFailure(params: {
  provider: string
  rawBody: string
  status: 'rejected_signature' | 'failed'
  provenance: 'webhook_rejected_signature' | 'failed_processing'
  errorCode: string
  signatureVerified: boolean
}): Promise<void> {
  try {
    let parsed: Record<string, unknown> | null = null
    try {
      parsed = JSON.parse(params.rawBody) as Record<string, unknown>
    } catch {
      parsed = null
    }
    const paymentId = typeof parsed?.paymentId === 'string' ? parsed.paymentId : null
    if (!paymentId || !/^[0-9a-f-]{36}$/i.test(paymentId)) return

    const { data: payRow } = await supabase
      .from('payments')
      .select('id, workspace_id, currency')
      .eq('id', paymentId)
      .maybeSingle()
    if (!payRow) return

    const wsId = String((payRow as { workspace_id: string }).workspace_id)
    const payCur = String((payRow as { currency?: string }).currency ?? '')
    const candidateState =
      typeof parsed?.processorState === 'string' &&
      ['queued_offline', 'pending_capture', 'captured', 'declined', 'voided'].includes(
        parsed.processorState,
      )
        ? parsed.processorState
        : 'pending_capture'

    await supabase.from('payment_gateway_events').insert({
      workspace_id: wsId,
      payment_id: paymentId,
      from_state: null,
      to_state: candidateState,
      gateway_name: params.provider,
      external_ref:
        typeof parsed?.externalRef === 'string' ? parsed.externalRef.slice(0, 120) : null,
      fee_minor: 0,
      signature_verified: params.signatureVerified,
      reason: params.errorCode,
      actor_id: null,
      event_id: null,
      event_type:
        typeof parsed?.eventType === 'string' ? parsed.eventType.slice(0, 80) : 'webhook.rejected',
      amount_minor:
        typeof parsed?.amountMinor === 'number' && Number.isInteger(parsed.amountMinor)
          ? parsed.amountMinor
          : null,
      currency: payCur || null,
      payload_sha256: createHash('sha256').update(params.rawBody, 'utf8').digest('hex'),
      processing_status: params.status,
      provenance: params.provenance,
      last_error: params.errorCode.slice(0, 240),
    })
  } catch {
    // Non-blocking telemetry must never mask the 401/409 security response.
  }
}

export async function applyProviderGatewayWebhook(params: {
  provider: string
  rawBody: string
  payload: ProviderGatewayWebhookPayload
  onWarning?: (details: { paymentId: string; err: unknown }) => void
}) {
  const { provider, rawBody, payload } = params

  // Derive workspace ownership authoritatively from payments row; never trust caller tenant headers.
  const { data: payment, error: pErr } = await supabase
    .from('payments')
    .select('id, workspace_id, method, currency, amount')
    .eq('id', payload.paymentId)
    .maybeSingle()
  if (pErr) {
    throw new DatabaseError('Failed to verify payment for webhook', pErr)
  }
  if (!payment) {
    throw new NotFoundError('Payment')
  }

  const authWorkspaceId = String((payment as { workspace_id: string }).workspace_id)
  if (payload.workspaceId && payload.workspaceId !== authWorkspaceId) {
    throw new CrossTenantPaymentRefusedError()
  }

  const payloadSha256 = createHash('sha256').update(rawBody, 'utf8').digest('hex')
  const scale = currencyScale(String((payment as { currency: string }).currency))

  const rpcRes = await supabase.rpc('apply_payment_gateway_event', {
    p_payment_id: payload.paymentId,
    p_gateway_name: provider,
    p_event_id: payload.eventId,
    p_event_type: payload.eventType,
    p_to_state: payload.processorState,
    p_external_ref: payload.externalRef,
    p_fee_minor: payload.feeMinor,
    p_amount_minor: payload.amountMinor,
    p_currency: payload.currency,
    p_scale: scale,
    p_payload_sha256: payloadSha256,
    p_reason: payload.reason ?? `Signed ${provider} webhook`,
    p_actor_id: null,
  })

  if (rpcRes.error) {
    const msg = String(rpcRes.error.message ?? '')
    await recordWebhookTelemetryFailure({
      provider,
      rawBody,
      status: 'failed',
      provenance: 'failed_processing',
      errorCode: msg || 'GATEWAY_WEBHOOK_RPC_ERROR',
      signatureVerified: true,
    })
    if (msg.includes('PAYMENT_NOT_FOUND')) throw new NotFoundError('Payment')
    if (msg.includes('GATEWAY_CURRENCY_MISMATCH')) {
      throw new ConflictError('GATEWAY_CURRENCY_MISMATCH')
    }
    if (msg.includes('GATEWAY_AMOUNT_MISMATCH')) {
      throw new ConflictError('GATEWAY_AMOUNT_MISMATCH')
    }
    if (msg.includes('GATEWAY_EVENT_PAYLOAD_CONFLICT')) {
      throw new ConflictError('GATEWAY_EVENT_PAYLOAD_CONFLICT')
    }
    if (msg.includes('PROCESSOR_STATE_TRANSITION_NOT_ALLOWED')) {
      throw new ConflictError('PROCESSOR_STATE_TRANSITION_NOT_ALLOWED')
    }
    throw new DatabaseError('Atomic gateway webhook transaction failed', rpcRes.error)
  }

  const rpcData = (rpcRes.data ?? {}) as {
    workspaceId?: string
    paymentId?: string
    processorState?: string
    externalRef?: string
    eventId?: string
    currency?: string
    signatureVerified?: boolean
    replay?: boolean
  }

  let downstreamWarning: string | null = null
  if (!rpcData.replay) {
    const { error: actErr } = await supabase.from('activities').insert({
      workspace_id: authWorkspaceId,
      user_id: null,
      entity_type: 'payment',
      entity_id: payload.paymentId,
      action: `gateway.${payload.processorState}`,
      title: `Gateway ${provider}: ${payload.processorState} (${payload.externalRef})`,
    })
    if (actErr) {
      downstreamWarning = actErr.message ?? 'DOWNSTREAM_ACTIVITY_FAILED'
      params.onWarning?.({ paymentId: payload.paymentId, err: actErr })
    }
  }

  return {
    workspaceId: rpcData.workspaceId ?? authWorkspaceId,
    paymentId: rpcData.paymentId ?? payload.paymentId,
    processorState: rpcData.processorState ?? payload.processorState,
    externalRef: rpcData.externalRef ?? payload.externalRef,
    eventId: rpcData.eventId ?? payload.eventId,
    currency: rpcData.currency ?? payload.currency,
    signatureVerified: true,
    replay: Boolean(rpcData.replay),
    ...(downstreamWarning ? { downstreamWarning } : {}),
  }
}
