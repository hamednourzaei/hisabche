// ============================================
// backend/src/utils/entitlement-cache.ts
//
// The cache keys of `EntitlementService`, and the ONE function that drops them.
//
// Why a leaf module: `entitlement.service` imports `BillingService`, so
// `billing.service` may not import it back. Yet a plan change has to clear these
// keys from the billing side as well — otherwise `limits:<uid>` and
// `feature_flags:<uid>` keep answering with the old plan's ceiling for their
// 300 s TTL and the operator reports «upgrade succeeded but the plan did not
// apply». Both services import this file; neither imports the other twice.
// ============================================

import { memoryCache } from './pagination'

export const entitlementCacheKeys = {
  entitlements: (userId: string) => `entitlements:${userId}`,
  featureFlags: (userId: string) => `feature_flags:${userId}`,
  limits: (userId: string) => `limits:${userId}`,
} as const

/** Drop every cached entitlement view of one user (plan/status/renewal change). */
export async function invalidateEntitlementCache(userId: string): Promise<void> {
  await memoryCache.invalidate(entitlementCacheKeys.entitlements(userId))
  await memoryCache.invalidate(entitlementCacheKeys.featureFlags(userId))
  await memoryCache.invalidate(entitlementCacheKeys.limits(userId))
}
