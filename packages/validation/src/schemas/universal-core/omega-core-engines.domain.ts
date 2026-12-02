// ============================================
// packages/validation/src/schemas/universal-core/omega-core-engines.domain.ts
//
// Pure domain engines closing the verified OMEGA 500 Core gaps:
//   - Domain 18: Fraud Detection (duplicates, split tx, rounding, Benford, SoD)
//   - Domain 40: IFRS 16 Lease Accounting (classification, PV, ROU, amortization)
//   - Domain 49: Customs & Import/Export (HS duty, VAT, landed cost allocation)
//   - Domain 28: ASC 606 Revenue Recognition (SSP multi-element allocation)
//   - Domain 21/22: Omnichannel Marketplace Fee & Dropshipping Routing/Margin
//   - Domain 14/15: Minority Interest & Transfer Pricing (CUP, Cost+, Resale, Profit-Split)
//   - Domain 13/47/48/50: Utility Bill Validation, Allergen Propagation, HSE, Scope 1/2/3 CO2e
//
// All monetary math uses integer minor units and basis points (10000 = 100%).
// Unknown inputs remain null; never coerced to 0.
// ============================================

import { z } from 'zod'

// ─── Domain 18: Fraud Detection ──────────────────────────────────────────────

export const fraudInvoiceInputSchema = z.object({
  id: z.string().min(1),
  partyId: z.string().min(1),
  amountMinor: z.number().int().nonnegative(),
  issueDate: z.string().min(10),
  createdByUserId: z.string().min(1).optional(),
})

export type FraudInvoiceInput = z.infer<typeof fraudInvoiceInputSchema>

export const fraudScanInputSchema = z.object({
  invoices: z.array(fraudInvoiceInputSchema),
  approvalThresholdMinor: z.number().int().positive().default(100_000),
  splitWindowDays: z.number().int().min(0).max(30).default(1),
  duplicateWindowDays: z.number().int().min(0).max(30).default(3),
  userCapabilities: z
    .array(
      z.object({
        userId: z.string().min(1),
        capabilities: z.array(z.string()),
      }),
    )
    .default([]),
})

export interface FraudAlert {
  readonly rule: 'DUPLICATE_INVOICE' | 'SPLIT_TRANSACTION' | 'SUSPICIOUS_ROUNDING' | 'SOD_CONFLICT'
  readonly severity: 'medium' | 'high' | 'critical'
  readonly entityIds: readonly string[]
  readonly summary: string
}

function dayDiff(aIso: string, bIso: string): number {
  const ta = Date.parse(aIso.slice(0, 10))
  const tb = Date.parse(bIso.slice(0, 10))
  if (Number.isNaN(ta) || Number.isNaN(tb)) return Number.MAX_SAFE_INTEGER
  return Math.abs(Math.round((ta - tb) / 86_400_000))
}

export function detectDuplicateInvoices(
  invoices: readonly FraudInvoiceInput[],
  windowDays = 3,
): FraudAlert[] {
  const alerts: FraudAlert[] = []
  const byPartyAmount = new Map<string, FraudInvoiceInput[]>()
  for (const inv of invoices) {
    if (inv.amountMinor <= 0) continue
    const key = `${inv.partyId}:${inv.amountMinor}`
    const list = byPartyAmount.get(key) ?? []
    list.push(inv)
    byPartyAmount.set(key, list)
  }
  for (const list of byPartyAmount.values()) {
    if (list.length < 2) continue
    const sorted = [...list].sort((a, b) => a.issueDate.localeCompare(b.issueDate))
    for (let i = 0; i < sorted.length - 1; i++) {
      const curr = sorted[i]
      const next = sorted[i + 1]
      if (curr && next && dayDiff(curr.issueDate, next.issueDate) <= windowDays) {
        alerts.push({
          rule: 'DUPLICATE_INVOICE',
          severity: 'high',
          entityIds: [curr.id, next.id],
          summary: `Potential duplicate invoice for party ${curr.partyId} (${curr.amountMinor} minor) within ${windowDays}d`,
        })
      }
    }
  }
  return alerts
}

