// ============================================
// backend/src/services/operations/omega-core-engines.service.ts
//
// Service layer for OMEGA 500 Core Engines extensions:
//   - Fraud Scan (real workspace invoices via selectAllPages + real SoD check)
//   - IFRS 16 Lease Schedule (+ optional DB persistence)
//   - Customs Duty & Landed Cost (+ optional DB persistence)
//   - ASC 606 SSP Allocation (+ optional DB persistence)
//   - Dropshipping Routing & Net Margin (+ optional DB persistence)
//   - Transfer Pricing & Minority Interest (+ optional DB persistence)
//   - Utility Bill Validation (+ optional DB persistence)
//   - Allergen Propagation
//   - Scope 1/2/3 Carbon Emissions (+ optional DB persistence)
// ============================================

import {
  allocateCrossDocking,
  allocateTransactionPriceBySsp,
  calculateApprovalDelayPenalty,
  calculateCustomsDutyAndLandedCost,
  calculateInterProjectBilling,
  calculateMinorityInterest,
  calculateProjectEvm,
  calculateProjectPocRevenue,
  calculateProjectRetainage,
  calculateReverseChargeVat,
  calculateScope123Emissions,
  calculateTransferPrice,
  classifyAndScheduleIfrs16Lease,
  computeAssetMaintenanceAndRoa,
  computeAssetRevaluation,
  computeBalancedScorecard,
  computeBenfordAnalysis,
  computeBranchStockRebalance,
  computeEsgScorecard,
  computeInterCompanyLoan,
  computeRegionalBranchPrice,
  detectDuplicateInvoices,
  detectSodViolations,
  detectSplitTransactions,
  detectSuspiciousRounding,
  determineTaxJurisdiction,
  evaluateHseCompliance,
  forecastWorkforceDemand,
  planWavePicking,
  propagateRecipeAllergens,
  routeDropshipOrder,
  runWhatIfFinancialSimulation,
  validateUtilityBill,
  type FraudInvoiceInput,
  type Ifrs16LeaseInput,
} from '@hisabche/validation'
import { supabase } from '../../db'
import { selectAllPages } from '../../utils/fetch-all-pages'
import type { TenancyContext } from '../tenancy.service'

export interface PersistMeta {
  readonly persist?: boolean | undefined
  readonly idempotencyKey?: string | undefined
}

export type OmegaRecordKind =
  | 'fraud_scans'
  | 'ifrs16_leases'
  | 'customs_declarations'
  | 'ssp_allocations'
  | 'dropship_orders'
  | 'transfer_pricing_records'
  | 'utility_bills'
  | 'carbon_records'

const RECORD_TABLE_MAP: Record<OmegaRecordKind, string> = {
  fraud_scans: 'omega_fraud_scans',
  ifrs16_leases: 'omega_ifrs16_leases',
  customs_declarations: 'omega_customs_declarations',
  ssp_allocations: 'omega_ssp_allocations',
  dropship_orders: 'omega_dropship_orders',
  transfer_pricing_records: 'omega_transfer_pricing_records',
  utility_bills: 'omega_utility_bills',
  carbon_records: 'omega_carbon_records',
}

