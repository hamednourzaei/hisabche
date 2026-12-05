// A service's usual length travels in the product contract (5 Dec 2026) — the
// web create, the local engine (offline) and its outbox all parse with it.
import { describe, expect, it } from 'vitest'

import { createProductSchema } from '../schemas/product.schema'

describe('product sessionDurationMin', () => {
  it('keeps 5–1440 minutes through parsing (so the offline outbox carries it)', () => {
    const parsed = createProductSchema.safeParse({
      name: 'class',
      offeringType: 'service',
      sessionDurationMin: 60,
    })
    expect(parsed.success && parsed.data.sessionDurationMin).toBe(60)
  })

  it('refuses out-of-range and fractional lengths; absent stays absent', () => {
    expect(createProductSchema.safeParse({ name: 'x', sessionDurationMin: 4 }).success).toBe(false)
    expect(createProductSchema.safeParse({ name: 'x', sessionDurationMin: 1441 }).success).toBe(
      false,
    )
    expect(createProductSchema.safeParse({ name: 'x', sessionDurationMin: 30.5 }).success).toBe(
      false,
    )
    const plain = createProductSchema.safeParse({ name: 'x' })
    expect(plain.success && plain.data.sessionDurationMin).toBeUndefined()
  })
})