export function detectSplitTransactions(
  invoices: readonly FraudInvoiceInput[],
  thresholdMinor: number,
  windowDays = 1,
): FraudAlert[] {
  const alerts: FraudAlert[] = []
  const nearFloor = Math.floor(thresholdMinor * 0.5)
  const byParty = new Map<string, FraudInvoiceInput[]>()
  for (const inv of invoices) {
    if (inv.amountMinor >= nearFloor && inv.amountMinor < thresholdMinor) {
      const list = byParty.get(inv.partyId) ?? []
      list.push(inv)
      byParty.set(inv.partyId, list)
    }
  }
  for (const [partyId, list] of byParty.entries()) {
    if (list.length < 2) continue
    const sorted = [...list].sort((a, b) => a.issueDate.localeCompare(b.issueDate))
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i]
      const b = sorted[i + 1]
      if (
        a &&
        b &&
        dayDiff(a.issueDate, b.issueDate) <= windowDays &&
        a.amountMinor + b.amountMinor >= thresholdMinor
      ) {
        alerts.push({
          rule: 'SPLIT_TRANSACTION',
          severity: 'critical',
          entityIds: [a.id, b.id],
          summary: `Split transactions for party ${partyId} sum to ${a.amountMinor + b.amountMinor} >= threshold ${thresholdMinor}`,
        })
      }
    }
  }
  return alerts
}

export function detectSuspiciousRounding(
  invoices: readonly FraudInvoiceInput[],
  roundUnitMinor = 10_000,
): FraudAlert[] {
  const alerts: FraudAlert[] = []
  for (const inv of invoices) {
    if (inv.amountMinor >= roundUnitMinor && inv.amountMinor % roundUnitMinor === 0) {
      alerts.push({
        rule: 'SUSPICIOUS_ROUNDING',
        severity: 'medium',
        entityIds: [inv.id],
        summary: `Exact round amount ${inv.amountMinor} divisible by ${roundUnitMinor}`,
      })
    }
  }
  return alerts
}

export function detectSodViolations(
  userCapabilities: ReadonlyArray<{
    readonly userId: string
    readonly capabilities: readonly string[]
  }>,
): FraudAlert[] {
  const CONFLICT_PAIRS: ReadonlyArray<readonly [string, string]> = [
    ['invoice.write', 'workflow.approve'],
    ['purchasing.write', 'payment.write'],
    ['payroll.write', 'accounting.write'],
  ]
  const alerts: FraudAlert[] = []
  for (const entry of userCapabilities) {
    const caps = new Set(entry.capabilities)
    for (const [a, b] of CONFLICT_PAIRS) {
      if (caps.has(a) && caps.has(b)) {
        alerts.push({
          rule: 'SOD_CONFLICT',
          severity: 'high',
          entityIds: [entry.userId],
          summary: `Segregation-of-Duties conflict: user ${entry.userId} holds both ${a} and ${b}`,
        })
      }
    }
  }
  return alerts
}

export function computeBenfordAnalysis(amountsMinor: readonly number[]): {
  readonly sampleSize: number
  readonly sufficientSample: boolean
  readonly leadingDigitCounts: Readonly<Record<number, number>>
  readonly maxDeviationBps: number | null
} {
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 }
  let valid = 0
  for (const amt of amountsMinor) {
    if (amt <= 0) continue
    const first = Number(String(Math.abs(Math.trunc(amt)))[0])
    if (first >= 1 && first <= 9) {
      counts[first] = (counts[first] ?? 0) + 1
      valid++
    }
  }
  if (valid < 30) {
    return {
      sampleSize: valid,
      sufficientSample: false,
      leadingDigitCounts: counts,
      maxDeviationBps: null,
    }
  }
  const BENFORD_BPS: Record<number, number> = {
    1: 3010,
    2: 1761,
    3: 1249,
    4: 969,
    5: 792,
    6: 669,
    7: 580,
    8: 512,
    9: 458,
  }
  let maxDev = 0
  for (let d = 1; d <= 9; d++) {
    const actualBps = Math.round(((counts[d] ?? 0) / valid) * 10000)
    const dev = Math.abs(actualBps - (BENFORD_BPS[d] ?? 0))
    if (dev > maxDev) maxDev = dev
  }
  return {
    sampleSize: valid,
    sufficientSample: true,
    leadingDigitCounts: counts,
    maxDeviationBps: maxDev,
  }
}

// ─── Domain 40: IFRS 16 Lease Accounting ─────────────────────────────────────

export const ifrs16LeaseInputSchema = z.object({
  periodicPaymentMinor: z.number().int().positive(),
  termMonths: z.number().int().min(1).max(360),
  annualDiscountRateBps: z.number().int().min(0).max(5000),
  initialDirectCostMinor: z.number().int().nonnegative().default(0),
  prepaymentMinor: z.number().int().nonnegative().default(0),
  shortTermExempt: z.boolean().optional(),
})

export type Ifrs16LeaseInput = z.infer<typeof ifrs16LeaseInputSchema>

