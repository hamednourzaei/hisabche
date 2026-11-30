import { describe, expect, it } from 'vitest'
import { computeOverheadAllocation, OVERHEAD_BASES } from '../schemas/overhead-allocation'

describe('V61 §2.7 overhead allocation domain', () => {
  it('splits integer minor pool exactly across targets for every basis', () => {
    for (const basis of OVERHEAD_BASES) {
      const res = computeOverheadAllocation({
        basis,
        poolAmountMinor: 1000,
        targets: [
          { dimensionValueId: '11111111-1111-4111-8111-111111111111', driverValue: 1 },
          { dimensionValueId: '22222222-2222-4222-8222-222222222222', driverValue: 2 },
        ],
        manualWeights:
          basis === 'manual'
            ? {
                '11111111-1111-4111-8111-111111111111': 1,
                '22222222-2222-4222-8222-222222222222': 2,
              }
            : undefined,
      })
      expect(res.status).toBe('allocated')
      if (res.status === 'allocated') {
        const sum = res.allocations.reduce((s, a) => s + a.amountMinor, 0)
        expect(sum).toBe(1000)
        expect(res.allocations[0]!.amountMinor).toBe(333)
        expect(res.allocations[1]!.amountMinor).toBe(667)
      }
    }
  })

  it('conserves the pool exactly for every pool and every weight vector', () => {
    const weights = [
      { a: 1, b: 1, c: 1 },
      { a: 7, b: 2, c: 1 },
      { a: 1, b: 0, c: 0 },
      { a: 13, b: 17, c: 29 },
    ]
    const ids = {
      a: '11111111-1111-4111-8111-111111111111',
      b: '22222222-2222-4222-8222-222222222222',
      c: '33333333-3333-4333-8333-333333333333',
    }
    for (const vector of weights) {
      for (let pool = 0; pool <= 999; pool++) {
        const res = computeOverheadAllocation({
          basis: 'manual',
          poolAmountMinor: pool,
          targets: [
            { dimensionValueId: ids.a, driverValue: 0 },
            { dimensionValueId: ids.b, driverValue: 0 },
            { dimensionValueId: ids.c, driverValue: 0 },
          ],
          manualWeights: { [ids.a]: vector.a, [ids.b]: vector.b, [ids.c]: vector.c },
        })
        if (res.status !== 'allocated') continue
        expect(res.allocations.reduce((sum, row) => sum + row.amountMinor, 0)).toBe(pool)
        for (const row of res.allocations) expect(Number.isInteger(row.amountMinor)).toBe(true)
      }
    }
  })

  it('is deterministic: the same input answers the same allocation, ties to the first target', () => {
    const id = (n: number) => `${'0'.repeat(8)}-0000-4000-8000-00000000000${n}`
    const input = {
      basis: 'manual' as const,
      poolAmountMinor: 100,
      targets: [
        { dimensionValueId: id(1), driverValue: 0 },
        { dimensionValueId: id(2), driverValue: 0 },
        { dimensionValueId: id(3), driverValue: 0 },
      ],
      manualWeights: { [id(1)]: 1, [id(2)]: 1, [id(3)]: 1 },
    }
    const first = computeOverheadAllocation(input)
    const second = computeOverheadAllocation(input)
    expect(first).toEqual(second)
    if (first.status !== 'allocated') throw new Error('expected an allocation')
    expect(first.allocations.map((row) => row.amountMinor)).toEqual([34, 33, 33])
  })

  it('allocates a negative pool (a credit) without flipping its sign', () => {
    const id = (n: number) => `${'0'.repeat(8)}-0000-4000-8000-00000000000${n}`
    const res = computeOverheadAllocation({
      basis: 'manual',
      poolAmountMinor: -100,
      targets: [
        { dimensionValueId: id(1), driverValue: 0 },
        { dimensionValueId: id(2), driverValue: 0 },
        { dimensionValueId: id(3), driverValue: 0 },
      ],
      manualWeights: { [id(1)]: 1, [id(2)]: 1, [id(3)]: 1 },
    })
    if (res.status !== 'allocated') throw new Error('expected an allocation')
    expect(res.allocations.reduce((sum, row) => sum + row.amountMinor, 0)).toBe(-100)
    for (const row of res.allocations) expect(row.amountMinor).toBeLessThanOrEqual(0)
  })

  it('gives a zero-weight target nothing and still conserves the pool', () => {
    const id = (n: number) => `${'0'.repeat(8)}-0000-4000-8000-00000000000${n}`
    const res = computeOverheadAllocation({
      basis: 'manual',
      poolAmountMinor: 7,
      targets: [
        { dimensionValueId: id(1), driverValue: 0 },
        { dimensionValueId: id(2), driverValue: 0 },
      ],
      manualWeights: { [id(1)]: 0, [id(2)]: 5 },
    })
    if (res.status !== 'allocated') throw new Error('expected an allocation')
    expect(res.allocations.map((row) => row.amountMinor)).toEqual([0, 7])
  })

  it('returns unknown_cost with null allocations when pool or driver is null', () => {
    const res1 = computeOverheadAllocation({
      basis: 'revenue_share',
      poolAmountMinor: null,
      targets: [{ dimensionValueId: '11111111-1111-4111-8111-111111111111', driverValue: 10 }],
    })
    expect(res1).toEqual({ status: 'unknown_cost', allocations: null })

    const res2 = computeOverheadAllocation({
      basis: 'labour_hours',
      poolAmountMinor: 500,
      targets: [{ dimensionValueId: '11111111-1111-4111-8111-111111111111', driverValue: null }],
    })
    expect(res2).toEqual({ status: 'unknown_cost', allocations: null })
  })
})
