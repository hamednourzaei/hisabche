// ============================================
// backend/src/services/plan-limit-defaults.ts
//
// ⚠️ THE ONE PLACE A PLAN'S BUILT-IN LIMITS ARE WRITTEN DOWN — and a leaf:
// it imports nothing, so billing.service, ai-quota.service and
// plan-limits.service can all read it without a module cycle.
//
// Limits:
//   - FREE (and legacy free): 50 lifetime invoices, 1 user, 20 AI/mo
//   - OFFLINE: null invoices lifetime, null daily, 1 user, 0 AI
//   - ONLINE_500: null invoices lifetime, 500 daily, 20 users, 500 AI/mo
//   - ONLINE_1000: null invoices lifetime, 1000 daily, 20 users, 1000 AI/mo
//   - ONLINE_1500: null invoices lifetime, 1500 daily, 20 users, 1500 AI/mo
//
// `null` = unlimited. A number is a hard ceiling; 0 is a real «none».
// ============================================

export type LimitedPlan =
  'FREE' | 'OFFLINE' | 'ONLINE_500' | 'ONLINE_1000' | 'ONLINE_1500' | 'free' | 'pro' | 'enterprise'

export interface PlanLimitValues {
  /** Invoices a workspace may create (in total lifetime). */
  invoices: number | null
  /** Invoices a workspace may create per local day. */
  invoicesDaily: number | null
  /** Members (logins) a workspace may have — «کارمندها» on the admin page. */
  users: number | null
  /** AI questions per calendar month. */
  aiMonthly: number | null
  /** Public Experience access mode: 0 = disabled, 1 = enabled, 2 = enterprise only. */
  publicLinksEnabled: number | null
  /** Maximum total public links a workspace may create (`null` = unlimited). */
  publicLinks: number | null
}

export const LIMIT_KEYS = [
  'invoices',
  'invoicesDaily',
  'users',
  'aiMonthly',
  'publicLinksEnabled',
  'publicLinks',
] as const satisfies readonly (keyof PlanLimitValues)[]

/**
 * People who may be signed in to one online subscription — the owner's decision
 * (31 Oct 2026). A default, not a wall: the platform admin changes it per plan
 * (plan_limit_settings) or per workspace (workspace_limit_overrides) from the
 * admin panel; `null` there means unlimited.
 */
export const ONLINE_DEFAULT_USERS = 20

export const PLAN_LIMIT_DEFAULTS: Record<LimitedPlan, PlanLimitValues> = {
  FREE: {
    invoices: 50,
    invoicesDaily: null,
    users: 1,
    aiMonthly: 20,
    publicLinksEnabled: 1,
    publicLinks: 5,
  },
  OFFLINE: {
    invoices: null,
    invoicesDaily: null,
    users: 1,
    aiMonthly: 0,
    publicLinksEnabled: 0,
    publicLinks: 0,
  },
  ONLINE_500: {
    invoices: null,
    invoicesDaily: 500,
    users: ONLINE_DEFAULT_USERS,
    aiMonthly: 500,
    publicLinksEnabled: 1,
    publicLinks: 10,
  },
  ONLINE_1000: {
    invoices: null,
    invoicesDaily: 1000,
    users: ONLINE_DEFAULT_USERS,
    aiMonthly: 1000,
    publicLinksEnabled: 1,
    publicLinks: 25,
  },
  ONLINE_1500: {
    invoices: null,
    invoicesDaily: 1500,
    users: ONLINE_DEFAULT_USERS,
    aiMonthly: 1500,
    publicLinksEnabled: 1,
    publicLinks: 100,
  },
  // Legacy aliases
  free: {
    invoices: 50,
    invoicesDaily: null,
    users: 1,
    aiMonthly: 20,
    publicLinksEnabled: 1,
    publicLinks: 5,
  },
  pro: {
    invoices: null,
    invoicesDaily: null,
    users: null,
    aiMonthly: 500,
    publicLinksEnabled: 1,
    publicLinks: 25,
  },
  enterprise: {
    invoices: null,
    invoicesDaily: null,
    users: null,
    aiMonthly: 5000,
    publicLinksEnabled: 1,
    publicLinks: null,
  },
}

export function defaultsFor(plan: string): PlanLimitValues {
  const normalized = plan in PLAN_LIMIT_DEFAULTS ? (plan as LimitedPlan) : 'FREE'
  return PLAN_LIMIT_DEFAULTS[normalized]
}
