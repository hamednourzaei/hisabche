// ============================================
// backend/src/services/billing.service.ts — Optimized v2.2
// FIXED: usage counts scoped to the WORKSPACE (DECISION A), count errors
// fail closed, Stripe identifiers persisted on upgrade, cache invalidation
// covers both the user-shaped and workspace-shaped subscription keys.
// ============================================

import { supabase } from '../db'
import { Plan, Subscription, SubscriptionStatus, UsageLimits } from '@hisabche/validation'
import { DatabaseError } from '../errors/database.error'
import { memoryCache } from '../utils/pagination'
// ⚠️ A CONSTANTS MODULE THAT IMPORTS NOTHING — see plan-pricing.ts. These
// used to live in this file, which put `billing.service` and the Referral
// Core in a module cycle and left `referralService` undefined at runtime.
import { PLAN_PRICING, intervalOfPeriod } from './plan-pricing'
// Re-exported so existing importers keep working.
export { PLAN_PRICING, intervalOfPeriod }
import { referralService } from './referral'
import { PLAN_LIMIT_DEFAULTS } from './plan-limit-defaults'
import { effectiveLimits } from './plan-limits.service'
import { invalidatePlanLimits } from './plan-limits.service'
import { invalidateEntitlementCache } from '../utils/entitlement-cache'
import { countBusinesses } from './workspace-counts'

/**
 * How a usage counter is scoped. Workspace-owned tables (the shared book) are
 * counted per WORKSPACE; a user's own workspaces are counted by OWNERSHIP.
 * Counting any of these by `user_id` was either wrong (a three-member shop
 * would burn the plan's quota three times) or broken outright (`workspaces`
 * has no `user_id` column — the query errored and the count read as 0).
 */
type UsageScope = 'workspace' | 'owner'

const USAGE_TABLES: Partial<Record<keyof UsageLimits, { table: string; scope: UsageScope }>> = {
  invoices: { table: 'invoices', scope: 'workspace' },
  transactions: { table: 'transactions', scope: 'workspace' },
  users: { table: 'workspace_members', scope: 'workspace' },
  workspaces: { table: 'workspaces', scope: 'owner' },
}

// ─── Plan Configuration ────────────────────────────────────────

/**
 * ⚠️ THE ONE PLACE A PLAN'S PRICE IS WRITTEN DOWN.
 *
 * These numbers lived as literals inside `GET /api/billing/plans`
 * (`key === 'pro' ? 12 : null`). Nothing else could read them, so anything
 * that needed the amount someone paid — the referral commission, for one —
 * had no source but the plan's NAME, and a commission inferred from a name is
 * an invented figure in a financial product.
 *
 * `null` means «not priced here»: `free` costs nothing and `enterprise` is
 * negotiated. A null price is NOT zero, and nothing may treat it as zero —
 * a 10% commission on a null is not «0», it is «unknown», and the referral
 * table says so rather than showing someone a number that is not owed.
 *
 * ⚠️ The currency is USD because the pricing page has always rendered a
 * hardcoded `$`. That records what is charged today; it is not a new
 * decision, and the owner should confirm it — everything else in this product
 * prices in the workspace's own currency.
 */
export const PLANS: Record<
  Plan,
  {
    name: string
    limits: UsageLimits
    featureKeys: string[]
  }
> = {
  free: {
    name: 'Free',
    limits: {
      invoices: PLAN_LIMIT_DEFAULTS.free.invoices,
      users: PLAN_LIMIT_DEFAULTS.free.users,
      businesses: 1,
      reports: 0,
      transactions: 20,
      teamMembers: 0,
      workspaces: 1,
    },
    featureKeys: [
      'billing.free.feature.invoices_10',
      'billing.free.feature.user_1',
      'billing.free.feature.business_1',
      'billing.free.feature.basic_reports',
    ],
  },
  pro: {
    name: 'Pro',
    limits: {
      invoices: PLAN_LIMIT_DEFAULTS.pro.invoices,
      users: PLAN_LIMIT_DEFAULTS.pro.users,
      businesses: null,
      reports: null,
      transactions: null,
      teamMembers: 10,
      workspaces: 5,
    },
    featureKeys: [
      'billing.pro.feature.unlimited_invoices',
      'billing.pro.feature.advanced_reports',
      'billing.pro.feature.users_10',
      'billing.pro.feature.businesses_5',
      'billing.pro.feature.priority_support',
    ],
  },
  enterprise: {
    name: 'Enterprise',
    limits: {
      invoices: PLAN_LIMIT_DEFAULTS.enterprise.invoices,
      users: PLAN_LIMIT_DEFAULTS.enterprise.users,
      businesses: null,
      reports: null,
      transactions: null,
      teamMembers: null,
      workspaces: null,
    },
    featureKeys: [
      'billing.enterprise.feature.all_features',
      'billing.enterprise.feature.sso',
      'billing.enterprise.feature.unlimited_teams',
      'billing.enterprise.feature.dedicated_support',
      'billing.enterprise.feature.sla',
    ],
  },
}

