// ============================================
// packages/validation/src/schemas/universal-core/omega-v2-core-gaps.domain.ts
//
// Pure integer-minor-unit & basis-point domain engines for OMEGA V2 gaps:
//   - Batch 1: Workflow Delay Penalty (CORE-01-005), Reverse-Charge VAT (CORE-07-003),
//              Tax Jurisdiction (CORE-07-006), Asset Revaluation & ROA (CORE-02-002/008/009/010)
//   - Batch 2: Project PoC / EVM / Retainage / Inter-Project Billing (CORE-09-002/006/008/009),
//              Regional Pricing / Inter-Company Loan / Stock Rebalance (CORE-05-004/005/007),
//              Wave Picking & Cross-Docking (CORE-10-002/003)
//   - Batch 3: What-If Simulation / Workforce Demand / Balanced Scorecard (CORE-04-008/009/010),
//              ESG Scorecard (CORE-45-001..005), HSE Incident & PPE Compliance (CORE-47-001/002/005)
// ============================================

import { z } from 'zod'

// ─── Batch 1: Workflow, Tax, Fixed Assets ────────────────────────────────────

export const approvalDelayPenaltySchema = z.object({
  slaHours: z.number().nonnegative(),
  elapsedHours: z.number().nonnegative(),
  graceHours: z.number().nonnegative().default(0),
  penaltyPerHourMinor: z.number().int().nonnegative(),
  maxPenaltyMinor: z.number().int().nonnegative().optional(),
})

export function calculateApprovalDelayPenalty(input: z.infer<typeof approvalDelayPenaltySchema>) {
  const breachHours = Math.max(0, input.elapsedHours - input.slaHours - input.graceHours)
  const rawPenalty = Math.round(breachHours * input.penaltyPerHourMinor)
  const penaltyMinor =
    input.maxPenaltyMinor !== undefined ? Math.min(rawPenalty, input.maxPenaltyMinor) : rawPenalty
  return {
    breached: breachHours > 0,
    breachHours,
    penaltyMinor,
  }
}

export const reverseChargeVatSchema = z.object({
  netBaseMinor: z.number().int().nonnegative(),
  vatRateBps: z.number().int().min(0).max(10000),
  recoverableBps: z.number().int().min(0).max(10000).default(10000),
})

export function calculateReverseChargeVat(input: z.infer<typeof reverseChargeVatSchema>) {
  const outputVatMinor = Math.round((input.netBaseMinor * input.vatRateBps) / 10000)
  const recoverableInputVatMinor = Math.round((outputVatMinor * input.recoverableBps) / 10000)
  const netVatPayableMinor = outputVatMinor - recoverableInputVatMinor
  return {
    netBaseMinor: input.netBaseMinor,
    outputVatMinor,
    recoverableInputVatMinor,
    netVatPayableMinor,
    cashPaidToSupplierMinor: input.netBaseMinor,
  }
}

export const taxJurisdictionInputSchema = z.object({
  sellerCountry: z.string().min(2).max(4),
  buyerCountry: z.string().min(2).max(4),
  buyerProvince: z.string().max(40).optional(),
  supplyType: z.enum(['goods', 'services', 'digital']),
  buyerVatRegistered: z.boolean().default(false),
})

export function determineTaxJurisdiction(input: z.infer<typeof taxJurisdictionInputSchema>) {
  const seller = input.sellerCountry.trim().toUpperCase()
  const buyer = input.buyerCountry.trim().toUpperCase()
  const isExport = seller !== buyer
  if (!isExport) {
    return {
      jurisdictionCode: input.buyerProvince
        ? `${buyer}-${input.buyerProvince.toUpperCase()}`
        : buyer,
      regime: 'DOMESTIC' as const,
      reverseChargeApplies: false,
      zeroRatedExport: false,
    }
  }
  if (input.supplyType !== 'goods' && input.buyerVatRegistered) {
    return {
      jurisdictionCode: buyer,
      regime: 'CROSS_BORDER_REVERSE_CHARGE' as const,
      reverseChargeApplies: true,
      zeroRatedExport: false,
    }
  }
  return {
    jurisdictionCode: buyer,
    regime:
      input.supplyType === 'goods' ? ('EXPORT_ZERO_RATED' as const) : ('DESTINATION_TAX' as const),
    reverseChargeApplies: false,
    zeroRatedExport: input.supplyType === 'goods',
  }
}

