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

describe('a write that did not take is never reported as success', () => {
  beforeEach(() => {
    tables.clear()
    vi.restoreAllMocks()
  })

  it('a plan write that leaves the stored plan unchanged raises SUBSCRIPTION_EFFECT_NOT_VERIFIED', async () => {
    const { AdminService } = await import('../services/admin.service')
    const { BillingService } = await import('../services/billing.service')

    const admin = new AdminService()
    seedSubscription({ plan: 'free', status: 'active' })

    // The defect itself: the row mutation answers, the row does not change.
    vi.spyOn(BillingService.prototype, 'upgradeSubscriptionRow').mockImplementation(
      async () => ({}) as never,
    )
    const invalidate = vi
      .spyOn(BillingService.prototype, 'invalidateCache')
      .mockResolvedValue(undefined)

    await expect(admin.updateSubscriptionPlan(actor, 'sub-1', 'pro')).rejects.toMatchObject({
      name: 'ConflictError',
      statusCode: 409,
      context: expect.objectContaining({ code: 'SUBSCRIPTION_EFFECT_NOT_VERIFIED' }),
    })

    // The stored row is what it is; the API refused to call it an upgrade.
    expect(rowsOf('subscriptions')[0]!.plan).toBe('free')
    // The stale caches are dropped anyway, so the next read is honest.
    expect(invalidate).toHaveBeenCalled()
  })

  it('a plan write that lands returns the stored row and flushes the workspace caches', async () => {
    const { AdminService } = await import('../services/admin.service')
    const { BillingService } = await import('../services/billing.service')

    const admin = new AdminService()
    seedSubscription({ plan: 'free', status: 'active' })
    const invalidate = vi
      .spyOn(BillingService.prototype, 'invalidateCache')
      .mockResolvedValue(undefined)

    const result = (await admin.updateSubscriptionPlan(actor, 'sub-1', 'pro')) as {
      subscription: Row
    }

    expect(rowsOf('subscriptions')[0]!.plan).toBe('pro')
    expect(rowsOf('subscriptions')[0]!.status).toBe('active')
    expect(result.subscription.plan).toBe('pro')
    expect(invalidate).toHaveBeenCalledWith('user-1', 'ws-1')
  })

  it('a status write that does not change the stored status raises a conflict', async () => {
    const { AdminService } = await import('../services/admin.service')
    const { BillingService } = await import('../services/billing.service')

    const admin = new AdminService()
    seedSubscription({ plan: 'pro', status: 'active' })
    vi.spyOn(BillingService.prototype, 'setSubscriptionRowStatus').mockImplementation(
      async () => undefined,
    )
    vi.spyOn(BillingService.prototype, 'invalidateCache').mockResolvedValue(undefined)

    await expect(admin.updateSubscriptionStatus(actor, 'sub-1', 'cancelled')).rejects.toMatchObject(
      {
        name: 'ConflictError',
        context: expect.objectContaining({ code: 'SUBSCRIPTION_EFFECT_NOT_VERIFIED' }),
      },
    )
  })
})

describe('the daily trial worker cannot undo an operator activation', () => {
  // TrialExpirationWorker.getExpiredTrials selects exactly:
  //   is_trial = true, trial_used = false, trial_ends_at < now - grace,
  //   status in ('trial', 'active')
  // A reactivated trial row that still matched those four would be expired on
  // the next run — the account the operator just turned on goes off overnight.
  const trialWorkerWouldSelect = (row: Row, now = new Date()): boolean => {
    const trialEnd = Date.parse(String(row.trial_ends_at ?? ''))
    return (
      row.is_trial === true &&
      row.trial_used === false &&
      Number.isFinite(trialEnd) &&
      trialEnd < now.getTime() &&
      (row.status === 'active' || row.status === 'trial')
    )
  }

  beforeEach(() => {
    tables.clear()
  })

  it('reactivating an ended trial clears the trial flag in the same write', async () => {
    const { AdminService } = await import('../services/admin.service')
    const admin = new AdminService()

    const past = new Date(Date.now() - 40 * DAY).toISOString()
    seedSubscription({
      status: 'expired',
      is_trial: true,
      trial_used: false,
      trial_started_at: new Date(Date.now() - 54 * DAY).toISOString(),
      trial_ends_at: past,
      period_start: past,
      period_end: past,
    })
    expect(trialWorkerWouldSelect(rowsOf('subscriptions')[0]!)).toBe(false) // status expired

    await admin.updateSubscriptionStatus(actor, 'sub-1', 'active')

    const stored = rowsOf('subscriptions')[0]!
    expect(stored.status).toBe('active')
    expect(stored.is_trial).toBe(false)
    expect(stored.trial_used).toBe(true)
    // The trial dates stay as history, and the worker's predicate is now false.
    expect(stored.trial_ends_at).toBe(past)
    expect(trialWorkerWouldSelect(stored)).toBe(false)
  })

  it('renewing a trial converts it to a paid period', async () => {
    const { AdminService } = await import('../services/admin.service')
    const admin = new AdminService()

    const endsSoon = new Date(Date.now() + 2 * DAY).toISOString()
    seedSubscription({
      status: 'trial',
      is_trial: true,
      trial_used: false,
      trial_started_at: new Date(Date.now() - 12 * DAY).toISOString(),
      trial_ends_at: endsSoon,
    })

    await admin.renewSubscription(actor, 'sub-1')

    const stored = rowsOf('subscriptions')[0]!
    expect(stored.is_trial).toBe(false)
    expect(stored.trial_used).toBe(true)
    expect(trialWorkerWouldSelect(stored, new Date(Date.now() + 30 * DAY))).toBe(false)
  })
})