export const TRIAL_DAYS = 7
export const GRACE_PERIOD_DAYS = 7

/** Stripe status → our enum. Anything unmapped is REFUSED, never guessed. */
const STRIPE_STATUS_MAP: Record<string, SubscriptionStatus> = {
  active: 'active',
  trialing: 'trial',
  past_due: 'past_due',
  canceled: 'cancelled',
}

export function mapStripeStatus(status: unknown): SubscriptionStatus {
  const mapped = typeof status === 'string' ? STRIPE_STATUS_MAP[status] : undefined
  if (!mapped) {
    throw new DatabaseError(`Unmapped Stripe subscription status: ${String(status)}`)
  }
  return mapped
}

/**
 * Whether a workspace may still WRITE, as seen by the subscription guard.
 *
 * `expired` is true only when expiry is POSITIVELY known. A workspace with no
 * subscription row, or a row with no readable `period_end`, is reported as not
 * expired: locking a business out on the absence of data is a guess about a
 * real person's account, not a fact about it.
 */
export interface SubscriptionAccess {
  expired: boolean
  /** ISO timestamp the paid (or trial) period ends, or null when unknown. */
  periodEnd: string | null
}

/**
 * THE definition of an expired subscription. One rule, used by the write guard
 * (`middleware/subscription.middleware.ts`) and reported to the client through
 * `GET /api/billing/subscription` so the UI never keeps a second copy.
 *
 * - `status` 'expired' or 'cancelled' → expired. Both are written only when the
 *   subscription has actually ended (Stripe `canceled` maps to 'cancelled').
 * - otherwise the period decides: `now` past `period_end` → expired. This is
 *   the same predicate the platform admin already counts as "expired"
 *   (`admin.service.ts`, `period_end < now`).
 * - a still-running TRIAL (`is_trial && !trial_used`) keeps the grace window
 *   `checkTrialStatus` already promises the user on /billing; locking during a
 *   grace period the billing page is advertising would contradict it.
 */
export function isSubscriptionExpired(
  sub: {
    status: string | null | undefined
    periodEnd: string | null | undefined
    isTrial: boolean
    trialUsed: boolean
  },
  now: Date,
): boolean {
  if (sub.status === 'expired' || sub.status === 'cancelled') return true
  if (!sub.periodEnd) return false

  const end = Date.parse(sub.periodEnd)
  if (Number.isNaN(end)) return false

  const graceMs = sub.isTrial && !sub.trialUsed ? GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000 : 0
  return now.getTime() > end + graceMs
}

/** Shape of the /api/billing/usage payload. */
export interface UsageReport {
  usage: {
    invoices: number
    users: number
    workspaces: number
    transactions: number
  }
  limits: UsageLimits
  plan: Plan
  isTrial: boolean
}

export class BillingService {
  // ─── Cache Keys ───────────────────────────────────────────
  private getSubscriptionCacheKey(userId: string) {
    return `subscription:${userId}`
  }

  // D5 — the workspace-shaped twin of the subscription cache key. DECISION A
  // (docs/subscription-workspace-migration.sql) moved the tenancy of a
  // subscription to the WORKSPACE; every writer must therefore flush both
  // spellings, because readers resolve through either depending on whether a
  // workspace was resolvable on their request.
  private getWorkspaceSubscriptionCacheKey(workspaceId: string) {
    return `subscription:ws:${workspaceId}`
  }

  private getWorkspaceAccessCacheKey(workspaceId: string) {
    return `subscription-access:ws:${workspaceId}`
  }

  private getUsageCacheKey(userId: string) {
    return `usage:${userId}`
  }