export class OmegaCoreEnginesService {
  async runFraudScan(
    tenancy: TenancyContext,
    options: {
      readonly approvalThresholdMinor?: number | undefined
      readonly splitWindowDays?: number | undefined
      readonly duplicateWindowDays?: number | undefined
      readonly invoices?: readonly FraudInvoiceInput[] | undefined
      readonly userCapabilities?:
        | ReadonlyArray<{
            readonly userId: string
            readonly capabilities: readonly string[]
          }>
        | undefined
      readonly persist?: boolean | undefined
      readonly idempotencyKey?: string | undefined
    },
  ) {
    let invoices: readonly FraudInvoiceInput[] = options.invoices ?? []

    if (invoices.length === 0) {
      const { data, error } = await selectAllPages<
        {
          id: string
          customer_id: string | null
          total_minor: number | null
          issue_date: string | null
          created_by: string | null
        },
        { message: string; code?: string }
      >((from, to) =>
        supabase
          .from('invoices')
          .select('id, customer_id, total_minor, issue_date, created_by')
          .eq('workspace_id', tenancy.workspaceId)
          .order('issue_date', { ascending: false })
          .range(from, to),
      )

      if (error) throw error
      invoices = (data ?? []).map((row) => ({
        id: String(row.id),
        partyId: String(row.customer_id ?? 'walk-in'),
        amountMinor: Number(row.total_minor ?? 0),
        issueDate: String(row.issue_date ?? new Date().toISOString().slice(0, 10)),
        ...(row.created_by ? { createdByUserId: String(row.created_by) } : {}),
      }))
    }

    let userCaps = options.userCapabilities ?? []
    if (userCaps.length === 0 && !options.invoices) {
      const { data: members, error: memberErr } = await supabase
        .from('workspace_members')
        .select('user_id, role')
        .eq('workspace_id', tenancy.workspaceId)

      if (memberErr) throw memberErr
      userCaps = (members ?? []).map((m) => {
        const role = String((m as { role?: string }).role ?? 'viewer')
        const impliedCaps =
          role === 'owner' || role === 'admin'
            ? ['invoice.write', 'workflow.approve', 'payment.write', 'accounting.write']
            : role === 'manager'
              ? ['invoice.write', 'workflow.approve']
              : ['invoice.read']
        return {
          userId: String((m as { user_id: string }).user_id),
          capabilities: impliedCaps,
        }
      })
    }

    const threshold = options.approvalThresholdMinor ?? 100_000
    const splitDays = options.splitWindowDays ?? 1
    const dupDays = options.duplicateWindowDays ?? 3

    const duplicates = detectDuplicateInvoices(invoices, dupDays)
    const splits = detectSplitTransactions(invoices, threshold, splitDays)
    const rounding = detectSuspiciousRounding(invoices)
    const sod = detectSodViolations(userCaps)
    const benford = computeBenfordAnalysis(invoices.map((i) => i.amountMinor))
    const alerts = [...duplicates, ...splits, ...rounding, ...sod]

    if (options.persist) {
      const { error: insertErr } = await supabase.from('omega_fraud_scans').insert({
        workspace_id: tenancy.workspaceId,
        scanned_count: invoices.length,
        alerts_count: alerts.length,
        alerts,
        benford,
        idempotency_key: options.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (insertErr) throw insertErr
    }

    return {
      scannedCount: invoices.length,
      alerts,
      benford,
    }
  }

  async scheduleIfrs16Lease(
    tenancy: TenancyContext,
    input: Ifrs16LeaseInput,
    meta?: PersistMeta & {
      readonly leaseLabel?: string | undefined
      readonly contractId?: string | undefined
    },
  ) {
    const result = classifyAndScheduleIfrs16Lease(input)
    if (meta?.persist) {
      const { error } = await supabase.from('omega_ifrs16_leases').insert({
        workspace_id: tenancy.workspaceId,
        contract_id: meta.contractId ?? null,
        lease_label: meta.leaseLabel ?? 'Lease',
        classification: result.classification,
        initial_liability_minor: result.initialLiabilityMinor,
        initial_rou_minor: result.initialRouMinor,
        term_months: input.termMonths,
        annual_discount_rate_bps: input.annualDiscountRateBps,
        schedule: result.schedule,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return result
  }

  async computeCustomsLandedCost(
    tenancy: TenancyContext,
    input: Parameters<typeof calculateCustomsDutyAndLandedCost>[0],
    meta?: PersistMeta & { readonly purchaseOrderId?: string | undefined },
  ) {
    const result = calculateCustomsDutyAndLandedCost(input)
    if (meta?.persist) {
      const totalDutyMinor = result.lines.reduce((s, l) => s + l.dutyMinor, 0)
      const totalExciseMinor = result.lines.reduce((s, l) => s + l.exciseMinor, 0)
      const totalImportVatMinor = result.lines.reduce((s, l) => s + l.importVatMinor, 0)
      const { error } = await supabase.from('omega_customs_declarations').insert({
        workspace_id: tenancy.workspaceId,
        purchase_order_id: meta.purchaseOrderId ?? null,
        total_duty_minor: totalDutyMinor,
        total_excise_minor: totalExciseMinor,
        total_import_vat_minor: totalImportVatMinor,
        grand_total_landed_minor: result.totalLandedMinor,
        lines: result.lines,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return result
  }

  async allocateSsp(
    tenancy: TenancyContext,
    input: Parameters<typeof allocateTransactionPriceBySsp>[0],
    meta?: PersistMeta & { readonly invoiceId?: string | undefined },
  ) {
    const allocations = allocateTransactionPriceBySsp(input)
    if (meta?.persist) {
      const { error } = await supabase.from('omega_ssp_allocations').insert({
        workspace_id: tenancy.workspaceId,
        invoice_id: meta.invoiceId ?? null,
        transaction_price_minor: input.transactionPriceMinor,
        allocations,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return { allocations }
  }

  async routeDropship(
    tenancy: TenancyContext,
    input: Parameters<typeof routeDropshipOrder>[0],
    meta?: PersistMeta & { readonly salesOrderId?: string | undefined },
  ) {
    const result = routeDropshipOrder(input)
    if (meta?.persist) {
      const { error } = await supabase.from('omega_dropship_orders').insert({
        workspace_id: tenancy.workspaceId,
        sales_order_id: meta.salesOrderId ?? null,
        sku: input.candidates[0]?.supplierId ?? 'dropship',
        quantity: input.candidates[0]?.requestedQty ?? 1,
        selected_supplier_id: result.selectedSupplierId,
        status: result.selectedSupplierId ? 'ROUTED' : 'UNFULFILLABLE',
        marketplace_fee_minor: result.marketplaceFeeMinor ?? 0,
        net_margin_minor: result.netMarginMinor ?? 0,
        result,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return result
  }

  async computeTransferPrice(
    tenancy: TenancyContext,
    input: Parameters<typeof calculateTransferPrice>[0],
    meta?: PersistMeta,
  ) {
    const result = calculateTransferPrice(input)
    if (meta?.persist) {
      const { error } = await supabase.from('omega_transfer_pricing_records').insert({
        workspace_id: tenancy.workspaceId,
        record_kind: 'TRANSFER_PRICE',
        method: result.method,
        payload: input,
        result,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return result
  }

  async computeMinorityInterest(
    tenancy: TenancyContext,
    input: {
      readonly subsidiaryNetIncomeMinor: number
      readonly subsidiaryEquityMinor: number
      readonly parentOwnershipBps: number
    },
    meta?: PersistMeta,
  ) {
    const result = calculateMinorityInterest(
      input.subsidiaryNetIncomeMinor,
      input.subsidiaryEquityMinor,
      input.parentOwnershipBps,
    )
    if (meta?.persist) {
      const { error } = await supabase.from('omega_transfer_pricing_records').insert({
        workspace_id: tenancy.workspaceId,
        record_kind: 'MINORITY_INTEREST',
        method: 'NCI_BPS',
        payload: input,
        result,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return result
  }

  async validateUtility(
    tenancy: TenancyContext,
    input: Parameters<typeof validateUtilityBill>[0],
    meta?: PersistMeta & { readonly meterLabel?: string | undefined },
  ) {
    const result = validateUtilityBill(input)
    if (meta?.persist) {
      const { error } = await supabase.from('omega_utility_bills').insert({
        workspace_id: tenancy.workspaceId,
        meter_label: meta.meterLabel ?? 'Primary Meter',
        valid_reading: result.validReading,
        consumption_units: result.consumptionUnits,
        expected_amount_minor: result.expectedAmountMinor,
        billed_amount_minor: input.billedAmountMinor,
        variance_minor: result.varianceMinor,
        within_tolerance: result.withinTolerance,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return result
  }

  propagateAllergens(
    _tenancy: TenancyContext,
    ingredientAllergens: ReadonlyArray<readonly string[]>,
  ) {
    return { allergens: propagateRecipeAllergens(ingredientAllergens) }
  }

  async computeCarbonScope(
    tenancy: TenancyContext,
    input: Parameters<typeof calculateScope123Emissions>[0],
    meta?: PersistMeta & { readonly periodLabel?: string | undefined },
  ) {
    const result = calculateScope123Emissions(input)
    if (meta?.persist) {
      const { error } = await supabase.from('omega_carbon_records').insert({
        workspace_id: tenancy.workspaceId,
        period_label: meta.periodLabel ?? 'Current Period',
        gross_kg_co2e: result.grossKgCo2e,
        net_kg_co2e: result.netKgCo2e,
        shadow_carbon_cost_minor: result.shadowCarbonCostMinor,
        idempotency_key: meta.idempotencyKey ?? null,
        created_by: tenancy.userId,
      })
      if (error) throw error
    }
    return result
  }

  async listPersistedRecords(tenancy: TenancyContext, kind: OmegaRecordKind, limit = 50) {
    const table = RECORD_TABLE_MAP[kind]
    const safeLimit = Math.max(1, Math.min(200, limit))
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('workspace_id', tenancy.workspaceId)
      .order('created_at', { ascending: false })
      .limit(safeLimit)

    if (error) throw error
    return data ?? []
  }

  computeApprovalDelayPenalty(
    _tenancy: TenancyContext,
    input: Parameters<typeof calculateApprovalDelayPenalty>[0],
  ) {
    return calculateApprovalDelayPenalty(input)
  }

  computeReverseChargeVat(
    _tenancy: TenancyContext,
    input: Parameters<typeof calculateReverseChargeVat>[0],
  ) {
    return calculateReverseChargeVat(input)
  }

  resolveTaxJurisdiction(
    _tenancy: TenancyContext,
    input: Parameters<typeof determineTaxJurisdiction>[0],
  ) {
    return determineTaxJurisdiction(input)
  }

  revalueAsset(_tenancy: TenancyContext, input: Parameters<typeof computeAssetRevaluation>[0]) {
    return computeAssetRevaluation(input)
  }

  evaluateAssetMaintenanceAndRoa(
    _tenancy: TenancyContext,
    input: Parameters<typeof computeAssetMaintenanceAndRoa>[0],
  ) {
    return computeAssetMaintenanceAndRoa(input)
  }

  computeProjectPoc(
    _tenancy: TenancyContext,
    input: Parameters<typeof calculateProjectPocRevenue>[0],
  ) {
    return calculateProjectPocRevenue(input)
  }

  computeProjectEvm(_tenancy: TenancyContext, input: Parameters<typeof calculateProjectEvm>[0]) {
    return calculateProjectEvm(input)
  }

  computeProjectRetainage(
    _tenancy: TenancyContext,
    input: Parameters<typeof calculateProjectRetainage>[0],
  ) {
    return calculateProjectRetainage(input)
  }

  computeInterProjectBilling(
    _tenancy: TenancyContext,
    input: Parameters<typeof calculateInterProjectBilling>[0],
  ) {
    return calculateInterProjectBilling(input)
  }

  computeRegionalPrice(
    _tenancy: TenancyContext,
    input: Parameters<typeof computeRegionalBranchPrice>[0],
  ) {
    return computeRegionalBranchPrice(input)
  }

  computeInterCompanyLoanSchedule(
    _tenancy: TenancyContext,
    input: Parameters<typeof computeInterCompanyLoan>[0],
  ) {
    return computeInterCompanyLoan(input)
  }

  rebalanceBranchStock(
    _tenancy: TenancyContext,
    input: Parameters<typeof computeBranchStockRebalance>[0],
  ) {
    return computeBranchStockRebalance(input)
  }

  buildWavePickingPlan(_tenancy: TenancyContext, input: Parameters<typeof planWavePicking>[0]) {
    return planWavePicking(input)
  }

  computeCrossDocking(_tenancy: TenancyContext, input: Parameters<typeof allocateCrossDocking>[0]) {
    return allocateCrossDocking(input)
  }

  simulateWhatIfFinancials(
    _tenancy: TenancyContext,
    input: Parameters<typeof runWhatIfFinancialSimulation>[0],
  ) {
    return runWhatIfFinancialSimulation(input)
  }

  computeWorkforceDemand(
    _tenancy: TenancyContext,
    input: Parameters<typeof forecastWorkforceDemand>[0],
  ) {
    return forecastWorkforceDemand(input)
  }

  evaluateBalancedScorecard(
    _tenancy: TenancyContext,
    input: Parameters<typeof computeBalancedScorecard>[0],
  ) {
    return computeBalancedScorecard(input)
  }

  evaluateEsgScorecard(_tenancy: TenancyContext, input: Parameters<typeof computeEsgScorecard>[0]) {
    return computeEsgScorecard(input)
  }

  evaluateHse(_tenancy: TenancyContext, input: Parameters<typeof evaluateHseCompliance>[0]) {
    return evaluateHseCompliance(input)
  }
}

export const omegaCoreEnginesService = new OmegaCoreEnginesService()
