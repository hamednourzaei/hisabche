import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>

const tables = new Map<string, Row[]>()
function rowsOf(name: string): Row[] {
  if (!tables.has(name)) tables.set(name, [])
  return tables.get(name)!
}

function makeQuery(table: string) {
  const filters: Array<{ col: string; op: 'eq' | 'is'; val: unknown }> = []
  let pendingUpdate: Row | null = null
  let pendingInsert: Row | null = null
  let wantSingle = false

  const applyFilters = (r: Row) =>
    filters.every((f) => (f.op === 'is' ? (r[f.col] ?? null) === f.val : r[f.col] === f.val))

  const exec = async () => {
    const list = rowsOf(table)
    if (pendingInsert) {
      const row = { id: `row-${list.length + 1}`, ...pendingInsert }
      list.push(row)
      return { data: wantSingle ? row : [row], error: null }
    }
    const matched = list.filter(applyFilters)
    if (pendingUpdate) {
      for (const r of matched) Object.assign(r, pendingUpdate)
      return { data: matched, error: null }
    }
    return { data: wantSingle ? (matched[0] ?? null) : matched, error: null }
  }

  const q: Record<string, unknown> = {
    select: () => q,
    eq: (col: string, val: unknown) => {
      filters.push({ col, op: 'eq', val })
      return q
    },
    is: (col: string, val: unknown) => {
      filters.push({ col, op: 'is', val })
      return q
    },
    order: () => q,
    limit: () => q,
    maybeSingle: () => {
      wantSingle = true
      return exec()
    },
    single: () => {
      wantSingle = true
      return exec()
    },
    update: (patch: Row) => {
      pendingUpdate = patch
      return q
    },
    insert: (row: Row) => {
      pendingInsert = row
      return q
    },
    then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
      exec().then(resolve, reject),
  }
  return q
}

vi.mock('../db', () => ({
  supabase: {
    from: (table: string) => makeQuery(table),
  },
}))

const { BillingService, TRIAL_DAYS } = await import('../services/billing.service')

describe('BillingService.startTrialOnOnboardingComplete (D5)', () => {
  beforeEach(() => {
    tables.clear()
  })

  it('starts a fresh 7-day Pro trial anchored to onboarding completion time', async () => {
    rowsOf('workspaces').push({
      id: 'ws-1',
      owner_id: 'user-1',
      created_at: '2026-11-01T00:00:00.000Z',
    })
    rowsOf('subscriptions').push({
      id: 'sub-1',
      user_id: 'user-1',
      workspace_id: 'ws-1',
      plan: 'pro',
      status: 'active',
      is_trial: true,
      trial_used: false,
      trial_started_at: '2026-11-01T00:00:00.000Z',
      trial_ends_at: '2026-11-08T00:00:00.000Z',
      period_start: '2026-11-01T00:00:00.000Z',
      period_end: '2026-11-08T00:00:00.000Z',
      cancel_at_period_end: false,
    })

    const completedAt = new Date('2026-11-29T10:00:00.000Z')
    const sub = await new BillingService().startTrialOnOnboardingComplete(
      'user-1',
      undefined,
      completedAt,
    )

    const expectedEnd = new Date(completedAt)
    expectedEnd.setDate(expectedEnd.getDate() + TRIAL_DAYS)
    expect(sub.isTrial).toBe(true)
    expect(sub.plan).toBe('pro')
    expect(sub.trialStartedAt).toBe(completedAt.toISOString())
    expect(sub.trialEndsAt).toBe(expectedEnd.toISOString())
  })

  it('does not reset an already used trial or paid subscription', async () => {
    rowsOf('workspaces').push({
      id: 'ws-1',
      owner_id: 'user-1',
      created_at: '2026-11-01T00:00:00.000Z',
    })
    rowsOf('subscriptions').push({
      id: 'sub-paid',
      user_id: 'user-1',
      workspace_id: 'ws-1',
      plan: 'pro',
      status: 'active',
      is_trial: false,
      trial_used: true,
      trial_started_at: '2026-10-01T00:00:00.000Z',
      trial_ends_at: '2026-10-08T00:00:00.000Z',
      period_start: '2026-11-15T00:00:00.000Z',
      period_end: '2026-12-15T00:00:00.000Z',
      cancel_at_period_end: false,
    })

    const sub = await new BillingService().startTrialOnOnboardingComplete(
      'user-1',
      'ws-1',
      new Date('2026-11-29T10:00:00.000Z'),
    )
    expect(sub.isTrial).toBe(false)
    expect(sub.periodEnd).toBe('2026-12-15T00:00:00.000Z')
  })
})
