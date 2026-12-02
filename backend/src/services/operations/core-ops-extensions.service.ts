// ============================================
// backend/src/services/operations/core-ops-extensions.service.ts
//
// Service layer for the 5 operational core extensions:
//   1. Cross-selling market basket analysis (from real invoice_items)
//   2. Joint cost allocation (butcher carcass / by-products)
//   3. Cold storage temperature & hygiene logs
//   4. Operational opening/closing/hygiene/safety checklists
//   5. Shelf / barcode / weight-price label batch generation
// ============================================

import {
  allocateJointCost,
  buildShelfBarcodeLabels,
  computeMarketBasketCrossSell,
  evaluateColdStorageStatus,
  summarizeOperationalChecklist,
  type ColdStorageLogCreateInput,
  type CrossSellPair,
  type JointCostAllocationInput,
  type JointCostAllocationResult,
  type OperationalChecklistCreateInput,
  type ShelfLabelBatchInput,
  type ShelfLabelPayload,
} from '@hisabche/validation'
import { supabase } from '../../db'
import type { TenancyContext } from '../tenancy.service'

export class CoreOpsExtensionsService {
  async getCrossSellPairs(
    tenancy: TenancyContext,
    options?: {
      readonly days?: number | undefined
      readonly minSupport?: number | undefined
      readonly limit?: number | undefined
    },
  ): Promise<readonly CrossSellPair[]> {
    const days = options?.days ?? 90
    const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString()

    const { data: invoices, error: invError } = await supabase
      .from('invoices')
      .select('id')
      .eq('workspace_id', tenancy.workspaceId)
      .gte('created_at', sinceIso)

    if (invError) throw new Error(`Failed to read invoices for cross-sell: ${invError.message}`)
    const invoiceIds = (invoices ?? []).map((r) => String((r as { id: string }).id))
    if (invoiceIds.length === 0) return []

    const { data: items, error: itemError } = await supabase
      .from('invoice_items')
      .select('invoice_id, product_id')
      .in('invoice_id', invoiceIds)
      .not('product_id', 'is', null)

    if (itemError)
      throw new Error(`Failed to read invoice items for cross-sell: ${itemError.message}`)

    const grouped = new Map<string, string[]>()
    for (const row of items ?? []) {
      const r = row as { invoice_id: string; product_id: string | null }
      if (!r.product_id) continue
      const list = grouped.get(r.invoice_id) ?? []
      list.push(r.product_id)
      grouped.set(r.invoice_id, list)
    }

    const baskets = Array.from(grouped.entries()).map(([invoiceId, productIds]) => ({
      invoiceId,
      productIds,
    }))

    return computeMarketBasketCrossSell(baskets, {
      minSupport: options?.minSupport,
      limit: options?.limit,
    })
  }

  async allocateAndRecordJointCost(
    tenancy: TenancyContext,
    input: JointCostAllocationInput,
  ): Promise<JointCostAllocationResult & { readonly id: string }> {
    const computed = allocateJointCost(input)

    const { data, error } = await supabase
      .from('joint_cost_allocations')
      .insert({
        workspace_id: tenancy.workspaceId,
        source_label: computed.sourceLabel,
        method: computed.method,
        total_input_weight_grams: input.totalInputWeightGrams,
        total_cost_minor: computed.totalCostMinor,
        usable_output_weight_grams: computed.usableOutputWeightGrams,
        waste_weight_grams: computed.wasteWeightGrams,
        outputs: computed.outputs,
        created_by: tenancy.userId,
      })
      .select('id')
      .single()

    if (error || !data) {
      throw new Error(`Failed to persist joint cost allocation: ${error?.message ?? 'missing row'}`)
    }

    return {
      id: String((data as { id: string }).id),
      ...computed,
    }
  }

  async listColdStorageLogs(
    tenancy: TenancyContext,
    limit = 50,
  ): Promise<readonly Record<string, unknown>[]> {
    const { data, error } = await supabase
      .from('cold_storage_logs')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('recorded_at', { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 200))

    if (error) throw new Error(`Failed to list cold storage logs: ${error.message}`)
    return (data ?? []) as Record<string, unknown>[]
  }

  async createColdStorageLog(
    tenancy: TenancyContext,
    input: ColdStorageLogCreateInput,
  ): Promise<Record<string, unknown>> {
    const status = evaluateColdStorageStatus({
      temperatureCelsius: input.temperatureCelsius,
      minTempCelsius: input.minTempCelsius,
      maxTempCelsius: input.maxTempCelsius,
      hygienePassed: input.hygienePassed,
    })

    const { data, error } = await supabase
      .from('cold_storage_logs')
      .insert({
        workspace_id: tenancy.workspaceId,
        warehouse_id: input.warehouseId ?? null,
        zone_name: input.zoneName,
        temperature_celsius: input.temperatureCelsius,
        min_temp_celsius: input.minTempCelsius,
        max_temp_celsius: input.maxTempCelsius,
        humidity_percent: input.humidityPercent ?? null,
        hygiene_passed: input.hygienePassed,
        status,
        notes: input.notes ?? null,
        recorded_by: tenancy.userId,
      })
      .select('*')
      .single()

    if (error || !data) {
      throw new Error(`Failed to create cold storage log: ${error?.message ?? 'missing row'}`)
    }
    return data as Record<string, unknown>
  }

  async listOperationalChecklists(
    tenancy: TenancyContext,
    checklistDate?: string | undefined,
  ): Promise<readonly Record<string, unknown>[]> {
    let query = supabase
      .from('operational_checklists')
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('checklist_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100)

    if (checklistDate) {
      query = query.eq('checklist_date', checklistDate)
    }

    const { data, error } = await query
    if (error) throw new Error(`Failed to list operational checklists: ${error.message}`)
    return (data ?? []) as Record<string, unknown>[]
  }

  async createOperationalChecklist(
    tenancy: TenancyContext,
    input: OperationalChecklistCreateInput,
  ): Promise<Record<string, unknown>> {
    const summary = summarizeOperationalChecklist(input.items)

    const { data, error } = await supabase
      .from('operational_checklists')
      .insert({
        workspace_id: tenancy.workspaceId,
        branch_id: input.branchId ?? null,
        checklist_type: input.checklistType,
        checklist_date: input.checklistDate,
        items: input.items,
        completed_count: summary.completedCount,
        total_count: summary.totalCount,
        status: summary.status,
        notes: input.notes ?? null,
        completed_by: tenancy.userId,
      })
      .select('*')
      .single()

    if (error || !data) {
      throw new Error(`Failed to create operational checklist: ${error?.message ?? 'missing row'}`)
    }
    return data as Record<string, unknown>
  }

  generateShelfLabels(input: ShelfLabelBatchInput): readonly ShelfLabelPayload[] {
    return buildShelfBarcodeLabels(input)
  }
}

export const coreOpsExtensionsService = new CoreOpsExtensionsService()
