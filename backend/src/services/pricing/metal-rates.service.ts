// ============================================
// backend/src/services/pricing/metal-rates.service.ts
//
// Metal Rates & Gold Operations Service (Gold & Jewellery)
// Enforces workspace_id tenancy boundary on every query and delegates
// domain math + validation to @hisabche/validation gold-jewellery.domain.
// ============================================

import type { SupabaseClient } from '@supabase/supabase-js'
import {
  planSecondHandGoldPurchase,
  reconcileGoldLocationWeights,
  recordGoldMeltScrapMovement,
  summarizeGoldReportByKarat,
  type GoldMeltScrapRequest,
  type GoldReconcileLocationRequest,
  type GoldReportRowInput,
  type Karat,
  type SecondHandGoldPurchaseRequest,
} from '@hisabche/validation'
import { supabase } from '../../db'
import { DatabaseError } from '../../errors/database.error'
import { ValidationError } from '../../errors/validation.error'
import { selectAllPages } from '../../utils/fetch-all-pages'
import { majorToMinor } from '../../utils/money-units'
import { baseCurrencyOf } from '../base-currency'
import type { TenancyContext } from '../tenancy.service'

const isNotReady = (error: { code?: string } | null) =>
  error?.code === '42P01' ||
  error?.code === 'PGRST205' ||
  error?.code === 'PGRST202' ||
  error?.code === '42883'

/** A karat the domain knows; anything else cannot be grouped into the report. */
const asKarat = (value: unknown): Karat | null => {
  const karat = Number(value)
  return karat === 9 || karat === 14 || karat === 18 || karat === 21 || karat === 22 || karat === 24
    ? karat
    : null
}

type SupabaseError = { message: string; code?: string }

export interface GoldReportInvoiceMeta {
  type: string
  currency: string
  status: string
}

/**
 * The pure half of `getGoldReport`: turn the rows the two sources return into
 * per-currency, per-karat aggregates. Kept separate so a real-Postgres test can
 * feed it the exact shapes Postgres returns (bigint and numeric arrive as
 * strings) without standing up a Supabase client.
 */
export function buildGoldReportGroups(input: {
  baseCurrency: string
  operations: readonly Record<string, unknown>[]
  lines: readonly Record<string, unknown>[]
  invoices: ReadonlyMap<string, GoldReportInvoiceMeta>
}) {
  const { baseCurrency, operations, lines, invoices } = input
  const rowsByCurrency = new Map<string, GoldReportRowInput[]>()
  const add = (currency: string, row: GoldReportRowInput) => {
    const bucket = rowsByCurrency.get(currency) ?? []
    bucket.push(row)
    rowsByCurrency.set(currency, bucket)
  }

  for (const op of operations) {
    const karat = asKarat(op.karat)
    if (karat === null) continue
    const inputWeight = Number(op.input_weight_mg)
    if (!Number.isFinite(inputWeight) || inputWeight <= 0) continue
    const recovered = op.recovered_pure_mg == null ? inputWeight : Number(op.recovered_pure_mg)
    const secondHand = String(op.operation_type) === 'second_hand_purchase'
    add(baseCurrency, {
      karat,
      grossWeightMg: inputWeight,
      netWeightMg: Number.isFinite(recovered) ? recovered : inputWeight,
      operationType: secondHand ? 'second_hand_purchase' : 'melt',
      // Buying scrap earns no sale revenue: zero, not «unknown».
      revenueMinor: 0,
      // The money the shop paid for scrap is a real cost; a melt's waste is a
      // loss, not a cost of goods, so it stays out of the cost column.
      costMinor: secondHand && op.net_credit_minor != null ? Number(op.net_credit_minor) : null,
      makingChargeMinor: 0,
    })
  }

  for (const line of lines) {
    const invoice = invoices.get(String(line.invoice_id ?? ''))
    if (!invoice || invoice.status === 'cancelled') continue
    const karat = asKarat(line.metal_purity_karat)
    if (karat === null) continue
    const netWeight = Number(line.metal_net_weight_mg)
    if (!Number.isFinite(netWeight) || netWeight <= 0) continue
    const isSale = invoice.type === 'sale'
    const totalMinor =
      line.total_price == null
        ? null
        : majorToMinor(line.total_price as number | string, invoice.currency)
    add(invoice.currency, {
      karat,
      // The line stores the net metal weight only — a gross column would be
      // an invented number.
      grossWeightMg: null,
      netWeightMg: netWeight,
      operationType: isSale ? 'sale' : 'supplier_purchase',
      // A supplier purchase earns no sale revenue: zero, not «unknown».
      revenueMinor: isSale ? totalMinor : 0,
      // A sale's cost comes from the costing engine, not from this row.
      costMinor: isSale ? null : totalMinor,
      makingChargeMinor:
        isSale && line.making_charge_minor != null ? Number(line.making_charge_minor) : 0,
    })
  }

  return [...rowsByCurrency.entries()]
    .map(([currency, rows]) => ({ currency, rows: summarizeGoldReportByKarat(rows) }))
    .sort((a, b) => a.currency.localeCompare(b.currency))
}

