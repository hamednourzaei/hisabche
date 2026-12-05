// ============================================
// Admin subscription status / renewal — the stored effect, not the 2xx.
//
// Two silent failures this pins:
//   1. Setting an expired row back to `active` wrote STATUS only. Expiry is
//      derived from `period_end`, so the account stayed locked out while the
//      API answered 200. Reactivation must extend the period.
//   2. Choosing the plan a workspace already has was a no-op: renewing the
//      SAME plan had no route at all. `renewSubscription` is that route.
// ============================================

import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const tables = new Map<string, Row[]>()

function rowsOf(table: string): Row[] {
  const existing = tables.get(table)
  if (existing) return existing
  const created: Row[] = []
  tables.set(table, created)
  return created
}

interface Filter {
  column: string
  value: unknown
}

function makeQuery(table: string) {
  const eqs: Filter[] = []
  let patch: Row | null = null

  const matching = () => rowsOf(table).filter((row) => eqs.every((f) => row[f.column] === f.value))

  const api: Record<string, unknown> = {
    select: () => api,
    eq: (column: string, value: unknown) => {
      eqs.push({ column, value })
      return api
    },
    update: (values: Row) => {
      patch = values
      return api
    },
    insert: (values: Row) => {
      rowsOf(table).push({ ...values })
      return { error: null }
    },
    order: () => api,
    limit: () => api,
    maybeSingle: async () => {
      const found = matching()[0]
      return found ? { data: found, error: null } : { data: null, error: null }
    },
    single: async () => {
      const found = matching()[0]
      return found
        ? { data: found, error: null }
        : { data: null, error: { code: 'PGRST116', message: 'no rows' } }
    },
    then: (resolve: (value: { data: unknown; error: unknown }) => unknown) => {
      if (patch) {
        const targets = matching()
        // Replace, never mutate in place: a caller that kept the previous row
        // (the audit `before` snapshot) must still see the OLD values.
        for (const row of targets) {
          const index = rowsOf(table).indexOf(row)
          if (index >= 0) rowsOf(table)[index] = { ...row, ...patch }
        }
        patch = null
        return Promise.resolve({ data: targets, error: null }).then(resolve)
      }
      // A read that is awaited directly (no single()/maybeSingle()).
      return Promise.resolve({ data: matching(), error: null }).then(resolve)
    },
  }

  return api
}

vi.mock('../db', () => ({
  supabase: {
    from: (table: string) => makeQuery(table),
  },
}))

vi.mock('../services/cache.service', () => ({
  cacheService: {
    isShared: false,
    del: vi.fn().mockResolvedValue(undefined),
    delPattern: vi.fn().mockResolvedValue(undefined),
    delByPattern: vi.fn().mockResolvedValue(undefined),
    onInvalidate: vi.fn(),
    publishInvalidation: vi.fn().mockResolvedValue(undefined),
  },
}))

const DAY = 24 * 60 * 60 * 1000

function seedSubscription(overrides: Row): Row {
  const row: Row = {
    id: 'sub-1',
    user_id: 'user-1',
    workspace_id: 'ws-1',
    plan: 'pro',
    status: 'active',
    is_trial: false,
    trial_used: true,
    cancel_at_period_end: false,
    ...overrides,
  }
  rowsOf('subscriptions').push(row)
  return row
}

const actor = { adminUserId: 'admin-1', reason: 'test renewal' }

describe('reactivating an expired subscription renews the period', () => {
  beforeEach(() => {
    tables.clear()
  })

  it('status=active on an expired row moves period_end into the future', async () => {
    const { AdminService } = await import('../services/admin.service')
    const admin = new AdminService()

    const past = new Date(Date.now() - 60 * DAY).toISOString()
    const older = new Date(Date.now() - 90 * DAY).toISOString()
    seedSubscription({ status: 'active', period_start: older, period_end: past })

    const result = (await admin.updateSubscriptionStatus(actor, 'sub-1', 'active')) as {
      subscription: Row
    }

    const stored = rowsOf('subscriptions')[0]!
    expect(stored.status).toBe('active')
    // Not just the status: the derived expiry must move too.
    expect(Date.parse(String(stored.period_end))).toBeGreaterThan(Date.now() + 27 * DAY)
    expect(result.subscription.status).toBe('active')
    expect(result.subscription.period_end).toBe(stored.period_end)
  })

  it('a non-active status change does NOT extend the period', async () => {
    const { AdminService } = await import('../services/admin.service')
    const admin = new AdminService()

    const past = new Date(Date.now() - 60 * DAY).toISOString()
    seedSubscription({ status: 'active', period_start: past, period_end: past })

    await admin.updateSubscriptionStatus(actor, 'sub-1', 'cancelled')

    const stored = rowsOf('subscriptions')[0]!
    expect(stored.status).toBe('cancelled')
    expect(stored.period_end).toBe(past)
  })
})

describe('renewing the SAME plan has a route and an effect', () => {
  beforeEach(() => {
    tables.clear()
  })

  it('renewSubscription extends an active period from its current end', async () => {
    const { AdminService } = await import('../services/admin.service')
    const admin = new AdminService()

    const start = new Date().toISOString()
    const end = new Date(Date.now() + 10 * DAY).toISOString()
    seedSubscription({ status: 'active', plan: 'pro', period_start: start, period_end: end })

    const result = (await admin.renewSubscription(actor, 'sub-1')) as {
      subscription: Row
      previous: Row
    }

    const stored = rowsOf('subscriptions')[0]!
    // The plan did not change; the period did.
    expect(stored.plan).toBe('pro')
    expect(stored.status).toBe('active')
    expect(Date.parse(String(stored.period_end))).toBeGreaterThan(Date.parse(end))
    expect(result.previous.period_end).toBe(end)
    // The customer does not lose the 10 prepaid days.
    expect(Date.parse(String(stored.period_end))).toBeGreaterThan(Date.now() + 38 * DAY)
  })

  it('renewSubscription activates an expired row from now', async () => {
    const { AdminService } = await import('../services/admin.service')
    const admin = new AdminService()

    const past = new Date(Date.now() - 45 * DAY).toISOString()
    seedSubscription({ status: 'expired', period_start: past, period_end: past })

    await admin.renewSubscription(actor, 'sub-1')

    const stored = rowsOf('subscriptions')[0]!
    expect(stored.status).toBe('active')
    expect(Date.parse(String(stored.period_start))).toBeGreaterThan(Date.now() - 5_000)
    expect(Date.parse(String(stored.period_end))).toBeGreaterThan(Date.now() + 27 * DAY)
  })
})