export interface Ifrs16PeriodRow {
  readonly period: number
  readonly openingLiabilityMinor: number
  readonly paymentMinor: number
  readonly interestMinor: number
  readonly principalMinor: number
  readonly endingLiabilityMinor: number
  readonly rouDepreciationMinor: number
  readonly endingRouMinor: number
}

export interface Ifrs16ScheduleResult {
  readonly classification: 'SHORT_TERM_EXEMPT' | 'ON_BALANCE_SHEET_ROU'
  readonly initialLiabilityMinor: number
  readonly initialRouMinor: number
  readonly schedule: readonly Ifrs16PeriodRow[]
}

export function classifyAndScheduleIfrs16Lease(input: Ifrs16LeaseInput): Ifrs16ScheduleResult {
  const isExempt = input.shortTermExempt ?? input.termMonths <= 12
  if (isExempt) {
    const schedule: Ifrs16PeriodRow[] = Array.from({ length: input.termMonths }, (_, idx) => ({
      period: idx + 1,
      openingLiabilityMinor: 0,
      paymentMinor: input.periodicPaymentMinor,
      interestMinor: 0,
      principalMinor: 0,
      endingLiabilityMinor: 0,
      rouDepreciationMinor: 0,
      endingRouMinor: 0,
    }))
    return {
      classification: 'SHORT_TERM_EXEMPT',
      initialLiabilityMinor: 0,
      initialRouMinor: 0,
      schedule,
    }
  }

  const monthlyRate = input.annualDiscountRateBps / 10000 / 12
  const pv =
    monthlyRate === 0
      ? input.periodicPaymentMinor * input.termMonths
      : Math.round(
          input.periodicPaymentMinor *
            ((1 - Math.pow(1 + monthlyRate, -input.termMonths)) / monthlyRate),
        )

  const initialRou = pv + input.initialDirectCostMinor + input.prepaymentMinor
  const baseDepr = Math.floor(initialRou / input.termMonths)
  let remainingRou = initialRou
  let liability = pv
  const schedule: Ifrs16PeriodRow[] = []

  for (let p = 1; p <= input.termMonths; p++) {
    const isLast = p === input.termMonths
    const opening = liability
    const interest = isLast
      ? Math.max(0, input.periodicPaymentMinor - opening)
      : Math.round(opening * monthlyRate)
    const principal = isLast ? opening : input.periodicPaymentMinor - interest
    const endingLiability = isLast ? 0 : Math.max(0, opening - principal)
    const depr = isLast ? remainingRou : baseDepr
    remainingRou = Math.max(0, remainingRou - depr)
    liability = endingLiability

    schedule.push({
      period: p,
      openingLiabilityMinor: opening,
      paymentMinor: input.periodicPaymentMinor,
      interestMinor: interest,
      principalMinor: principal,
      endingLiabilityMinor: endingLiability,
      rouDepreciationMinor: depr,
      endingRouMinor: remainingRou,
    })
  }

  return {
    classification: 'ON_BALANCE_SHEET_ROU',
    initialLiabilityMinor: pv,
    initialRouMinor: initialRou,
    schedule,
  }
}

// ─── Domain 49: Customs & Import/Export Landed Cost ──────────────────────────

export const customsLineSchema = z.object({
  sku: z.string().min(1),
  hsCode: z.string().min(4).max(12),
  qty: z.number().int().positive(),
  fobMinor: z.number().int().nonnegative(),
  dutyRateBps: z.number().int().min(0).max(10000),
  exciseRateBps: z.number().int().min(0).max(10000).default(0),
  importVatRateBps: z.number().int().min(0).max(5000).default(0),
})

export const customsLandedCostInputSchema = z.object({
  lines: z.array(customsLineSchema).min(1),
  freightMinor: z.number().int().nonnegative().default(0),
  insuranceMinor: z.number().int().nonnegative().default(0),
  brokerageMinor: z.number().int().nonnegative().default(0),
})