export class MetalRatesService {
  constructor(private readonly db: SupabaseClient = supabase) {}

  async getLatestMetalRate(workspaceId: string) {
    const { data, error } = await this.db
      .from('metal_rates')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('rate_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) throw error
    return data
  }

  async listMetalRates(workspaceId: string) {
    const { data, error } = await this.db
      .from('metal_rates')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('rate_date', { ascending: false })
      .limit(90)

    if (error) throw error
    return data ?? []
  }

  async recordMetalRate(
    workspaceId: string,
    input: {
      rateDate: string
      rate24kMinorPerGram: number
      setBy?: string | undefined
    },
  ) {
    const payload: Record<string, unknown> = {
      workspace_id: workspaceId,
      rate_date: input.rateDate,
      rate_24k_minor_per_gram: input.rate24kMinorPerGram,
    }
    if (input.setBy) payload.set_by = input.setBy

    const { data, error } = await this.db.from('metal_rates').insert(payload).select().single()

    if (error) throw error
    return data
  }

  private async requireLatestRateSnapshot(ctx: TenancyContext) {
    const latest = (await this.getLatestMetalRate(ctx.workspaceId)) as {
      rate_24k_minor_per_gram?: number | string
      rate_date?: string
      created_at?: string
      set_by?: string | null
    } | null
    if (!latest || !latest.rate_24k_minor_per_gram) {
      throw new ValidationError('GOLD_RATE_REQUIRED')
    }
    return {
      rate24kMinorPerGram: Number(latest.rate_24k_minor_per_gram),
      capturedAt: latest.created_at ?? latest.rate_date ?? new Date().toISOString(),
      capturedBy: latest.set_by ?? ctx.userId,
    }
  }

  async listGoldOperations(ctx: TenancyContext) {
    const { data, error } = await this.db
      .from('gold_operations')
      .select('*')
      .eq('workspace_id', ctx.workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (isNotReady(error)) return { ready: false, operations: [] }
    if (error) throw new DatabaseError('Failed to list gold operations', error)
    return { ready: true, operations: data ?? [] }
  }

  /**
   * The weight/value report by karat: what moved through the desk, in grams and
   * in money. Purchases and melt/scrap come from `gold_operations`; sales and
   * supplier purchases from the locked snapshot on `invoice_items`.
   *
   * Money is grouped by currency and never summed across two. A line whose cost
   * the costing engine has not priced keeps `costMinor: null`, so the karat's
   * profit is `null` — not a smaller profit.
   */
  async getGoldReport(ctx: TenancyContext) {
    const baseCurrency = await baseCurrencyOf(ctx.workspaceId)
    // A database that has not run docs/gold-01-migration.sql has neither the
    // table nor the invoice columns. That is «not ready», not «no operations».
    const notReady = (error: { code?: string } | null) =>
      isNotReady(error) || error?.code === '42703'

    const operations = await selectAllPages<Record<string, unknown>, SupabaseError>((from, to) =>
      this.db
        .from('gold_operations')
        .select('operation_type, karat, input_weight_mg, recovered_pure_mg, net_credit_minor')
        .eq('workspace_id', ctx.workspaceId)
        .order('created_at', { ascending: true })
        .range(from, to),
    )
    if (operations.error) {
      if (notReady(operations.error)) return { ready: false, baseCurrency, groups: [] }
      throw new DatabaseError('Failed to read gold operations', operations.error)
    }

    const lines = await selectAllPages<Record<string, unknown>, SupabaseError>((from, to) =>
      this.db
        .from('invoice_items')
        .select(
          'invoice_id, total_price, metal_purity_karat, metal_net_weight_mg, making_charge_minor',
        )
        .eq('workspace_id', ctx.workspaceId)
        .not('metal_purity_karat', 'is', null)
        .order('id', { ascending: true })
        .range(from, to),
    )
    if (lines.error) {
      if (notReady(lines.error)) return { ready: false, baseCurrency, groups: [] }
      throw new DatabaseError('Failed to read gold invoice lines', lines.error)
    }

    const invoiceIds = [
      ...new Set(
        (lines.data ?? [])
          .map((line) => String(line.invoice_id ?? ''))
          .filter((id) => id.length > 0),
      ),
    ]
    const invoices = new Map<string, { type: string; currency: string; status: string }>()
    for (let i = 0; i < invoiceIds.length; i += 200) {
      const { data, error } = await this.db
        .from('invoices')
        .select('id, type, currency, status')
        .eq('workspace_id', ctx.workspaceId)
        .in('id', invoiceIds.slice(i, i + 200))
      if (error) throw new DatabaseError('Failed to read gold invoices', error)
      for (const row of (data ?? []) as Record<string, unknown>[]) {
        invoices.set(String(row.id), {
          type: String(row.type ?? ''),
          currency: row.currency == null ? baseCurrency : String(row.currency),
          status: String(row.status ?? ''),
        })
      }
    }

    const groups = buildGoldReportGroups({
      baseCurrency,
      operations: operations.data ?? [],
      lines: lines.data ?? [],
      invoices,
    })

    return { ready: true, baseCurrency, groups }
  }

  async recordSecondHandPurchase(
    ctx: TenancyContext,
    input: SecondHandGoldPurchaseRequest,
    clientRequestId: string | null,
  ) {
    const rateSnapshot = await this.requireLatestRateSnapshot(ctx)
    let plan
    try {
      plan = planSecondHandGoldPurchase({
        scrapWeightMg: input.scrapWeightMg,
        scrapKarat: input.karat,
        rateSnapshot,
        deductionBp: input.deductionBp,
        kycThresholdMinor: input.kycThresholdMinor ?? null,
        hasIdentityCaptured: Boolean(input.identity),
      })
    } catch (err) {
      throw new ValidationError(err instanceof Error ? err.message : 'GOLD_OPERATION_INVALID')
    }

    const { data, error } = await this.db.rpc('gold_record_second_hand_purchase', {
      p_workspace_id: ctx.workspaceId,
      p_user_id: ctx.userId,
      p_op: {
        karat: input.karat,
        input_weight_mg: input.scrapWeightMg,
        recovered_pure_mg: plan.pureEquivalentMg,
        rate_24k_minor_per_gram: rateSnapshot.rate24kMinorPerGram,
        gross_credit_minor: plan.grossCreditMinor,
        deduction_bp: input.deductionBp,
        net_credit_minor: plan.netCreditMinor,
        customer_id: input.customerId ?? null,
        id_full_name: input.identity?.fullName ?? null,
        id_type: input.identity?.idType ?? null,
        id_number: input.identity?.idNumber ?? null,
        kyc_threshold_minor: input.kycThresholdMinor ?? null,
        note: input.note ?? null,
        client_request_id: clientRequestId,
      },
    })
    if (error && (error.message ?? '').includes('GOLD_KYC_REQUIRED')) {
      throw new ValidationError('GOLD_KYC_REQUIRED')
    }
    if (isNotReady(error)) throw new ValidationError('GOLD_MIGRATION_PENDING')
    if (error) throw new DatabaseError('Failed to record second-hand gold purchase', error)
    return data
  }

  async recordMeltScrap(
    ctx: TenancyContext,
    input: GoldMeltScrapRequest,
    clientRequestId: string | null,
  ) {
    const rateSnapshot = await this.requireLatestRateSnapshot(ctx)
    let melt
    try {
      melt = recordGoldMeltScrapMovement({
        inputWeightMg: input.inputWeightMg,
        recoveredPureMg: input.recoveredPureMg,
        rate24kMinorPerGram: rateSnapshot.rate24kMinorPerGram,
      })
    } catch (err) {
      throw new ValidationError(err instanceof Error ? err.message : 'GOLD_WEIGHT_INVALID')
    }

    const { data, error } = await this.db.rpc('gold_record_melt_scrap', {
      p_workspace_id: ctx.workspaceId,
      p_user_id: ctx.userId,
      p_op: {
        karat: input.karat,
        input_weight_mg: melt.inputWeightMg,
        recovered_pure_mg: melt.recoveredPureMg,
        rate_24k_minor_per_gram: rateSnapshot.rate24kMinorPerGram,
        waste_cost_minor: melt.wasteCostMinor,
        note: input.note ?? null,
        client_request_id: clientRequestId,
      },
    })
    if (error && (error.message ?? '').includes('GOLD_RECOVERED_EXCEEDS_INPUT')) {
      throw new ValidationError('GOLD_RECOVERED_EXCEEDS_INPUT')
    }
    if (isNotReady(error)) throw new ValidationError('GOLD_MIGRATION_PENDING')
    if (error) throw new DatabaseError('Failed to record gold melt/scrap movement', error)
    return data
  }

  async listGoldReconciliations(ctx: TenancyContext) {
    const { data, error } = await this.db
      .from('gold_location_reconciliations')
      .select('*')
      .eq('workspace_id', ctx.workspaceId)
      .order('reconciled_at', { ascending: false })
      .limit(200)
    if (isNotReady(error)) return { ready: false, reconciliations: [] }
    if (error) throw new DatabaseError('Failed to list gold location reconciliations', error)
    return { ready: true, reconciliations: data ?? [] }
  }

  async reconcileLocation(
    ctx: TenancyContext,
    input: GoldReconcileLocationRequest,
    clientRequestId: string | null,
  ) {
    const check = reconcileGoldLocationWeights({
      location: input.location,
      systemWeightMg: input.systemWeightMg,
      physicalCountedMg: input.physicalCountedMg,
    })

    const { data, error } = await this.db.rpc('gold_reconcile_location', {
      p_workspace_id: ctx.workspaceId,
      p_user_id: ctx.userId,
      p_rec: {
        location: check.location,
        karat: input.karat,
        system_weight_mg: check.systemWeightMg,
        physical_counted_mg: check.physicalCountedMg,
        note: input.note ?? null,
        client_request_id: clientRequestId,
      },
    })
    if (isNotReady(error)) throw new ValidationError('GOLD_MIGRATION_PENDING')
    if (error) throw new DatabaseError('Failed to record gold location reconciliation', error)
    return data
  }
}