export const assetRevaluationInputSchema = z.object({
  carryingAmountMinor: z.number().int().nonnegative(),
  fairValueMinor: z.number().int().nonnegative(),
  previousRevaluationSurplusMinor: z.number().int().nonnegative().default(0),
})

export function computeAssetRevaluation(input: z.infer<typeof assetRevaluationInputSchema>) {
  const delta = input.fairValueMinor - input.carryingAmountMinor
  if (delta >= 0) {
    return {
      direction: 'UPWARD' as const,
      deltaMinor: delta,
      ociSurplusCreditMinor: delta,
      pnlImpairmentDebitMinor: 0,
      newCarryingAmountMinor: input.fairValueMinor,
    }
  }
  const loss = Math.abs(delta)
  const ociOffset = Math.min(loss, input.previousRevaluationSurplusMinor)
  const pnlImpairment = loss - ociOffset
  return {
    direction: 'DOWNWARD' as const,
    deltaMinor: delta,
    ociSurplusCreditMinor: -ociOffset,
    pnlImpairmentDebitMinor: pnlImpairment,
    newCarryingAmountMinor: input.fairValueMinor,
  }
}

export const assetMaintenanceRoaSchema = z.object({
  netIncomeFromAssetMinor: z.number().int(),
  averageAssetValueMinor: z.number().int().positive(),
  scheduledOperatingHours: z.number().nonnegative(),
  downtimeHours: z.number().nonnegative(),
  lastServiceHours: z.number().nonnegative(),
  serviceIntervalHours: z.number().positive(),
  currentHours: z.number().nonnegative(),
})

export function computeAssetMaintenanceAndRoa(input: z.infer<typeof assetMaintenanceRoaSchema>) {
  const roaBps =
    input.averageAssetValueMinor > 0
      ? Math.round((input.netIncomeFromAssetMinor * 10000) / input.averageAssetValueMinor)
      : null
  const downtimeBps =
    input.scheduledOperatingHours > 0
      ? Math.round((input.downtimeHours * 10000) / input.scheduledOperatingHours)
      : 0
  const nextServiceAtHours = input.lastServiceHours + input.serviceIntervalHours
  const hoursUntilService = nextServiceAtHours - input.currentHours
  return {
    roaBps,
    downtimeBps,
    nextServiceAtHours,
    hoursUntilService,
    maintenanceDue: hoursUntilService <= 0,
  }
}

// ─── Batch 2: Projects, Multi-Branch, WMS ────────────────────────────────────

export const projectPocInputSchema = z.object({
  contractValueMinor: z.number().int().nonnegative(),
  costsIncurredToDateMinor: z.number().int().nonnegative(),
  estimatedTotalCostMinor: z.number().int().positive(),
  previouslyRecognizedRevenueMinor: z.number().int().nonnegative().default(0),
})

export function calculateProjectPocRevenue(input: z.infer<typeof projectPocInputSchema>) {
  const rawCompletionBps =
    input.estimatedTotalCostMinor > 0
      ? Math.round((input.costsIncurredToDateMinor * 10000) / input.estimatedTotalCostMinor)
      : 0
  const completionBps = Math.max(0, Math.min(10000, rawCompletionBps))
  const cumulativeRevenueMinor = Math.round((input.contractValueMinor * completionBps) / 10000)
  const currentPeriodRevenueMinor = cumulativeRevenueMinor - input.previouslyRecognizedRevenueMinor
  return {
    completionBps,
    cumulativeRevenueMinor,
    currentPeriodRevenueMinor,
  }
}

export const projectEvmInputSchema = z.object({
  budgetAtCompletionMinor: z.number().int().positive(),
  plannedValueMinor: z.number().int().nonnegative(),
  earnedValueMinor: z.number().int().nonnegative(),
  actualCostMinor: z.number().int().nonnegative(),
})

