// ============================================
// backend/src/services/vertical-ops.service.ts
//
// Single-Core Vertical Operations Service supporting all 13 industry
// capabilities through `public.vertical_operation_records` and `.rpc()`.
// ============================================

import {
  VERTICAL_CAPABILITY_SPECS,
  createVerticalOpSchema,
  type CreateVerticalOpInput,
  type SpecializedVerticalCapability,
  type VerticalOpStatus,
} from '@hisabche/validation'
import { supabase } from '../db'
import { DatabaseError, NotFoundError } from '../errors/database.error'
import { ValidationError } from '../errors/validation.error'
import type { TenancyContext } from './tenancy.service'
import { logBusinessEvent } from './event-log.service'

export interface VerticalOpRecord {
  id: string
  workspaceId: string
  capabilityKey: SpecializedVerticalCapability
  referenceCode: string
  title: string
  partyId: string | null
  relatedRecordId: string | null
  amountMinor: number | null
  currency: string | null
  quantityMilli: number | null
  status: VerticalOpStatus
  eventDate: string
  metadata: Record<string, unknown>
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

interface RawRow {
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
  metadata: Record<string, unknown> | null
  created_by: string | null
  created_at: string
  updated_at: string
}

function mapRow(raw: RawRow): VerticalOpRecord {
  return {
    id: raw.id,
    workspaceId: raw.workspace_id,
    capabilityKey: raw.capability_key,
    referenceCode: raw.reference_code,
    title: raw.title,
    partyId: raw.party_id ?? null,
    relatedRecordId: raw.related_record_id ?? null,
    amountMinor: raw.amount_minor ?? null,
    currency: raw.currency ?? null,
    quantityMilli: raw.quantity_milli ?? null,
    status: raw.status,
    eventDate: raw.event_date,
    metadata: raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {},
    createdBy: raw.created_by ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }
}

export class VerticalOpsService {
  async list(
    tenancy: TenancyContext,
    capabilityKey?: SpecializedVerticalCapability,
  ): Promise<VerticalOpRecord[]> {
    let query = supabase
      .from('vertical_operation_records')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .is('deleted_at', null)

    if (capabilityKey) {
      query = query.eq('capability_key', capabilityKey)
    }

    const { data, error } = await query
      .order('event_date', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      throw new DatabaseError('Failed to list vertical operation records', error)
    }

    return ((data ?? []) as RawRow[]).map(mapRow)
  }

  async record(
    tenancy: TenancyContext,
    rawInput: CreateVerticalOpInput,
  ): Promise<VerticalOpRecord> {
    const parsed = createVerticalOpSchema.parse(rawInput)
    const spec = VERTICAL_CAPABILITY_SPECS[parsed.capabilityKey]
    const status = parsed.status ?? spec.defaultStatus

    const { data, error } = await supabase.rpc('record_vertical_operation', {
      p_workspace_id: tenancy.workspaceId,
      p_capability_key: parsed.capabilityKey,
      p_reference_code: parsed.referenceCode,
      p_title: parsed.title,
      p_party_id: parsed.partyId ?? null,
      p_related_record_id: parsed.relatedRecordId ?? null,
      p_amount_minor: parsed.amountMinor ?? null,
      p_currency: parsed.currency ?? null,
      p_quantity_milli: parsed.quantityMilli ?? null,
      p_status: status,
      p_event_date: parsed.eventDate ?? null,
      p_metadata: parsed.metadata ?? {},
      p_created_by: tenancy.userId,
      p_client_request_id: parsed.clientRequestId ?? null,
    })

    if (error || !data) {
      throw new DatabaseError('Failed to record vertical operation', error)
    }

    const row = Array.isArray(data) ? (data[0] as RawRow | undefined) : (data as RawRow)
    if (!row) {
      throw new DatabaseError('Vertical operation RPC returned no record')
    }

    const mapped = mapRow(row)
    await logBusinessEvent({
      userId: tenancy.userId,
      workspaceId: tenancy.workspaceId,
      entityType: 'vertical_operation_record',
      entityId: mapped.id,
      action: 'vertical_op_recorded',
      title: `${mapped.capabilityKey}: ${mapped.referenceCode}`,
      metadata: { capabilityKey: mapped.capabilityKey, status: mapped.status },
      notify: false,
    })

    return mapped
  }

  /**
   * The record itself, scoped to the workspace.
   *
   * The caller authorizes on the capability the RECORD carries, not on the whole
   * vertical set: a clinic workspace must not adjudicate a pharmacy record just
   * because it holds one of the thirteen capabilities. A cross-tenant id resolves
   * to `null` (the route answers 404), so existence never leaks across workspaces.
   */
  async recordById(tenancy: TenancyContext, id: string): Promise<VerticalOpRecord | null> {
    const { data, error } = await supabase
      .from('vertical_operation_records')
      .select('*')
      .eq('id', id)
      .eq('workspace_id', tenancy.workspaceId)
      .is('deleted_at', null)
      .maybeSingle()

    if (error) {
      throw new DatabaseError('Failed to load vertical operation record', error)
    }
    return data ? mapRow(data as RawRow) : null
  }

  async updateStatus(
    tenancy: TenancyContext,
    id: string,
    status: VerticalOpStatus,
    notes?: string,
  ): Promise<VerticalOpRecord> {
    const { data: existing, error: readError } = await supabase
      .from('vertical_operation_records')
      .select('*')
      .eq('id', id)
      .eq('workspace_id', tenancy.workspaceId)
      .is('deleted_at', null)
      .maybeSingle()

    if (readError) {
      throw new DatabaseError('Failed to load vertical operation record', readError)
    }
    if (!existing) {
      throw new NotFoundError('Vertical operation record')
    }

    const current = existing as RawRow
    const spec = VERTICAL_CAPABILITY_SPECS[current.capability_key]
    if (!spec.allowedStatuses.includes(status)) {
      throw new ValidationError(
        `Status "${status}" is not valid for capability "${current.capability_key}"`,
      )
    }

    const nextMeta =
      notes !== undefined && notes.trim().length > 0
        ? { ...(current.metadata ?? {}), notes: notes.trim() }
        : (current.metadata ?? {})

    const { data: updated, error: updateError } = await supabase
      .from('vertical_operation_records')
      .update({
        status,
        metadata: nextMeta,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('workspace_id', tenancy.workspaceId)
      .select('*')
      .single()

    if (updateError || !updated) {
      throw new DatabaseError('Failed to update vertical operation record', updateError)
    }

    return mapRow(updated as RawRow)
  }
}

export const verticalOpsService = new VerticalOpsService()
