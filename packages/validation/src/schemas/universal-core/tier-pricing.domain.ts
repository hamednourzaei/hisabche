// ============================================
// packages/validation/src/schemas/universal-core/tier-pricing.domain.ts
//
// WP-08 — QUANTITY-BREAK (TIERED) PRICING, SERVER AUTHORITATIVE.
//
// One quantity ladder decides the base unit price; the EXISTING quotePrice
// engine then owns floor, promotion and drift exactly as for every other line.
// This module never computes a line total and never applies a discount itself —
// it only answers «which unit price does this quantity earn?».
// ============================================

import {
  quotePrice,
  type PriceQuote,
  type PriceRequest,
  type ProductPricing,
  type Promotion,
} from '../pricing'

/** A quantity break: buying at least `minQty` units earns `unitPrice`. */
export interface QuantityBreak {
  readonly minQty: number
  /** Major-unit price, the same unit as `ProductPricing.baseUnitPrice`. */
  readonly unitPrice: number
}

/** The most tiers one ladder may carry — the same ceiling the quote route enforces. */
export const MAX_QUANTITY_BREAKS = 25

export type QuantityBreakIssue =
  | 'BREAK_TOO_MANY'
  | 'BREAK_QTY_INVALID'
  | 'BREAK_PRICE_INVALID'
  | 'BREAK_QTY_DUPLICATE'
  | 'BREAK_NOT_ASCENDING'

/**
 * Why a ladder cannot be used, or null when it can. Pure and shared: the editor
 * marks the offending row and the quote route refuses the same ladder, so the
 * screen and the server never disagree about what a valid tier is.
 *
 * Rules: at most `MAX_QUANTITY_BREAKS` tiers; every `minQty` and `unitPrice`
 * finite and > 0; no two tiers share a `minQty`; and `minQty` strictly ascends
 * in the order given (a ladder is read top-down, so a later tier must need more).
 */
export function quantityBreakIssues(breaks: readonly QuantityBreak[]): QuantityBreakIssue | null {
  if (!Array.isArray(breaks)) return 'BREAK_QTY_INVALID'
  if (breaks.length > MAX_QUANTITY_BREAKS) return 'BREAK_TOO_MANY'
  let previous = 0
  const seen = new Set<number>()
  for (const tier of breaks) {
    if (!Number.isFinite(tier.minQty) || tier.minQty <= 0) return 'BREAK_QTY_INVALID'
    if (!Number.isFinite(tier.unitPrice) || tier.unitPrice <= 0) return 'BREAK_PRICE_INVALID'
    if (seen.has(tier.minQty)) return 'BREAK_QTY_DUPLICATE'
    seen.add(tier.minQty)
    if (tier.minQty <= previous) return 'BREAK_NOT_ASCENDING'
    previous = tier.minQty
  }
  return null
}

/**
 * A ladder read back from storage (a draft saved by an older build, a server
 * copy, a hand-edited payload) as something the editor and the quote can use.
 *
 * Anything that is not a finite positive pair is dropped rather than trusted;
 * duplicates collapse to the LAST price written for that quantity; the rest is
 * put in ascending order and capped. An empty result means «no ladder», which
 * every caller already handles — never a zero price.
 */
export function sanitizeQuantityBreaks(raw: unknown): QuantityBreak[] {
  if (!Array.isArray(raw)) return []
  const byQty = new Map<number, number>()
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const minQty = Number((entry as { minQty?: unknown }).minQty)
    const unitPrice = Number((entry as { unitPrice?: unknown }).unitPrice)
    if (!Number.isFinite(minQty) || minQty <= 0) continue
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) continue
    byQty.set(minQty, unitPrice)
  }
  return [...byQty.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(0, MAX_QUANTITY_BREAKS)
    .map(([minQty, unitPrice]) => ({ minQty, unitPrice }))
}

export interface TieredQuoteResult extends PriceQuote {
  readonly tierMinQty: number | null
  readonly baseUnitPriceFromTier: boolean
}

/**
 * Select the best earned tier: the highest minQty not above `quantity`.
 * Returns null for an empty/invalid ladder — no silent zero price.
 */
export function tierUnitPrice(
  quantity: number,
  breaks: readonly QuantityBreak[],
): { minQty: number; unitPrice: number } | null {
  if (
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !Array.isArray(breaks) ||
    breaks.length === 0
  ) {
    return null
  }
  const valid = breaks.filter(
    (b) =>
      Number.isFinite(b.minQty) && b.minQty > 0 && Number.isFinite(b.unitPrice) && b.unitPrice > 0,
  )
  if (valid.length === 0) return null
  const earned = valid.filter((b) => quantity >= b.minQty).sort((a, b) => b.minQty - a.minQty)[0]
  return earned ? { minQty: earned.minQty, unitPrice: earned.unitPrice } : null
}

/**
 * Quote a line whose base price comes from a quantity break. The tier replaces
 * `baseUnitPrice` and every other rule (floor, promotions, drift) is delegated
 * to the one pricing engine. Client and server calling this with the same input
 * therefore get the same number.
 */
export function quoteTieredPrice(
  request: PriceRequest,
  base: ProductPricing,
  breaks: readonly QuantityBreak[],
  promotions: readonly Promotion[],
  asOf: string,
): TieredQuoteResult {
  const tier = tierUnitPrice(request.quantity, breaks)
  const pricing: ProductPricing = tier ? { ...base, baseUnitPrice: tier.unitPrice } : base
  const quote = quotePrice(request, pricing, promotions, asOf)
  return {
    ...quote,
    tierMinQty: tier ? tier.minQty : null,
    baseUnitPriceFromTier: tier !== null,
  }
}
