// ============================================
// backend/src/middleware/tenant-budget.middleware.ts
//
// Per-workspace budget for HEAVY work (owner, 5 Dec 2026 — Part C step 3:
// «one tenant's reports must not slow everyone's sales»).
//
// The global limiter (index.ts) buckets per credential/IP and gives every route
// the same budget, so a burst of reports, exports or imports from one business
// spends the same allowance as its sales. This adds a second budget, PER
// WORKSPACE, on the heavy class only. Sales, payments and the rest (the core
// class) are never counted here: a heavy burst is refused before it can crowd
// out the writes a cashier is waiting on — priority by refusal, inside the one
// Fastify server, no extra service.
//
// ⚠️ KEYED BY THE VERIFIED WORKSPACE. The guard is appended to the END of each
// heavy route's preHandler list (onRoute), so it runs after authenticate and
// requireWorkspaceContext have proven membership. A bucket keyed by the raw
// header before auth would let anyone exhaust another business's budget.
//
// ⚠️ Same store and fail-open rule as the admin limiter: Redis when shared, a
// local window otherwise (tightened by the instance count); a store error lets
// the request through; a refusal is always a 429.
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest, RouteOptions } from 'fastify'

import { RATE_LIMIT_INSTANCE_COUNT } from '../utils/shared-rate-limit-store'
import {
  LocalWindowStore,
  redisStore,
  type AdminRateLimitStore,
} from './admin-rate-limit.middleware'

export const HEAVY_TENANT_LIMIT_PER_MINUTE = 120
export const HEAVY_TENANT_WINDOW_MS = 60_000

const HEAVY_AREAS =
  /\/(analytics|custom-reports|report-dashboards|migrations|cloud-migration)(\/|$)/
const HEAVY_WORDS = /\/[a-z-]*(report|export|import|backup)[a-z-]*(\/|$)/

/** Is this route in the heavy class? Admin routes have their own limiter. */
export function isHeavyRoute(url: string): boolean {
  if (url.startsWith('/api/admin')) return false
  if (/\/reports-to(\/|$)/.test(url)) return false
  return HEAVY_AREAS.test(url) || HEAVY_WORDS.test(url)
}

export interface TenantBudgetOptions {
  limit?: number
  windowMs?: number
  store?: AdminRateLimitStore
  now?: () => number
}

export function createTenantBudgetGuard(options: TenantBudgetOptions = {}) {
  const shared = options.store ?? redisStore
  const local = new LocalWindowStore(options.now ?? Date.now)
  const windowMs = options.windowMs ?? HEAVY_TENANT_WINDOW_MS
  const configured = options.limit ?? HEAVY_TENANT_LIMIT_PER_MINUTE
  const localLimit = Math.max(1, Math.ceil(configured / RATE_LIMIT_INSTANCE_COUNT))

  const guard = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const workspaceId = (request as { tenancy?: { workspaceId?: string } }).tenancy?.workspaceId
    // No verified workspace (a public or account-level route): nothing to key on.
    if (!workspaceId) return
    const key = `rate-limit:tenant-heavy:${workspaceId}`
    let limit = configured
    let result: { current: number; ttl: number } | null
    try {
      result = await shared.hit(key, windowMs)
    } catch {
      result = null
    }
    if (result === null) {
      limit = localLimit
      result = await local.hit(key, windowMs)
    }
    if (result.current > limit) {
      const retryAfter = Math.max(1, Math.ceil(result.ttl / 1000))
      await reply.code(429).header('Retry-After', String(retryAfter)).send({
        statusCode: 429,
        code: 'TENANT_HEAVY_RATE_LIMITED',
        error: 'Too many reports or exports',
        message: 'This business ran many reports or exports this minute. Try again shortly.',
        retryAfter,
        limit,
      })
    }
  }
  const withReset = guard as typeof guard & { resetForTesting(): void }
  withReset.resetForTesting = () => local.clear()
  return withReset
}

export const tenantBudgetGuard = createTenantBudgetGuard()

/**
 * Append the guard to every heavy route declared AFTER this call. Register it
 * before the routes (index.ts does, next to the global limiter).
 */
export function registerTenantBudget(
  server: FastifyInstance,
  guard: ReturnType<typeof createTenantBudgetGuard> = tenantBudgetGuard,
): void {
  server.addHook('onRoute', (route: RouteOptions) => {
    if (!isHeavyRoute(route.url)) return
    const existing = route.preHandler
    const list = existing === undefined ? [] : Array.isArray(existing) ? [...existing] : [existing]
    route.preHandler = [...list, guard] as NonNullable<RouteOptions['preHandler']>
  })
}