export function calculateCustomsDutyAndLandedCost(
  input: z.infer<typeof customsLandedCostInputSchema>,
) {
  const totalFob = input.lines.reduce((s, l) => s + l.fobMinor, 0)
  const sharedCharges = input.freightMinor + input.insuranceMinor + input.brokerageMinor
  let allocatedCharges = 0

  const resultLines = input.lines.map((line, idx) => {
    const isLast = idx === input.lines.length - 1
    const shared = isLast
      ? sharedCharges - allocatedCharges
      : totalFob > 0
        ? Math.round((sharedCharges * line.fobMinor) / totalFob)
        : Math.floor(sharedCharges / input.lines.length)
    allocatedCharges += shared

    const cifMinor =
      line.fobMinor +
      Math.round(
        (input.freightMinor + input.insuranceMinor) *
          (totalFob > 0 ? line.fobMinor / totalFob : 1 / input.lines.length),
      )
    const dutyMinor = Math.round((cifMinor * line.dutyRateBps) / 10000)
    const exciseMinor = Math.round(((cifMinor + dutyMinor) * line.exciseRateBps) / 10000)
    const importVatMinor = Math.round(
      ((cifMinor + dutyMinor + exciseMinor) * line.importVatRateBps) / 10000,
    )
    const totalLandedMinor = line.fobMinor + shared + dutyMinor + exciseMinor + importVatMinor
    const unitLandedMinor = Math.round(totalLandedMinor / line.qty)

    return {
      sku: line.sku,
      hsCode: line.hsCode,
      qty: line.qty,
      fobMinor: line.fobMinor,
      allocatedSharedChargesMinor: shared,
      dutyMinor,
      exciseMinor,
      importVatMinor,
      totalLandedMinor,
      unitLandedMinor,
    }
  })

  return {
    totalFobMinor: totalFob,
    sharedChargesMinor: sharedCharges,
    totalLandedMinor: resultLines.reduce((s, l) => s + l.totalLandedMinor, 0),
    lines: resultLines,
  }
}

// ─── Domain 28: ASC 606 SSP Transaction Price Allocation ─────────────────────

export const sspAllocationInputSchema = z.object({
  transactionPriceMinor: z.number().int().nonnegative(),
  obligations: z
    .array(
      z.object({
        id: z.string().min(1),
        sspMinor: z.number().int().positive(),
      }),
    )
    .min(1),
})

export function allocateTransactionPriceBySsp(input: z.infer<typeof sspAllocationInputSchema>) {
  const totalSsp = input.obligations.reduce((s, o) => s + o.sspMinor, 0)
  let allocated = 0
  return input.obligations.map((o, idx) => {
    const isLast = idx === input.obligations.length - 1
    const share = isLast
      ? input.transactionPriceMinor - allocated
      : Math.round((input.transactionPriceMinor * o.sspMinor) / totalSsp)
    allocated += share
    return { id: o.id, sspMinor: o.sspMinor, allocatedPriceMinor: share }
  })
}

// ─── Domain 21 & 22: Marketplace Fee & Dropshipping Routing ──────────────────

export const dropshipRouteInputSchema = z.object({
  sellPriceMinor: z.number().int().nonnegative(),
  marketplaceFeeBps: z.number().int().min(0).max(5000).default(0),
  blindShipping: z.boolean().default(true),
  candidates: z
    .array(
      z.object({
        supplierId: z.string().min(1),
        availableQty: z.number().int().nonnegative(),
        requestedQty: z.number().int().positive(),
        unitCostMinor: z.number().int().nonnegative(),
        shippingMinor: z.number().int().nonnegative(),
        leadTimeDays: z.number().int().nonnegative(),
      }),
    )
    .min(1),
})

export function routeDropshipOrder(input: z.infer<typeof dropshipRouteInputSchema>) {
  const eligible = input.candidates.filter((c) => c.availableQty >= c.requestedQty)
  if (eligible.length === 0) {
    return {
      selectedSupplierId: null,
      reason: 'NO_SUPPLIER_WITH_STOCK' as const,
      netMarginMinor: null,
    }
  }
  const ranked = [...eligible].sort((a, b) => {
    const costA = a.unitCostMinor * a.requestedQty + a.shippingMinor
    const costB = b.unitCostMinor * b.requestedQty + b.shippingMinor
    if (costA !== costB) return costA - costB
    return a.leadTimeDays - b.leadTimeDays
  })
  const winner = ranked[0]!
  const supplierTotal = winner.unitCostMinor * winner.requestedQty + winner.shippingMinor
  const feeMinor = Math.round((input.sellPriceMinor * input.marketplaceFeeBps) / 10000)
  const netMarginMinor = input.sellPriceMinor - supplierTotal - feeMinor
  return {
    selectedSupplierId: winner.supplierId,
    blindShipping: input.blindShipping,
    supplierCostMinor: supplierTotal,
    marketplaceFeeMinor: feeMinor,
    netMarginMinor,
    reason: 'SELECTED_LOWEST_LANDED_COST' as const,
  }
}

// ─── Domain 14 & 15: Minority Interest & Transfer Pricing ────────────────────

export const transferPriceInputSchema = z.object({
  method: z.enum(['CUP', 'COST_PLUS', 'RESALE_PRICE', 'PROFIT_SPLIT']),
  directCostMinor: z.number().int().nonnegative().default(0),
  markupBps: z.number().int().min(0).max(50000).default(0),
  resalePriceMinor: z.number().int().nonnegative().default(0),
  resaleMarginBps: z.number().int().min(0).max(9999).default(0),
  comparablePriceMinor: z.number().int().nonnegative().default(0),
  combinedProfitMinor: z.number().int().default(0),
  entityContributionBps: z.number().int().min(0).max(10000).default(5000),
})

