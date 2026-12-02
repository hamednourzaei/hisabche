// ============================================
// packages/validation/src/schemas/universal-core/core-ops-extensions.domain.ts
//
// Closes the 5 operational core gaps identified in SPEC-CORE-OPS-670-IDEAS-AND-GAP-MATRIX:
//   1. Cross-Selling / Market Basket Analysis (retail, wholesale)
//   2. Joint Cost / Carcass & By-Product Allocation (butcher, dairy, nuts, manufacturing)
//   3. Cold Storage Temperature & Hygiene Logs (butcher, dairy, pharmacy, clinic, salon, flowers)
//   4. Store Opening / Closing / Safety Operational Checklists (retail, grocery, fuel, security)
//   5. Shelf / Barcode / Weight-Price Label Payloads (retail, grocery, butcher)
//
// Rules:
// - Pure functions, zero floats on money (integer minor units).
// - No hardcoded currency.
// - exactOptionalPropertyTypes compatible (`| undefined`).
// ============================================

import { z } from 'zod'

// ─── 1. Cross-Selling / Market Basket Analysis ───────────────────────────

export interface BasketInvoiceInput {
  readonly invoiceId: string
  readonly productIds: readonly string[]
}

export interface CrossSellPair {
  readonly productA: string
  readonly productB: string
  readonly coOccurrenceCount: number
  readonly supportPercent: number
  readonly confidenceAtoBPercent: number
  readonly confidenceBtoAPercent: number
}

export const crossSellQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
  minSupport: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})

export function computeMarketBasketCrossSell(
  baskets: readonly BasketInvoiceInput[],
  options?: { readonly minSupport?: number | undefined; readonly limit?: number | undefined },
): CrossSellPair[] {
  const minSupport = options?.minSupport ?? 2
  const limit = options?.limit ?? 20
  const totalBaskets = baskets.length
  if (totalBaskets === 0) return []

  const itemCounts = new Map<string, number>()
  const pairCounts = new Map<string, number>()

  for (const basket of baskets) {
    const unique = [...new Set(basket.productIds)].sort()
    for (const id of unique) {
      itemCounts.set(id, (itemCounts.get(id) ?? 0) + 1)
    }
    for (let i = 0; i < unique.length; i += 1) {
      const a = unique[i]!
      for (let j = i + 1; j < unique.length; j += 1) {
        const b = unique[j]!
        const key = `${a}::${b}`
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1)
      }
    }
  }

  const results: CrossSellPair[] = []
  for (const [key, count] of pairCounts.entries()) {
    if (count < minSupport) continue
    const [productA, productB] = key.split('::') as [string, string]
    const countA = itemCounts.get(productA) ?? 1
    const countB = itemCounts.get(productB) ?? 1
    results.push({
      productA,
      productB,
      coOccurrenceCount: count,
      supportPercent: Math.round((count * 10000) / totalBaskets) / 100,
      confidenceAtoBPercent: Math.round((count * 10000) / countA) / 100,
      confidenceBtoAPercent: Math.round((count * 10000) / countB) / 100,
    })
  }

  results.sort((x, y) => y.coOccurrenceCount - x.coOccurrenceCount)
  return results.slice(0, limit)
}

// ─── 2. Joint Cost / Carcass & By-Product Allocation ─────────────────────

export const jointCostAllocationMethodSchema = z.enum(['weight', 'sales_value'])
export type JointCostAllocationMethod = z.infer<typeof jointCostAllocationMethodSchema>

export const jointCostOutputInputSchema = z.object({
  productId: z.string().uuid().optional(),
  label: z.string().min(1).max(160),
  outputWeightGrams: z.number().int().positive(),
  unitMarketPriceMinor: z.number().int().nonnegative().optional(),
  isWaste: z.boolean().optional(),
})

export const jointCostAllocationInputSchema = z.object({
  sourceLabel: z.string().min(1).max(160),
  totalInputWeightGrams: z.number().int().positive(),
  inputCostMinor: z.number().int().nonnegative(),
  processingCostMinor: z.number().int().nonnegative().default(0),
  method: jointCostAllocationMethodSchema.default('weight'),
  outputs: z.array(jointCostOutputInputSchema).min(1).max(100),
})

export type JointCostAllocationInput = z.infer<typeof jointCostAllocationInputSchema>