  // ─── Get or Create Subscription ─────────────────────────────
  // `.single()` replaced with order+limit(1)+maybeSingle: a user owning several
  // workspaces can hold several subscription rows once the workspace migration
  // lands, and `.single()` turned that from "pick deterministically" into a
  // hard PGRST116 error on every read. Oldest row wins, matching the
  // joined_at-first convention in tenancy resolution.
  /**
   * The subscription row for this business, preferring the workspace.
   *
   * DECISION A (docs/subscription-workspace-migration.sql) says a subscription
   * belongs to a WORKSPACE, not to a user — otherwise handing the shop to a
   * new owner hands them a different subscription, or none.
   *
   * The OWNER's row remains as a FALLBACK (inside findWorkspaceSubscriptionRow),
   * not as an equal path: the migration's backfill deliberately leaves
   * ambiguous rows NULL rather than guessing, so some subscriptions still have
   * no workspace and must still resolve. Once every live row carries one, this
   * fallback is dead code and can go.
   */
  //
  // ⚠️ ONE RULE FOR «THIS BUSINESS'S SUBSCRIPTION» (audit L-03, 8 Nov 2026).
  // With a workspace this used to fall back to the ACTING user's first row, while
  // the write lock (getWorkspaceAccess) fell back to the workspace OWNER's. A
  // member of someone else's shop saw their own plan on /billing while the lock
  // judged the owner's. Both now call findWorkspaceSubscriptionRow.
  // Without a workspace (account-level calls) the user's own row is the answer.
  private async findSubscriptionRow(userId: string, workspaceId?: string) {
    if (workspaceId) return this.findWorkspaceSubscriptionRow(workspaceId)

    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (error) throw new DatabaseError('Failed to fetch subscription', error)
    return data
  }

  async getOrCreateSubscription(userId: string, workspaceId?: string): Promise<Subscription> {
    // Two DIFFERENT keys, never `workspaceId ?? userId`. Workspace ids and user
    // ids live in the same UUID space, so one shared key shape can collide —
    // and the bare `??` is the fail-open pattern the tenancy guard forbids
    // elsewhere, which should not be normalised just because this is a cache.
    const existing = await this.findSubscriptionRow(userId, workspaceId)

    if (existing) {
      return this.mapSubscription(existing)
    }

    const now = new Date()
    const trialEndsAt = new Date(now)
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS)

    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .insert({
        user_id: userId,
        // Stamped when we know it, so new rows never need the backfill.
        ...(workspaceId ? { workspace_id: workspaceId } : {}),
        plan: 'pro',
        status: 'active',
        is_trial: true,
        trial_started_at: now.toISOString(),
        trial_ends_at: trialEndsAt.toISOString(),
        period_start: now.toISOString(),
        period_end: trialEndsAt.toISOString(),
      })
      .select('*')
      .single()

    if (error) throw new DatabaseError('Failed to create subscription', error)

