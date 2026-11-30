// ============================================
// packages/local-engine/src/routes/vertical-ops.ts
//
// Offline SQLite routes for the 13 specialized single-core capabilities.
// Mirrors `backend/src/routes/vertical-ops.routes.ts` cleanly.
// ============================================

import { buildEnqueue } from '@hisabche/app-bridge'
import {
  SPECIALIZED_VERTICAL_CAPABILITIES,
  VERTICAL_CAPABILITY_SPECS,
  createVerticalOpSchema,
  specializedVerticalCapabilitySchema,
  updateVerticalOpStatusSchema,
  type SpecializedVerticalCapability,
  type VerticalOpStatus,
} from '@hisabche/validation'
import { requireCapability, requireLocalProfileCapability } from '../auth'
import { HttpError, ValidationError } from '../errors'
import type { Router } from '../router'
import type { RouteHandlerContext } from '../types'
import { newId, nowIso } from './people-common'

interface LocalVerticalRow {
  id: string
  workspace_id: string
  capability_key: SpecializedVerticalCapability
  reference_code: string
  title: string
  party_id: string | null
  related_record_id: string | null
  amount_minor: number | null
  currency: string | null
  quantity_milli: number | null
  status: VerticalOpStatus
  event_date: string
  metadata_json: string
  client_request_id: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

function mapLocalRow(r: LocalVerticalRow) {
  let metadata: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(r.metadata_json) as unknown
    if (parsed && typeof parsed === 'object') metadata = parsed as Record<string, unknown>
  } catch {
    metadata = {}
  }
  return {
    id: r.id,
    workspaceId: r.workspace_id,
    capabilityKey: r.capability_key,
    referenceCode: r.reference_code,
    title: r.title,
    partyId: r.party_id ?? null,
    relatedRecordId: r.related_record_id ?? null,
    amountMinor: r.amount_minor ?? null,
    currency: r.currency ?? null,
    quantityMilli: r.quantity_milli ?? null,
    status: r.status,
    eventDate: r.event_date,
    metadata,
    createdBy: r.created_by ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export function registerVerticalOpsRoutes(router: Router): void {
  router.get('/vertical-ops', (c: RouteHandlerContext) => {
    const rawCap = c.query.capabilityKey
    const capabilityKey =
      typeof rawCap === 'string' && rawCap.length > 0
        ? specializedVerticalCapabilitySchema.parse(rawCap)
        : undefined
    requireLocalProfileCapability(c, capabilityKey ?? SPECIALIZED_VERTICAL_CAPABILITIES)

    const rows = capabilityKey
      ? c.db.all<LocalVerticalRow>(
          `SELECT * FROM local_vertical_ops
           WHERE workspace_id = ? AND capability_key = ? AND deleted_at IS NULL
           ORDER BY event_date DESC, created_at DESC`,
          [c.ctx.workspaceId, capabilityKey],
        )
      : c.db.all<LocalVerticalRow>(
          `SELECT * FROM local_vertical_ops
           WHERE workspace_id = ? AND deleted_at IS NULL
           ORDER BY event_date DESC, created_at DESC`,
          [c.ctx.workspaceId],
        )

    return { data: rows.map(mapLocalRow) }
  })

  router.post('/vertical-ops', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.create')
    const parsed = createVerticalOpSchema.safeParse(c.body)
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'VERTICAL_OP_INVALID')
    }
    const input = parsed.data
    requireLocalProfileCapability(c, input.capabilityKey)
    const spec = VERTICAL_CAPABILITY_SPECS[input.capabilityKey]
    const status = input.status ?? spec.defaultStatus

    if (input.clientRequestId) {
      const existing = c.db.get<LocalVerticalRow>(
        `SELECT * FROM local_vertical_ops
         WHERE workspace_id = ? AND client_request_id = ? AND deleted_at IS NULL`,
        [c.ctx.workspaceId, input.clientRequestId],
      )
      if (existing) {
        return { __status: 200, __data: { data: mapLocalRow(existing) } }
      }
    }

    const id = newId()
    const now = nowIso()
    const eventDate = input.eventDate ?? now.slice(0, 10)
    const metaJson = JSON.stringify(input.metadata ?? {})

    c.db.run(
      `INSERT INTO local_vertical_ops (
        id, workspace_id, capability_key, reference_code, title,
        party_id, related_record_id, amount_minor, currency, quantity_milli,
        status, event_date, metadata_json, client_request_id, created_by,
        created_at, updated_at, origin, sync_state
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'local', 'local_only')`,
      [
        id,
        c.ctx.workspaceId,
        input.capabilityKey,
        input.referenceCode,
        input.title,
        input.partyId ?? null,
        input.relatedRecordId ?? null,
        input.amountMinor ?? null,
        input.currency ?? null,
        input.quantityMilli ?? null,
        status,
        eventDate,
        metaJson,
        input.clientRequestId ?? null,
        c.ctx.userId,
        now,
        now,
      ],
    )

    if (c.headers?.['x-hisabche-queue'] === '1') {
      const enq = buildEnqueue({
        entity: 'local_vertical_ops',
        operation: 'create',
        clientId: id,
        payload: { id, ...input, status, eventDate },
        userId: c.headers?.['x-hisabche-user-id'] ?? c.ctx.userId,
        workspaceId: c.ctx.workspaceId,
      })
      c.db.run(enq.sql, enq.params)
    }

    const created = c.db.get<LocalVerticalRow>('SELECT * FROM local_vertical_ops WHERE id = ?', [
      id,
    ])
    return { __status: 201, __data: { data: mapLocalRow(created!) } }
  })

  router.patch('/vertical-ops/:id', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.create')
    const id = c.params.id
    if (!id) throw new ValidationError('MISSING_ID')

    const parsed = updateVerticalOpStatusSchema.safeParse(c.body)
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'VERTICAL_OP_STATUS_INVALID')
    }

    const existing = c.db.get<LocalVerticalRow>(
      `SELECT * FROM local_vertical_ops WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL`,
      [id, c.ctx.workspaceId],
    )
    if (!existing) {
      throw new HttpError(404, 'Vertical operation record not found', 'NOT_FOUND')
    }
    requireLocalProfileCapability(c, existing.capability_key)

    const spec = VERTICAL_CAPABILITY_SPECS[existing.capability_key]
    if (!spec.allowedStatuses.includes(parsed.data.status)) {
      throw new ValidationError(`Status "${parsed.data.status}" is not allowed`)
    }

    const now = nowIso()
    let nextMeta = existing.metadata_json
    if (parsed.data.notes) {
      const obj = mapLocalRow(existing).metadata
      nextMeta = JSON.stringify({ ...obj, notes: parsed.data.notes })
    }

    c.db.run(
      `UPDATE local_vertical_ops SET status = ?, metadata_json = ?, updated_at = ?
       WHERE id = ? AND workspace_id = ?`,
      [parsed.data.status, nextMeta, now, id, c.ctx.workspaceId],
    )

    const updated = c.db.get<LocalVerticalRow>(
      `SELECT * FROM local_vertical_ops WHERE id = ? AND workspace_id = ?`,
      [id, c.ctx.workspaceId],
    )
    return { data: mapLocalRow(updated!) }
  })
}