export interface JointCostOutputAllocation {
  readonly productId?: string | undefined
  readonly label: string
  readonly outputWeightGrams: number
  readonly isWaste: boolean
  readonly shareBasisPoints: number
  readonly allocatedCostMinor: number
  readonly unitCostPerKgMinor: number | null
}

export interface JointCostAllocationResult {
  readonly sourceLabel: string
  readonly method: JointCostAllocationMethod
  readonly totalCostMinor: number
  readonly totalOutputWeightGrams: number
  readonly usableOutputWeightGrams: number
  readonly wasteWeightGrams: number
  readonly yieldPercent: number
  readonly outputs: readonly JointCostOutputAllocation[]
}

export function allocateJointCost(input: JointCostAllocationInput): JointCostAllocationResult {
  const totalCostMinor = input.inputCostMinor + input.processingCostMinor
  const totalOutputWeightGrams = input.outputs.reduce((s, o) => s + o.outputWeightGrams, 0)
  const usableOutputs = input.outputs.filter((o) => !o.isWaste)
  const usableOutputWeightGrams = usableOutputs.reduce((s, o) => s + o.outputWeightGrams, 0)
  const wasteWeightGrams = Math.max(0, input.totalInputWeightGrams - usableOutputWeightGrams)
  const yieldPercent =
    input.totalInputWeightGrams > 0
      ? Math.round((usableOutputWeightGrams * 10000) / input.totalInputWeightGrams) / 100
      : 0

  const weights = input.outputs.map((o) => {
    if (o.isWaste) return 0
    if (input.method === 'sales_value') {
      const price = o.unitMarketPriceMinor ?? 0
      return Math.max(0, Math.round((o.outputWeightGrams * price) / 1000))
    }
    return o.outputWeightGrams
  })

  const totalDriver = weights.reduce((s, w) => s + w, 0)
  const rawAllocated = weights.map((w) =>
    totalDriver > 0 ? Math.floor((totalCostMinor * w) / totalDriver) : 0,
  )
  const allocatedSum = rawAllocated.reduce((s, a) => s + a, 0)
  const remainder = totalDriver > 0 ? totalCostMinor - allocatedSum : 0

  // Assign integer rounding remainder to the largest non-waste driver so totals reconcile exactly.
  if (remainder > 0 && weights.length > 0) {
    let bestIdx = 0
    for (let i = 1; i < weights.length; i += 1) {
      if ((weights[i] ?? 0) > (weights[bestIdx] ?? 0)) bestIdx = i
    }
    rawAllocated[bestIdx] = (rawAllocated[bestIdx] ?? 0) + remainder
  }

  const outputs: JointCostOutputAllocation[] = input.outputs.map((o, idx) => {
    const w = weights[idx] ?? 0
    const allocatedCostMinor = rawAllocated[idx] ?? 0
    const shareBasisPoints = totalDriver > 0 ? Math.round((w * 10000) / totalDriver) : 0
    const unitCostPerKgMinor =
      o.isWaste || o.outputWeightGrams <= 0
        ? null
        : Math.round((allocatedCostMinor * 1000) / o.outputWeightGrams)
    return {
      ...(o.productId !== undefined ? { productId: o.productId } : {}),
      label: o.label,
      outputWeightGrams: o.outputWeightGrams,
      isWaste: Boolean(o.isWaste),
      shareBasisPoints,
      allocatedCostMinor,
      unitCostPerKgMinor,
    }
  })

  return {
    sourceLabel: input.sourceLabel,
    method: input.method,
    totalCostMinor,
    totalOutputWeightGrams,
    usableOutputWeightGrams,
    wasteWeightGrams,
    yieldPercent,
    outputs,
  }
}

// ─── 3. Cold Storage Temperature & Hygiene Inspection Logs ───────────────

export const coldStorageStatusSchema = z.enum(['normal', 'warning', 'breach'])
export type ColdStorageStatus = z.infer<typeof coldStorageStatusSchema>

export const coldStorageLogCreateSchema = z.object({
  warehouseId: z.string().uuid().optional(),
  zoneName: z.string().min(1).max(120),
  temperatureCelsius: z.number().min(-80).max(100),
  minTempCelsius: z.number().min(-80).max(100),
  maxTempCelsius: z.number().min(-80).max(100),
  humidityPercent: z.number().min(0).max(100).optional(),
  hygienePassed: z.boolean().default(true),
  notes: z.string().max(1000).optional(),
})

export type ColdStorageLogCreateInput = z.infer<typeof coldStorageLogCreateSchema>