export function calculateProjectEvm(input: z.infer<typeof projectEvmInputSchema>) {
  const costVarianceMinor = input.earnedValueMinor - input.actualCostMinor
  const scheduleVarianceMinor = input.earnedValueMinor - input.plannedValueMinor
  const cpiBps =
    input.actualCostMinor > 0
      ? Math.round((input.earnedValueMinor * 10000) / input.actualCostMinor)
      : null
  const spiBps =
    input.plannedValueMinor > 0
      ? Math.round((input.earnedValueMinor * 10000) / input.plannedValueMinor)
      : null
  const estimateAtCompletionMinor =
    cpiBps !== null && cpiBps > 0
      ? Math.round((input.budgetAtCompletionMinor * 10000) / cpiBps)
      : null
  return {
    costVarianceMinor,
    scheduleVarianceMinor,
    cpiBps,
    spiBps,
    estimateAtCompletionMinor,
  }
}

export const projectRetainageInputSchema = z.object({
  grossBillingMinor: z.number().int().nonnegative(),
  retainageBps: z.number().int().min(0).max(5000),
  releasedRetainageMinor: z.number().int().nonnegative().default(0),
})

export function calculateProjectRetainage(input: z.infer<typeof projectRetainageInputSchema>) {
  const retainedMinor = Math.round((input.grossBillingMinor * input.retainageBps) / 10000)
  const netBillableMinor = input.grossBillingMinor - retainedMinor + input.releasedRetainageMinor
  return {
    grossBillingMinor: input.grossBillingMinor,
    retainedMinor,
    releasedRetainageMinor: input.releasedRetainageMinor,
    netBillableMinor,
  }
}

export const interProjectBillingSchema = z.object({
  sourceProjectId: z.string().min(1),
  targetProjectId: z.string().min(1),
  directCostMinor: z.number().int().nonnegative(),
  markupBps: z.number().int().min(0).max(10000).default(0),
})

export function calculateInterProjectBilling(input: z.infer<typeof interProjectBillingSchema>) {
  const markupMinor = Math.round((input.directCostMinor * input.markupBps) / 10000)
  return {
    sourceProjectId: input.sourceProjectId,
    targetProjectId: input.targetProjectId,
    directCostMinor: input.directCostMinor,
    markupMinor,
    totalChargeMinor: input.directCostMinor + markupMinor,
  }
}

export const regionalBranchPriceSchema = z.object({
  basePriceMinor: z.number().int().nonnegative(),
  regionalAdjustmentBps: z.number().int().min(-9000).max(50000).default(0),
  overridePriceMinor: z.number().int().nonnegative().optional(),
})

export function computeRegionalBranchPrice(input: z.infer<typeof regionalBranchPriceSchema>) {
  if (input.overridePriceMinor !== undefined) {
    return { effectivePriceMinor: input.overridePriceMinor, source: 'BRANCH_OVERRIDE' as const }
  }
  const effectivePriceMinor = Math.max(
    0,
    Math.round(input.basePriceMinor * (1 + input.regionalAdjustmentBps / 10000)),
  )
  return { effectivePriceMinor, source: 'REGIONAL_FORMULA' as const }
}

export const interCompanyLoanSchema = z.object({
  principalMinor: z.number().int().positive(),
  annualRateBps: z.number().int().min(0).max(10000),
  termMonths: z.number().int().min(1).max(360),
})

export function computeInterCompanyLoan(input: z.infer<typeof interCompanyLoanSchema>) {
  const monthlyRate = input.annualRateBps / 10000 / 12
  const monthlyPaymentMinor =
    monthlyRate === 0
      ? Math.round(input.principalMinor / input.termMonths)
      : Math.round(
          (input.principalMinor * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -input.termMonths)),
        )
  let balance = input.principalMinor
  let totalInterestMinor = 0
  for (let m = 1; m <= input.termMonths; m++) {
    const interest = Math.round(balance * monthlyRate)
    const principal =
      m === input.termMonths ? balance : Math.min(balance, monthlyPaymentMinor - interest)
    totalInterestMinor += interest
    balance = Math.max(0, balance - principal)
  }
  return {
    monthlyPaymentMinor,
    totalInterestMinor,
    totalRepaymentMinor: input.principalMinor + totalInterestMinor,
  }
}

