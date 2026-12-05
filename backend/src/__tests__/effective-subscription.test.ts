// ============================================
// backend/src/__tests__/effective-subscription.test.ts
//
// The rule that makes the console and the customer agree.
//
// Before this: the admin list took the EARLIEST subscription row of a workspace
// while the entitlement resolver and the plan-limit resolver took the NEWEST.
// With a second row the operator read one plan and the customer was enforced on
// another — a cache flush cannot fix two readers looking at different rows.
// ============================================

import { describe, expect, it } from 'vitest'
import { effectiveBy, pickEffectiveSubscription } from '../services/effective-subscription'

const row = (id: string, created_at: string | null, workspace_id = 'ws-1') => ({
  id,
  created_at,
  workspace_id,
})

describe('pickEffectiveSubscription', () => {
  it('takes the newest row whatever order the rows arrive in', () => {
    const oldest = row('sub-a', '2026-01-01T00:00:00.000Z')
    const newest = row('sub-b', '2026-06-01T00:00:00.000Z')

    expect(pickEffectiveSubscription([oldest, newest])?.id).toBe('sub-b')
    expect(pickEffectiveSubscription([newest, oldest])?.id).toBe('sub-b')
  })

  it('is the opposite of «earliest wins», which is what the console used to do', () => {
    const rows = [
      row('sub-earliest', '2026-01-01T00:00:00.000Z'),
      row('sub-latest', '2026-06-01T00:00:00.000Z'),
    ]
    const earliest = [...rows].sort((a, b) =>
      String(a.created_at).localeCompare(String(b.created_at)),
    )[0]

    expect(earliest?.id).toBe('sub-earliest')
    expect(pickEffectiveSubscription(rows)?.id).toBe('sub-latest')
  })

  it('breaks an equal timestamp by the larger id, so the answer never depends on order', () => {
    const a = row('sub-a', '2026-06-01T00:00:00.000Z')
    const b = row('sub-b', '2026-06-01T00:00:00.000Z')

    expect(pickEffectiveSubscription([a, b])?.id).toBe('sub-b')
    expect(pickEffectiveSubscription([b, a])?.id).toBe('sub-b')
  })

  it('treats a missing timestamp as older than any real one', () => {
    const undated = row('sub-z', null)
    const dated = row('sub-a', '2026-01-01T00:00:00.000Z')

    expect(pickEffectiveSubscription([undated, dated])?.id).toBe('sub-a')
  })

  it('answers «no subscription» for an empty list instead of inventing a plan', () => {
    expect(pickEffectiveSubscription([])).toBeNull()
  })
})

describe('effectiveBy', () => {
  it('keeps one newest row per workspace and ignores rows with no key', () => {
    const map = effectiveBy(
      [
        row('ws1-old', '2026-01-01T00:00:00.000Z', 'ws-1'),
        row('ws1-new', '2026-05-01T00:00:00.000Z', 'ws-1'),
        row('ws2-old', '2026-02-01T00:00:00.000Z', 'ws-2'),
        { id: 'legacy', created_at: '2026-07-01T00:00:00.000Z', workspace_id: null },
      ],
      (r) => r.workspace_id,
    )

    expect(map.get('ws-1')?.id).toBe('ws1-new')
    expect(map.get('ws-2')?.id).toBe('ws2-old')
    // A legacy row belongs to its owner; it never becomes a workspace's row.
    expect(map.size).toBe(2)
  })
})
