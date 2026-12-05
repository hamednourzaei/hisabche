// ============================================
// backend/src/__tests__/plan-limits-invalidation.test.ts
//
// The cache half of «پلن عوض شد ولی اثر نکرد» — runnable without Postgres.
//
// `effectiveLimits()` keys its answer by PLAN and workspace:
//   plan-limits:<plan>:<workspaceId>
// so a plan change alone cannot serve a stale ceiling (the new plan has no
// cached entry). The two ways the operator still saw the old plan were:
//
//   1. The entitlement views (`limits:<uid>`, `feature_flags:<uid>`) cached for
//      300 s — `BillingService.invalidateCache` now drops them through
//      utils/entitlement-cache, the leaf module both services can import.
//   2. A plan-limit flush written as a SUBSTRING pattern would either miss
//      sibling keys or wipe other tenants. `invalidatePlanLimits(workspaceId)`
//      must clear that workspace's family and leave every other key alone.
//
// Assertion 2 is a real assertion about the pattern: the cache service is the
// production one (in-memory fallback here), not a hand-written stub.
// ============================================

import { afterEach, describe, expect, it } from 'vitest'
import { cacheService } from '../services/cache.service'
import { invalidatePlanLimits } from '../services/plan-limits.service'
import { invalidateEntitlementCache } from '../utils/entitlement-cache'

const WS1 = '11111111-1111-1111-1111-111111111111'
const WS2 = '22222222-2222-2222-2222-222222222222'
const OWNER = '33333333-3333-3333-3333-333333333333'

const KEYS = [
  `plan-limits:free:${WS1}`,
  `plan-limits:pro:${WS1}`,
  `plan-limits:free:${WS2}`,
  `limits:${OWNER}`,
  `feature_flags:${OWNER}`,
  `entitlements:${OWNER}`,
  `subscription:${OWNER}`,
]

afterEach(async () => {
  for (const key of KEYS) await cacheService.del(key)
})

describe('invalidatePlanLimits', () => {
  it('clears every plan entry of ONE workspace and nothing else', async () => {
    for (const key of KEYS) await cacheService.set(key, { invoices: 50 }, 60)

    await invalidatePlanLimits(WS1)

    expect(await cacheService.get(`plan-limits:free:${WS1}`)).toBeNull()
    expect(await cacheService.get(`plan-limits:pro:${WS1}`)).toBeNull()
    // Another tenant keeps its resolution.
    expect(await cacheService.get(`plan-limits:free:${WS2}`)).not.toBeNull()
    // Other families are not plan-limits keys.
    expect(await cacheService.get(`limits:${OWNER}`)).not.toBeNull()
    expect(await cacheService.get(`subscription:${OWNER}`)).not.toBeNull()
  })

  it('without a workspace clears the whole plan-limits family only', async () => {
    for (const key of KEYS) await cacheService.set(key, { invoices: 50 }, 60)

    await invalidatePlanLimits()

    expect(await cacheService.get(`plan-limits:free:${WS1}`)).toBeNull()
    expect(await cacheService.get(`plan-limits:free:${WS2}`)).toBeNull()
    expect(await cacheService.get(`limits:${OWNER}`)).not.toBeNull()
  })
})

describe('invalidateEntitlementCache', () => {
  it('drops the three views a plan change invalidates, for one user', async () => {
    for (const key of KEYS) await cacheService.set(key, { invoices: 50 }, 60)

    await invalidateEntitlementCache(OWNER)

    expect(await cacheService.get(`limits:${OWNER}`)).toBeNull()
    expect(await cacheService.get(`feature_flags:${OWNER}`)).toBeNull()
    expect(await cacheService.get(`entitlements:${OWNER}`)).toBeNull()
    // The raw subscription cache and the plan-limit family belong to the
    // subscription writer, not to this helper; it must not become a wide flush.
    expect(await cacheService.get(`subscription:${OWNER}`)).not.toBeNull()
    expect(await cacheService.get(`plan-limits:free:${WS1}`)).not.toBeNull()
  })
})