export const branchStockBalanceSchema = z.object({
  branches: z.array(
    z.object({
      branchId: z.string().min(1),
      onHandQty: z.number().int().nonnegative(),
      targetQty: z.number().int().nonnegative(),
    }),
  ),
})

export function computeBranchStockRebalance(input: z.infer<typeof branchStockBalanceSchema>) {
  const surpluses = input.branches
    .map((b) => ({ branchId: b.branchId, qty: b.onHandQty - b.targetQty }))
    .filter((b) => b.qty > 0)
    .sort((a, b) => b.qty - a.qty)
  const deficits = input.branches
    .map((b) => ({ branchId: b.branchId, qty: b.targetQty - b.onHandQty }))
    .filter((b) => b.qty > 0)
    .sort((a, b) => b.qty - a.qty)

  const transfers: Array<{ fromBranchId: string; toBranchId: string; quantity: number }> = []
  let i = 0
  let j = 0
  while (i < surpluses.length && j < deficits.length) {
    const s = surpluses[i]!
    const d = deficits[j]!
    const move = Math.min(s.qty, d.qty)
    if (move > 0) {
      transfers.push({ fromBranchId: s.branchId, toBranchId: d.branchId, quantity: move })
      s.qty -= move
      d.qty -= move
    }
    if (s.qty === 0) i++
    if (d.qty === 0) j++
  }
  return { transfers }
}

export const wavePickingInputSchema = z.object({
  maxOrdersPerWave: z.number().int().min(1).max(200).default(10),
  lines: z.array(
    z.object({
      orderId: z.string().min(1),
      sku: z.string().min(1),
      zone: z.string().min(1),
      binCode: z.string().min(1),
      quantity: z.number().int().positive(),
    }),
  ),
})

export function planWavePicking(input: z.infer<typeof wavePickingInputSchema>) {
  const sorted = [...input.lines].sort(
    (a, b) => a.zone.localeCompare(b.zone) || a.binCode.localeCompare(b.binCode),
  )
  const waves: Array<{ waveNumber: number; orderIds: string[]; lines: typeof sorted }> = []
  let currentOrderSet = new Set<string>()
  let currentLines: typeof sorted = []

  for (const line of sorted) {
    if (!currentOrderSet.has(line.orderId) && currentOrderSet.size >= input.maxOrdersPerWave) {
      waves.push({
        waveNumber: waves.length + 1,
        orderIds: [...currentOrderSet],
        lines: currentLines,
      })
      currentOrderSet = new Set<string>()
      currentLines = []
    }
    currentOrderSet.add(line.orderId)
    currentLines.push(line)
  }
  if (currentLines.length > 0) {
    waves.push({
      waveNumber: waves.length + 1,
      orderIds: [...currentOrderSet],
      lines: currentLines,
    })
  }
  return { waveCount: waves.length, waves }
}

export const crossDockInputSchema = z.object({
  inboundSku: z.string().min(1),
  inboundQuantity: z.number().int().nonnegative(),
  urgentDemandOrders: z.array(
    z.object({
      orderId: z.string().min(1),
      requestedQty: z.number().int().positive(),
      priority: z.number().int().default(1),
    }),
  ),
})

export function allocateCrossDocking(input: z.infer<typeof crossDockInputSchema>) {
  let remaining = input.inboundQuantity
  const ordered = [...input.urgentDemandOrders].sort((a, b) => a.priority - b.priority)
  const allocations: Array<{ orderId: string; allocatedQty: number }> = []
  for (const demand of ordered) {
    if (remaining <= 0) break
    const qty = Math.min(remaining, demand.requestedQty)
    if (qty > 0) {
      allocations.push({ orderId: demand.orderId, allocatedQty: qty })
      remaining -= qty
    }
  }
  return {
    inboundSku: input.inboundSku,
    crossDockedQty: input.inboundQuantity - remaining,
    putawayRemainderQty: remaining,
    allocations,
  }
}

// ─── Batch 3: Analytics, ESG, HSE ────────────────────────────────────────────