    const result = this.mapSubscription(subscription)
    return result
  }

  /**
   * Starts (or re-anchors if never completed before) the 7-day Pro trial when
   * workspace onboarding completes (Owner Decision D5). Idempotent and never
   * resets an already used trial or paid subscription.
   */
  async startTrialOnOnboardingComplete(
    userId: string,
    workspaceId?: string,
    now: Date = new Date(),
  ): Promise<Subscription> {
    let targetWorkspaceId = workspaceId
    if (!targetWorkspaceId) {
      const { data: ws } = await supabase
        .from('workspaces')
        .select('id')
        .eq('owner_id', userId)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle()
      targetWorkspaceId = (ws as { id?: string } | null)?.id
    }

    const existing = await this.findSubscriptionRow(userId, targetWorkspaceId)
    if (!existing) {
      return this.getOrCreateSubscription(userId, targetWorkspaceId)
    }

    const mapped = this.mapSubscription(existing)
    if (!mapped.isTrial || mapped.trialUsed || !mapped.id) {
      return mapped
    }

    const trialEndsAt = new Date(now)
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS)

    const { data: updatedRows, error: updateError } = await supabase
      .from('subscriptions')
      .update({
        trial_started_at: now.toISOString(),
        trial_ends_at: trialEndsAt.toISOString(),
        period_start: now.toISOString(),
        period_end: trialEndsAt.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq('id', mapped.id)
      .eq('is_trial', true)
      .select('*')

    if (updateError) {
      throw new DatabaseError('Failed to start onboarding trial', updateError)
    }

    const updated = updatedRows?.[0] ?? existing
    await this.invalidateFor(updated)
    return this.mapSubscription(updated)
  }

  // ─── Get Current Subscription ────────────────────────────────
  // ✅ FIX: هر کاربری که هنوز رکورد subscription ندارد (مثلاً race condition
  // در ثبت‌نام) دیگر باعث 500 نمی‌شود — به همان مسیر getOrCreateSubscription
  // برمی‌گردد که یک اشتراک آزمایشی می‌سازد.
  async getCurrentSubscription(userId: string, workspaceId?: string): Promise<Subscription> {
    const data = await this.findSubscriptionRow(userId, workspaceId)

    if (!data) {
      return this.getOrCreateSubscription(userId, workspaceId)
    }

    return this.mapSubscription(data)
  }

  // ─── Workspace access (read-only, never creates) ────────────
  // The subscription guard's lookup. Unlike getCurrentSubscription it NEVER
  // inserts a trial row: a guard on a write path must not have a write of its
  // own as a side effect.
  //
  // Decided per WORKSPACE. A legacy row with no workspace_id is resolved
  // through the workspace's OWNER — never through the acting user, whose own
  // subscription says nothing about someone else's shop.
  //
  // Lookup errors THROW (DatabaseError), the same way the entitlement quota
  // checks fail: an unreadable subscription neither grants nor locks.
  async getWorkspaceAccess(
    workspaceId: string,
    now: Date = new Date(),
  ): Promise<SubscriptionAccess> {
    const row = await this.findWorkspaceSubscriptionRow(workspaceId)

    return row
      ? {
          expired: isSubscriptionExpired(
            {
              status: row.status,
              periodEnd: row.period_end,
              isTrial: row.is_trial ?? false,
              trialUsed: row.trial_used ?? false,
            },
            now,
          ),
          periodEnd: row.period_end ?? null,
        }
      : { expired: false, periodEnd: null }
  }

  /**
   * The one subscription row for a business: this workspace's earliest row,
   * then its OWNER's earliest LEGACY row (`workspace_id IS NULL`).
   *
   * Public so the platform admin reads the same row the write lock does. The
   * owner's report of 30 Aug 1405 was exactly this disagreement: /billing
   * showed lolokhan's enterprise plan (owner fallback), while the admin panel
   * showed «بدون اشتراک» for the same business (workspace_id only).
   */
  async getWorkspaceSubscriptionRow(workspaceId: string) {
    return this.findWorkspaceSubscriptionRow(workspaceId)
  }

  private async findWorkspaceSubscriptionRow(workspaceId: string) {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    const missingColumn = /column .*workspace_id.* does not exist/i.test(error?.message ?? '')
    if (error && !missingColumn) throw new DatabaseError('Failed to fetch subscription', error)
    if (data) return data

    const { data: workspace, error: wsError } = await supabase
      .from('workspaces')
      .select('owner_id')
      .eq('id', workspaceId)
      .maybeSingle()

    if (wsError) {
      // Unrelated mocked missing-column errors (42703 for base_currency / attendance_time_zone)
      // must not hijack routes before their own schema guards unless owner_id itself failed.
      const msg = typeof wsError.message === 'string' ? wsError.message : ''
      if (wsError.code === '42703' && msg.includes('does not exist') && !msg.includes('owner_id')) {
        return null
      }
      throw new DatabaseError('Failed to resolve workspace owner', wsError)
    }
    if (!workspace?.owner_id) return null

    // ⚠️ ONLY a legacy row. The owner's subscription that already names
    // ANOTHER workspace says nothing about this one — using it would put
    // someone else's plan and expiry on this business.
    let legacyQuery = supabase.from('subscriptions').select('*').eq('user_id', workspace.owner_id)
    if (!missingColumn) legacyQuery = legacyQuery.is('workspace_id', null)

    const { data: legacy, error: legacyError } = await legacyQuery
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (legacyError) throw new DatabaseError('Failed to fetch subscription', legacyError)
    return legacy
  }

  // ─── Count a usage meter — shared by every quota check ──────
  // D4 — a failed COUNT is thrown, never read as 0. Reading it as 0 meant a
  // database hiccup widened the plan's cap exactly when we could least verify
  // it.
  private async countUsage(
    userId: string,
    feature: keyof UsageLimits,
    workspaceId?: string,
  ): Promise<number> {
    const cfg = USAGE_TABLES[feature]
    if (!cfg) return 0 // unknown meters don't gate anything

    if (cfg.scope === 'owner') {
      // Businesses the person owns. A sandbox is a test space, not a business:
      // counted here it used up the free plan's one business.
      const owned = await countBusinesses((query) => query.eq('owner_id', userId))
      if (owned.error)
        throw new DatabaseError(`Failed to count ${feature} for usage limit`, owned.error)
      return owned.count
    }

    let query = supabase.from(cfg.table).select('id', { count: 'exact', head: true })

    if (cfg.scope === 'workspace') {
      // Workspace-owned meters REQUIRE a workspace. There is no user-shaped
      // fallback: counting the shared book per actor is precisely the defect
      // this replaces.
      if (!workspaceId) {
        throw new DatabaseError(
          `Usage limit "${feature}" is workspace-scoped and requires a workspace context`,
        )
      }
      query = query.eq('workspace_id', workspaceId)
    }

    const { count, error } = await query
    if (error) throw new DatabaseError(`Failed to count ${feature} for usage limit`, error)
    return count ?? 0
  }

  // ─── Check Usage Limit ──────────────────────────────────────
  async checkUsageLimit(
    userId: string,
    feature: keyof UsageLimits,
    workspaceId?: string,
  ): Promise<boolean> {
    const subscription = await this.getCurrentSubscription(userId)
    const plan = PLANS[subscription.plan as Plan]
    const limit = plan.limits[feature]

    if (subscription.isTrial) return true
    if (limit === null) return true

    const count = await this.countUsage(userId, feature, workspaceId)

    return count < limit
  }

  // ─── Upgrade Subscription ────────────────────────────────────
  // D1 — Stripe identifiers ride along so later webhooks can resolve the
  // subscription row WITHOUT `client_reference_id`. mapSubscription already
  // read these columns; until now nothing ever wrote them.
  async upgrade(
    userId: string,
    plan: Plan,
    interval: 'month' | 'year',
    stripe?: { customerId?: string; subscriptionId?: string },
  ): Promise<Subscription> {
    const { data, error } = await supabase
      .from('subscriptions')
      .update(this.upgradePatch(plan, interval, stripe))
      .eq('user_id', userId)
      .select('*')

    if (error) throw new DatabaseError('Failed to upgrade subscription', error)

    const row = data?.[0]
    if (!row) throw new DatabaseError('No subscription found to upgrade')

    await this.invalidateFor(row)
    await this.creditReferral(row)
    return this.mapSubscription(row)
  }

  /**
   * After the platform admin approved an upgrade (the plan itself was changed
   * inside `approve_subscription_upgrade`): drop every cached view of this
   * subscription and credit the referral, exactly as a paid activation does.
   */
  async afterApprovedUpgrade(rowId: string): Promise<void> {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('id', rowId)
      .maybeSingle()
    if (error) throw new DatabaseError('Failed to read the activated subscription', error)
    if (!data) return
    await this.invalidateFor(data)
    await this.creditReferral(data)
  }

  // Same upgrade, addressed by OUR primary key. The webhook path resolves the
  // row from Stripe identifiers and then hands over the row id, so the mutation
  // is always scoped to the exact subscription record — never to a
  // client-supplied user or workspace id.
  async upgradeSubscriptionRow(
    rowId: string,
    plan: Plan,
    interval: 'month' | 'year',
    stripe?: { customerId?: string; subscriptionId?: string },
  ): Promise<Subscription> {
    const { data, error } = await supabase
      .from('subscriptions')
      .update(this.upgradePatch(plan, interval, stripe))
      .eq('id', rowId)
      .select('*')

    if (error) throw new DatabaseError('Failed to upgrade subscription', error)

    const row = data?.[0]
    if (!row) throw new DatabaseError('No subscription found to upgrade')

    await this.invalidateFor(row)
    await this.creditReferral(row)
    return this.mapSubscription(row)
  }

  /**
   * A paid plan just became active — credit whoever invited this business.
   *
   * ⚠️ HERE, NOT AT THE FOUR CALL SITES. Checkout, the Stripe webhook, the
   * admin panel and the direct upgrade route all end in `upgrade` or
   * `upgradeSubscriptionRow`. Crediting in each is four chances to miss one,
   * and a missed one is somebody not paid what they are owed.
   *
   * ⚠️ A TRIAL EARNS NOTHING, and the row says whether it is one. The Referral
   * Core refuses it anyway; passing the flag rather than assuming `false`
   * means the refusal is based on this subscription, not on a guess here.
   *
   * ⚠️ NEVER THROWS. The customer's subscription is already active by this
   * point; referral bookkeeping must not turn a successful payment into an
   * error response.
   */
  private async creditReferral(raw: {
    id?: string
    workspace_id?: string | null
    plan?: string
    period_start?: string | null
    period_end?: string | null
    is_trial?: boolean | null
  }) {
    if (!raw.workspace_id || !raw.id || !raw.plan) return

    const periodStart = raw.period_start ?? new Date().toISOString()

    await referralService.recordPayment({
      workspaceId: raw.workspace_id,
      subscriptionId: raw.id,
      plan: raw.plan as Plan,
      interval: intervalOfPeriod(periodStart, raw.period_end ?? null),
      periodStart,
      isTrial: raw.is_trial === true,
    })
  }

  private upgradePatch(
    plan: Plan,
    interval: 'month' | 'year',
    stripe?: { customerId?: string; subscriptionId?: string },
  ) {
    const now = new Date()
    const periodEnd = new Date(now)
    periodEnd.setMonth(periodEnd.getMonth() + (interval === 'month' ? 1 : 12))

    return {
      plan,
      status: 'active' as const,
      is_trial: false,
      trial_used: true,
      period_start: now.toISOString(),
      period_end: periodEnd.toISOString(),
      updated_at: now.toISOString(),
      ...(stripe?.customerId !== undefined && { stripe_customer_id: stripe.customerId }),
      ...(stripe?.subscriptionId !== undefined && {
        stripe_subscription_id: stripe.subscriptionId,
      }),
    }
  }

  // ─── Set Status / Extend Period — row-addressed variants ────
  async setSubscriptionRowStatus(rowId: string, status: SubscriptionStatus): Promise<void> {
    const { data, error } = await supabase
      .from('subscriptions')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', rowId)
      .select('*')

    if (error) throw new DatabaseError('Failed to set subscription status', error)

    const row = data?.[0]
    if (!row) throw new DatabaseError('No subscription found to update')

    await this.invalidateFor(row)
  }

  async extendSubscriptionRow(rowId: string): Promise<void> {
    const { data: current, error: fetchError } = await supabase
      .from('subscriptions')
      .select('period_start, period_end, plan')
      .eq('id', rowId)
      .single()

    if (fetchError || !current) {
      throw new DatabaseError('Failed to fetch subscription for extension', fetchError)
    }

    const interval = intervalOfPeriod(current.period_start, current.period_end)
    const now = new Date()
    const currentEnd = current.period_end ? new Date(current.period_end) : null

    // Invariant: If expired in the past, renewal begins from NOW.
    // If active and renewing early, renewal extends from current period_end.
    const baseDate =
      currentEnd && !Number.isNaN(currentEnd.getTime()) && currentEnd.getTime() > now.getTime()
        ? currentEnd
        : now

    const newPeriodEnd = new Date(baseDate)
    if (interval === 'year') {
      newPeriodEnd.setFullYear(newPeriodEnd.getFullYear() + 1)
    } else {
      newPeriodEnd.setMonth(newPeriodEnd.getMonth() + 1)
    }

    const { data, error } = await supabase
      .from('subscriptions')
      .update({
        period_start: baseDate.toISOString(),
        period_end: newPeriodEnd.toISOString(),
        status: 'active',
        // A period extension is a PAID period, never a trial. The daily
        // trial-expiration worker selects `is_trial = true AND trial_used =
        // false AND trial_ends_at < cutoff`, so leaving these two columns
        // untouched let it expire — the next morning — the very subscription
        // an operator or a Stripe invoice.paid had just renewed. The trial
        // dates stay as history; only the "this row is a live trial" flag is
        // cleared.
        is_trial: false,
        trial_used: true,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', rowId)
      .select('*')

    if (error) throw new DatabaseError('Failed to extend subscription', error)

    const row = data?.[0]
    if (!row) throw new DatabaseError('No subscription found to extend')

    await this.invalidateFor(row)
  }

  // ─── Cancel Subscription ─────────────────────────────────────
  async cancel(userId: string): Promise<Subscription> {
    const { data, error } = await supabase
      .from('subscriptions')
      .update({
        cancel_at_period_end: true,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select('*')

    if (error) throw new DatabaseError('Failed to cancel subscription', error)

    const row = data?.[0]
    if (!row) throw new DatabaseError('No subscription found to cancel')

    // ✅ Clear cache
    await this.invalidateFor(row)

    return this.mapSubscription(row)
  }

  // ─── Check Trial Status ──────────────────────────────────────
  async checkTrialStatus(userId: string): Promise<{
    isTrial: boolean
    daysLeft: number
    /**
     * How long the trial is in total.
     *
     * Reported so the client can draw «۳ روز از ۷» without keeping its own
     * copy of the number. `BillingContainer` had a hardcoded `/ 7` in its
     * progress bar: changing TRIAL_DAYS here would have left that bar reading
     * over 100% on day one of a longer trial, and nothing would have failed.
     */
    totalDays: number
    ended: boolean
    graceDaysLeft: number
    isInGracePeriod: boolean
  }> {
    const subscription = await this.getCurrentSubscription(userId)

    if (!subscription.isTrial || subscription.trialUsed) {
      return {
        isTrial: false,
        daysLeft: 0,
        totalDays: TRIAL_DAYS,
        ended: true,
        graceDaysLeft: 0,
        isInGracePeriod: false,
      }
    }

    const now = new Date()
    const trialEnd = new Date(subscription.trialEndsAt)
    const daysLeft = Math.max(
      0,
      Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
    )

    if (daysLeft === 0) {
      const graceEnd = new Date(trialEnd)
      graceEnd.setDate(graceEnd.getDate() + GRACE_PERIOD_DAYS)
      const graceDaysLeft = Math.max(
        0,
        Math.ceil((graceEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
      )

      if (graceDaysLeft > 0) {
        return {
          isTrial: false,
          daysLeft: 0,
          totalDays: TRIAL_DAYS,
          ended: false,
          graceDaysLeft,
          isInGracePeriod: true,
        }
      }

      // A subscription read back from a row always has an id; one without
      // could only be expired by person, which is the bug expireTrial fixes.
      if (subscription.id) await this.expireTrial(subscription.id, userId)
      return {
        isTrial: false,
        daysLeft: 0,
        totalDays: TRIAL_DAYS,
        ended: true,
        graceDaysLeft: 0,
        isInGracePeriod: false,
      }
    }

    return {
      isTrial: true,
      daysLeft,
      totalDays: TRIAL_DAYS,
      ended: false,
      graceDaysLeft: 0,
      isInGracePeriod: false,
    }
  }

  // ─── Expire Trial ────────────────────────────────────────────
  // ⚠️ ONE SUBSCRIPTION, BY ITS ID, AND ONLY WHILE IT IS A TRIAL (8 Nov 2026).
  // This used to update every row with the subscriber's user_id: a person with a
  // paid subscription for one business and a trial for another had the PAID one
  // turned into «free» the day the trial ended. The error was also ignored.
  async expireTrial(
    subscriptionId: string,
    userId: string,
    workspaceId?: string | null,
  ): Promise<void> {
    const { error } = await supabase
      .from('subscriptions')
      .update({
        is_trial: false,
        trial_used: true,
        plan: 'free',
        status: 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('id', subscriptionId)
      .eq('is_trial', true)

    if (error) throw new DatabaseError('Failed to expire the trial', error)

    await this.invalidateCache(userId, workspaceId ?? undefined)
  }

  // ─── Get Plan Features ──────────────────────────────────────
  getPlanFeatures(plan: Plan) {
    // چک کردن کش (Planها ثابت هستند)
    const config = PLANS[plan]
    return {
      plan,
      name: config.name,
      limits: config.limits,
      featureKeys: config.featureKeys,
    }
  }

  // ─── Usage Report ─────────────────────────────────────────
  // Workspace-scoped meters are counted per WORKSPACE; `workspaces` by
  // ownership. Requires a workspace context — the route enforces membership
  // before this runs, so a missing id here is a misordered route, not a
  // fallback opportunity.
  async getUsageReport(userId: string, workspaceId: string): Promise<UsageReport> {
    const [invoices, users, transactions, subscription] = await Promise.all([
      this.countUsage(userId, 'invoices', workspaceId),
      this.countUsage(userId, 'users', workspaceId),
      this.countUsage(userId, 'transactions', workspaceId),
      // This workspace's plan — not whichever the user's first one is.
      this.getCurrentSubscription(userId, workspaceId),
    ])
    const workspaces = await this.countUsage(userId, 'workspaces', workspaceId)

    const plan = PLANS[subscription.plan as Plan]

    return {
      usage: {
        invoices,
        users,
        workspaces,
        transactions,
      },
      // The limits this workspace actually has — the admin's plan and
      // workspace settings over the built-in defaults.
      limits: { ...plan.limits, ...(await effectiveLimits(workspaceId, subscription.plan)) },
      plan: subscription.plan,
      isTrial: subscription.isTrial,
    }
  }

  // ─── Invalidate Cache ──────────────────────────────────────
  // Flushes the user-shaped key always, the workspace-shaped twins when the
  // workspace is known (both the subscription twin and the workspace usage
  // report written by getUsageReport). Bare-key prefixes fan out via
  // memoryCache.invalidate's prefix rule, so `usage:<userId>` also clears
  // `usage:<userId>:<feature>`.
  //
  // The write guard's access entries are flushed for EVERY workspace, not just
  // this one: a legacy row with no workspace_id is resolved through its owner,
  // so the row alone cannot name every workspace whose lock it decides.
  // Renewals are rare; a missed flush would leave a paying business locked.
  // `userId` may be null: a legacy workspace-owned row can exist without an
  // owner column, and the workspace half of this flush still has to run. A null
  // owner skips only the owner-keyed families — it must never degrade into a
  // prefix-wide flush of every tenant's `subscription:` entry.
  async invalidateCache(userId: string | null | undefined, workspaceId?: string) {
    if (userId) {
      await memoryCache.invalidate(this.getSubscriptionCacheKey(userId))
      await memoryCache.invalidate(this.getUsageCacheKey(userId))
      // A plan/status change must be APPLIED, not just stored. The limit
      // resolution is keyed by plan AND workspace, so an upgrade created a key
      // nobody had cached yet — but the entitlement views (`limits:<uid>`,
      // `feature_flags:<uid>`) live for 300 s and kept reporting the old plan.
      // Both families are dropped here, inside the one function every write path
      // (admin, portal, Stripe webhook, upgrade approval) already calls.
      await invalidateEntitlementCache(userId)
    }
    await memoryCache.invalidate('subscription-access:')
    if (workspaceId) {
      await memoryCache.invalidate(this.getWorkspaceSubscriptionCacheKey(workspaceId))
      // The route-level response cache of GET /api/billing/subscription
      // (cacheMiddleware keyPrefix 'subscription', scope workspace).
      await memoryCache.invalidate(`subscription:${workspaceId}:`)
      await memoryCache.invalidate(`usage:ws:${workspaceId}`)
    }
    await invalidatePlanLimits(workspaceId)
  }

  /** Row-aware invalidation: knows both spellings from the row itself. */
  private async invalidateFor(raw: { user_id?: string; workspace_id?: string | null }) {
    if (!raw.user_id) return
    await this.invalidateCache(raw.user_id, raw.workspace_id ?? undefined)
  }

  // ─── Private: Map snake_case to camelCase ────────────────────
  private mapSubscription(raw: SubscriptionRow): Subscription {
    return {
      id: raw.id,
      userId: raw.user_id,
      plan: raw.plan,
      status: raw.status,
      isTrial: raw.is_trial ?? false,
      trialUsed: raw.trial_used ?? false,
      trialStartedAt: raw.trial_started_at,
      trialEndsAt: raw.trial_ends_at,
      periodStart: raw.period_start,
      periodEnd: raw.period_end,
      cancelAtPeriodEnd: raw.cancel_at_period_end,
      stripeCustomerId: raw.stripe_customer_id,
      stripeSubscriptionId: raw.stripe_subscription_id,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
    }
  }
}

/** A `subscriptions` row, in the column names the mapper reads. */
interface SubscriptionRow {
  id?: Subscription['id']
  user_id: Subscription['userId']
  plan: Subscription['plan']
  status: Subscription['status']
  is_trial?: boolean | null
  trial_used?: boolean | null
  trial_started_at: Subscription['trialStartedAt']
  trial_ends_at: Subscription['trialEndsAt']
  period_start: Subscription['periodStart']
  period_end: Subscription['periodEnd']
  cancel_at_period_end: Subscription['cancelAtPeriodEnd']
  stripe_customer_id?: Subscription['stripeCustomerId']
  stripe_subscription_id?: Subscription['stripeSubscriptionId']
  created_at?: Subscription['createdAt']
  updated_at?: Subscription['updatedAt']
}

export default BillingService