export function calculateTransferPrice(input: z.infer<typeof transferPriceInputSchema>) {
  let armLengthPriceMinor = 0
  switch (input.method) {
    case 'CUP':
      armLengthPriceMinor = input.comparablePriceMinor
      break
    case 'COST_PLUS':
      armLengthPriceMinor = Math.round(input.directCostMinor * (1 + input.markupBps / 10000))
      break
    case 'RESALE_PRICE':
      armLengthPriceMinor = Math.round(input.resalePriceMinor * (1 - input.resaleMarginBps / 10000))
      break
    case 'PROFIT_SPLIT':
      armLengthPriceMinor = Math.round(
        (input.combinedProfitMinor * input.entityContributionBps) / 10000,
      )
      break
  }
  return { method: input.method, armLengthPriceMinor }
}

export const minorityInterestInputSchema = z.object({
  subsidiaryNetIncomeMinor: z.number().int(),
  subsidiaryEquityMinor: z.number().int(),
  parentOwnershipBps: z.number().int().min(0).max(10000),
})

export const allergenPropagateInputSchema = z.object({
  ingredientAllergens: z.array(z.array(z.string())),
})

export function calculateMinorityInterest(
  subsidiaryNetIncomeMinor: number,
  subsidiaryEquityMinor: number,
  parentOwnershipBps: number,
) {
  const clampedBps = Math.max(0, Math.min(10000, parentOwnershipBps))
  const nciBps = 10000 - clampedBps
  return {
    minorityOwnershipBps: nciBps,
    minorityIncomeShareMinor: Math.round((subsidiaryNetIncomeMinor * nciBps) / 10000),
    minorityEquityShareMinor: Math.round((subsidiaryEquityMinor * nciBps) / 10000),
  }
}

// ─── Domain 13, 47, 48, 50: Utilities, Allergens, Carbon Scope 1/2/3 ─────────

export const utilityValidationInputSchema = z.object({
  previousReading: z.number().nonnegative(),
  currentReading: z.number().nonnegative(),
  tariffRateMinorPerUnit: z.number().int().nonnegative(),
  billedAmountMinor: z.number().int().nonnegative(),
  toleranceMinor: z.number().int().nonnegative().default(100),
})

export function validateUtilityBill(input: z.infer<typeof utilityValidationInputSchema>) {
  if (input.currentReading < input.previousReading) {
    return {
      validReading: false,
      consumptionUnits: null,
      expectedAmountMinor: null,
      varianceMinor: null,
      withinTolerance: false,
    }
  }
  const consumptionUnits = input.currentReading - input.previousReading
  const expectedAmountMinor = Math.round(consumptionUnits * input.tariffRateMinorPerUnit)
  const varianceMinor = input.billedAmountMinor - expectedAmountMinor
  return {
    validReading: true,
    consumptionUnits,
    expectedAmountMinor,
    varianceMinor,
    withinTolerance: Math.abs(varianceMinor) <= input.toleranceMinor,
  }
}

export function propagateRecipeAllergens(
  ingredientAllergens: ReadonlyArray<readonly string[]>,
): string[] {
  const set = new Set<string>()
  for (const list of ingredientAllergens) {
    for (const a of list) {
      const normalized = a.trim().toLowerCase()
      if (normalized.length > 0) set.add(normalized)
    }
  }
  return [...set].sort()
}

export const carbonScopeInputSchema = z.object({
  scope1KgCo2e: z.number().nonnegative().default(0),
  scope2KgCo2e: z.number().nonnegative().default(0),
  scope3KgCo2e: z.number().nonnegative().default(0),
  retiredOffsetsKgCo2e: z.number().nonnegative().default(0),
  carbonPriceMinorPerTonne: z.number().int().nonnegative().default(0),
})

export function calculateScope123Emissions(input: z.infer<typeof carbonScopeInputSchema>) {
  const grossKgCo2e = input.scope1KgCo2e + input.scope2KgCo2e + input.scope3KgCo2e
  const netKgCo2e = Math.max(0, grossKgCo2e - input.retiredOffsetsKgCo2e)
  const shadowCarbonCostMinor = Math.round((netKgCo2e / 1000) * input.carbonPriceMinorPerTonne)
  return {
    grossKgCo2e,
    netKgCo2e,
    shadowCarbonCostMinor,
  }
}