export function evaluateColdStorageStatus(params: {
  readonly temperatureCelsius: number
  readonly minTempCelsius: number
  readonly maxTempCelsius: number
  readonly hygienePassed: boolean
}): ColdStorageStatus {
  if (!params.hygienePassed) return 'breach'
  if (
    params.temperatureCelsius < params.minTempCelsius ||
    params.temperatureCelsius > params.maxTempCelsius
  ) {
    return 'breach'
  }
  const margin = 1
  if (
    params.temperatureCelsius <= params.minTempCelsius + margin ||
    params.temperatureCelsius >= params.maxTempCelsius - margin
  ) {
    return 'warning'
  }
  return 'normal'
}

// ─── 4. Operational Opening / Closing Checklists ─────────────────────────

export const checklistTypeSchema = z.enum(['opening', 'closing', 'hygiene', 'safety'])
export type ChecklistType = z.infer<typeof checklistTypeSchema>

export const checklistItemSchema = z.object({
  key: z.string().min(1).max(80),
  label: z.string().min(1).max(200),
  checked: z.boolean(),
  note: z.string().max(400).optional(),
})

export const operationalChecklistCreateSchema = z.object({
  branchId: z.string().uuid().optional(),
  checklistType: checklistTypeSchema,
  checklistDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  items: z.array(checklistItemSchema).min(1).max(100),
  notes: z.string().max(1000).optional(),
})

export type OperationalChecklistCreateInput = z.infer<typeof operationalChecklistCreateSchema>

export function summarizeOperationalChecklist(
  items: readonly z.infer<typeof checklistItemSchema>[],
): {
  readonly completedCount: number
  readonly totalCount: number
  readonly completionPercent: number
  readonly status: 'pending' | 'partial' | 'completed'
} {
  const totalCount = items.length
  const completedCount = items.filter((i) => i.checked).length
  const completionPercent = totalCount > 0 ? Math.round((completedCount * 100) / totalCount) : 0
  const status =
    completedCount === 0 ? 'pending' : completedCount >= totalCount ? 'completed' : 'partial'
  return { completedCount, totalCount, completionPercent, status }
}

// ─── 5. Shelf / Barcode / Weight-Price Label Payloads ────────────────────

export const shelfLabelTypeSchema = z.enum(['shelf', 'barcode', 'weight_price'])
export type ShelfLabelType = z.infer<typeof shelfLabelTypeSchema>

export const shelfLabelItemSchema = z.object({
  productId: z.string().uuid(),
  sku: z.string().max(80).optional(),
  barcode: z.string().max(80).optional(),
  name: z.string().min(1).max(200),
  unitPriceMinor: z.number().int().nonnegative(),
  currency: z.string().min(3).max(6),
  weightGrams: z.number().int().positive().optional(),
  shelfCode: z.string().max(60).optional(),
  copies: z.number().int().min(1).max(500).default(1),
})

export const shelfLabelBatchSchema = z.object({
  labelType: shelfLabelTypeSchema.default('shelf'),
  items: z.array(shelfLabelItemSchema).min(1).max(200),
})

export type ShelfLabelBatchInput = z.infer<typeof shelfLabelBatchSchema>

export interface ShelfLabelPayload {
  readonly labelType: ShelfLabelType
  readonly productId: string
  readonly barcodeValue: string
  readonly name: string
  readonly unitPriceMinor: number
  readonly lineTotalMinor: number
  readonly currency: string
  readonly weightGrams?: number | undefined
  readonly shelfCode?: string | undefined
  readonly copies: number
}

export function buildShelfBarcodeLabels(input: ShelfLabelBatchInput): ShelfLabelPayload[] {
  return input.items.map((item) => {
    const barcodeValue = item.barcode?.trim() || item.sku?.trim() || item.productId.slice(0, 12)
    const lineTotalMinor =
      input.labelType === 'weight_price' && item.weightGrams !== undefined
        ? Math.round((item.unitPriceMinor * item.weightGrams) / 1000)
        : item.unitPriceMinor

    return {
      labelType: input.labelType,
      productId: item.productId,
      barcodeValue,
      name: item.name,
      unitPriceMinor: item.unitPriceMinor,
      lineTotalMinor,
      currency: item.currency,
      ...(item.weightGrams !== undefined ? { weightGrams: item.weightGrams } : {}),
      ...(item.shelfCode !== undefined ? { shelfCode: item.shelfCode } : {}),
      copies: item.copies,
    }
  })
}
