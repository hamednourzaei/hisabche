// ============================================
// packages/validation/src/__tests__/table-service-money.test.ts
//
// V8 Wave 2 §2.3 — deterministic allocation on the restaurant core.
//
// Two money rules that must never drift:
//   • a bill split may not invent a total (every seat is a stated minor amount
//     and the sum must equal the bill), and
//   • a pooled tip must conserve every minor unit, deterministically, so the
//     same input always pays the same person the same amount.
// ============================================

import { describe, expect, it } from 'vitest'

import {
  computeServiceChargeAndTip,
  poolTipsEqually,
  splitTableBill,
} from '../schemas/universal-core/table-service.domain'

describe('splitTableBill never invents a total', () => {
  it('accepts seat amounts that sum exactly to the bill', () => {
    expect(splitTableBill(10_000, [4_000, 3_500, 2_500])).toEqual([4_000, 3_500, 2_500])
  })

  it('rejects a split that is one minor unit short or over', () => {
    expect(splitTableBill(10_000, [4_000, 3_500, 2_499])).toBeNull()
    expect(splitTableBill(10_000, [4_000, 3_500, 2_501])).toBeNull()
  })

  it('rejects fractional or negative minor units', () => {
    expect(splitTableBill(10_000, [10_000.5])).toBeNull()
    expect(splitTableBill(10_000, [-1, 10_001])).toBeNull()
  })
})

describe('poolTipsEqually conserves every minor unit', () => {
  it('distributes the remainder deterministically instead of losing it', () => {
    const pool = poolTipsEqually(100, ['a', 'b', 'c'])
    expect(pool).toEqual({ a: 34, b: 33, c: 33 })
    expect(Object.values(pool).reduce((sum, value) => sum + value, 0)).toBe(100)
  })

  it('is stable for the same input and keeps order-based remainder allocation', () => {
    expect(poolTipsEqually(7, ['x', 'y', 'z'])).toEqual({ x: 3, y: 2, z: 2 })
    expect(poolTipsEqually(7, ['x', 'y', 'z'])).toEqual(poolTipsEqually(7, ['x', 'y', 'z']))
  })

  it('returns nothing for an empty pool', () => {
    expect(poolTipsEqually(0, ['a'])).toEqual({})
    expect(poolTipsEqually(100, [])).toEqual({})
  })
})

describe('service charge rounds once, in minor units', () => {
  it('10% of 9,999 is 1,000 (half-up), not 999.9', () => {
    const result = computeServiceChargeAndTip(9_999, 1_000, 0)
    expect(result.serviceChargeMinor).toBe(1_000)
    expect(result.grandTotalMinor).toBe(10_999)
  })

  it('caps the rate at 50% and never adds a negative tip', () => {
    const result = computeServiceChargeAndTip(1_000, 9_999, -50)
    expect(result.serviceChargeMinor).toBe(500)
    expect(result.tipMinor).toBe(0)
    expect(result.grandTotalMinor).toBe(1_500)
  })
})