export const whatIfSimulationSchema = z.object({
  baselineRevenueMinor: z.number().int().nonnegative(),
  baselineCogsMinor: z.number().int().nonnegative(),
  baselineOpexMinor: z.number().int().nonnegative(),
  revenueDeltaBps: z.number().int().min(-10000).max(50000).default(0),
  cogsDeltaBps: z.number().int().min(-10000).max(50000).default(0),
  opexDeltaBps: z.number().int().min(-10000).max(50000).default(0),
})

export function runWhatIfFinancialSimulation(input: z.infer<typeof whatIfSimulationSchema>) {
  const projectedRevenueMinor = Math.max(
    0,
    Math.round(input.baselineRevenueMinor * (1 + input.revenueDeltaBps / 10000)),
  )
  const projectedCogsMinor = Math.max(
    0,
    Math.round(input.baselineCogsMinor * (1 + input.cogsDeltaBps / 10000)),
  )
  const projectedOpexMinor = Math.max(
    0,
    Math.round(input.baselineOpexMinor * (1 + input.opexDeltaBps / 10000)),
  )
  const baselineNetMinor =
    input.baselineRevenueMinor - input.baselineCogsMinor - input.baselineOpexMinor
  const projectedNetMinor = projectedRevenueMinor - projectedCogsMinor - projectedOpexMinor
  return {
    baselineNetMinor,
    projectedRevenueMinor,
    projectedCogsMinor,
    projectedOpexMinor,
    projectedNetMinor,
    netImpactMinor: projectedNetMinor - baselineNetMinor,
  }
}

export const workforceDemandInputSchema = z.object({
  projectedUnits: z.number().nonnegative(),
  unitsPerWorkerShift: z.number().positive(),
  currentScheduledWorkers: z.number().int().nonnegative(),
})

export function forecastWorkforceDemand(input: z.infer<typeof workforceDemandInputSchema>) {
  const requiredWorkers = Math.ceil(input.projectedUnits / input.unitsPerWorkerShift)
  return {
    requiredWorkers,
    currentScheduledWorkers: input.currentScheduledWorkers,
    gapWorkers: requiredWorkers - input.currentScheduledWorkers,
  }
}

export const balancedScorecardInputSchema = z.object({
  financialScoreBps: z.number().int().min(0).max(10000),
  customerScoreBps: z.number().int().min(0).max(10000),
  processScoreBps: z.number().int().min(0).max(10000),
  learningScoreBps: z.number().int().min(0).max(10000),
})

export function computeBalancedScorecard(input: z.infer<typeof balancedScorecardInputSchema>) {
  const compositeScoreBps = Math.round(
    (input.financialScoreBps +
      input.customerScoreBps +
      input.processScoreBps +
      input.learningScoreBps) /
      4,
  )
  return { compositeScoreBps }
}

export const esgScorecardInputSchema = z.object({
  environmentalScoreBps: z.number().int().min(0).max(10000),
  socialScoreBps: z.number().int().min(0).max(10000),
  governanceScoreBps: z.number().int().min(0).max(10000),
})

export function computeEsgScorecard(input: z.infer<typeof esgScorecardInputSchema>) {
  const overallEsgBps = Math.round(
    input.environmentalScoreBps * 0.4 + input.socialScoreBps * 0.3 + input.governanceScoreBps * 0.3,
  )
  return { overallEsgBps }
}

export const hseComplianceInputSchema = z.object({
  recordableIncidents: z.number().int().nonnegative(),
  lostTimeIncidents: z.number().int().nonnegative(),
  totalHoursWorked: z.number().positive(),
  workersTotal: z.number().int().positive(),
  workersWithValidPpe: z.number().int().nonnegative(),
})

export function evaluateHseCompliance(input: z.infer<typeof hseComplianceInputSchema>) {
  const trir = Number(((input.recordableIncidents * 200_000) / input.totalHoursWorked).toFixed(2))
  const ltifr = Number(((input.lostTimeIncidents * 1_000_000) / input.totalHoursWorked).toFixed(2))
  const ppeComplianceBps = Math.min(
    10000,
    Math.round((input.workersWithValidPpe * 10000) / input.workersTotal),
  )
  return { trir, ltifr, ppeComplianceBps }
}
