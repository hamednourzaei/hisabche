// ============================================
// backend/src/services/plan-limits.service.ts
//
// What a workspace is allowed — invoices, members, AI questions a month.
//
//   built-in default (plan-limit-defaults.ts)
//     ← the platform admin's setting for the PLAN     (plan_limit_settings)
//       ← the admin's setting for THIS WORKSPACE       (workspace_limit_overrides)
//
// A key present in a layer replaces the one below; `null` there means
// «unlimited», an absent key means «inherit».
//
// Daily ceiling for ONLINE_* plans:
//   Counted by creation time (server clock) in the workspace's stored
//   time zone (workspaces.time_zone; UTC when unset, never ?tz=).
// ============================================

import { supabase } from '../db'
import { DatabaseError } from '../errors/database.error'
import { memoryCache } from '../utils/pagination'
import { LIMIT_KEYS, defaultsFor, type PlanLimitValues } from './plan-limit-defaults'
import { startOfLocalDayISO } from '../utils/local-day'

const SCHEMA_ABSENT = new Set(['42P01', 'PGRST205', '42703', 'PGRST204'])
const CACHE_TTL_S = 60
const CACHE_PREFIX = 'plan-limits:'

export type LimitPatch = Partial<PlanLimitValues>

/**
 * The slice of the Supabase client the POLICY functions below use. Narrowed to
 * a structural type so a test can pass an adapter backed by a real Postgres
 * connection, without `any` and without pretending to be a Supabase client.
 */
export interface LimitQuery {
  eq(column: string, value: string): LimitQuery
  order?(column: string, options?: { ascending?: boolean }): LimitQuery
  limit?(count: number): LimitQuery
  maybeSingle(): PromiseLike<{ data: unknown; error: { code?: string } | null }>
}

export interface LimitReader {
  from(table: string): { select(columns: string): LimitQuery }
}

const defaultReader = supabase as unknown as LimitReader

/** Only known keys, each a non-negative integer or null. Anything else is dropped. */
export function cleanPatch(raw: unknown): LimitPatch {
  const out: LimitPatch = {}
  if (!raw || typeof raw !== 'object') return out
  for (const key of LIMIT_KEYS) {
    if (!(key in (raw as Record<string, unknown>))) continue
    const value = (raw as Record<string, unknown>)[key]
    if (value === null) out[key] = null
    else if (typeof value === 'number' && Number.isInteger(value) && value >= 0) out[key] = value
  }
  return out
}

export function mergeLimits(base: PlanLimitValues, ...layers: LimitPatch[]): PlanLimitValues {
  const result = { ...base }
  for (const layer of layers) {
    for (const key of LIMIT_KEYS) if (key in layer) result[key] = layer[key] as number | null
  }
  return result
}

async function readJson(
  table: string,
  column: string,
  value: string,
  db: LimitReader = defaultReader,
): Promise<LimitPatch> {
  const { data, error } = await db.from(table).select('limits').eq(column, value).maybeSingle()
  if (error) {
    if (SCHEMA_ABSENT.has(error.code ?? '')) return {}
    throw new DatabaseError(`Failed to read ${table}`, error)
  }
  return cleanPatch((data as { limits?: unknown } | null)?.limits)
}

export async function effectiveLimits(
  workspaceId: string,
  plan: string,
  db: LimitReader = defaultReader,
): Promise<PlanLimitValues> {
  const key = `${CACHE_PREFIX}${plan}:${workspaceId}`
  const cached = await memoryCache.getShared<PlanLimitValues>(key)
  if (cached) return cached
  const [planLayer, workspaceLayer] = await Promise.all([
    readJson('plan_limit_settings', 'plan', plan, db),
    readJson('workspace_limit_overrides', 'workspace_id', workspaceId, db),
  ])
  const result = mergeLimits(defaultsFor(plan), planLayer, workspaceLayer)
  await memoryCache.setShared(key, result, CACHE_TTL_S)
  return result
}

// ─── Platform admin ────────────────────────────────────────────────────────

export async function listPlanSettings(): Promise<{
  configured: boolean
  plans: Array<{
    plan: string
    defaults: PlanLimitValues
    settings: LimitPatch
    effective: PlanLimitValues
  }>
}> {
  const { data, error } = await supabase.from('plan_limit_settings').select('plan, limits')
  const configured = !(error && SCHEMA_ABSENT.has(error.code))
  if (error && configured) throw new DatabaseError('Failed to read plan limit settings', error)
  const byPlan = new Map(
    (data ?? []).map((row: { plan: string; limits: unknown }) => [
      row.plan,
      cleanPatch(row.limits),
    ]),
  )
  return {
    configured,
    plans: (
      [
        'free',
        'pro',
        'enterprise',
        'FREE',
        'OFFLINE',
        'ONLINE_500',
        'ONLINE_1000',
        'ONLINE_1500',
      ] as const
    ).map((plan) => {
      const settings = byPlan.get(plan) ?? {}
      return {
        plan,
        defaults: defaultsFor(plan),
        settings,
        effective: mergeLimits(defaultsFor(plan), settings),
      }
    }),
  }
}

export async function savePlanSettings(
  plan: string,
  patch: LimitPatch,
  adminId: string,
): Promise<void> {
  const { error } = await supabase
    .from('plan_limit_settings')
    .upsert({ plan, limits: patch, updated_by: adminId, updated_at: new Date().toISOString() })
  if (error) {
    if (SCHEMA_ABSENT.has(error.code)) throw new DatabaseError('PLAN_LIMITS_NOT_CONFIGURED', error)
    throw new DatabaseError('Failed to save plan limits', error)
  }
  await memoryCache.invalidate(`${CACHE_PREFIX}${plan}:`)
}

export async function getWorkspaceOverride(
  workspaceId: string,
): Promise<{ limits: LimitPatch; note: string | null }> {
  const { data, error } = await supabase
    .from('workspace_limit_overrides')
    .select('limits, note')
    .eq('workspace_id', workspaceId)
    .maybeSingle()
  if (error) {
    if (SCHEMA_ABSENT.has(error.code)) return { limits: {}, note: null }
    throw new DatabaseError('Failed to read workspace limits', error)
  }
  const row = data as { limits?: unknown; note?: string | null } | null
  return { limits: cleanPatch(row?.limits), note: row?.note ?? null }
}

export async function saveWorkspaceOverride(
  workspaceId: string,
  patch: LimitPatch,
  note: string | null,
  adminId: string,
): Promise<void> {
  const { error } = await supabase.from('workspace_limit_overrides').upsert({
    workspace_id: workspaceId,
    limits: patch,
    note,
    updated_by: adminId,
    updated_at: new Date().toISOString(),
  })
  if (error) {
    if (SCHEMA_ABSENT.has(error.code)) throw new DatabaseError('PLAN_LIMITS_NOT_CONFIGURED', error)
    throw new DatabaseError('Failed to save workspace limits', error)
  }
  await memoryCache.invalidate(CACHE_PREFIX)
}

/** Drop every cached limit resolution for a workspace (plan change / reset). */
export async function invalidatePlanLimits(workspaceId?: string): Promise<void> {
  await memoryCache.invalidate(workspaceId ? `${CACHE_PREFIX}*:${workspaceId}` : `${CACHE_PREFIX}*`)
}

// ─── Enforcement ───────────────────────────────────────────────────────────

export type EnforcedLimit = 'invoices' | 'invoices_daily' | 'users' | 'public_links'

/**
 * The plan's ceiling is reached. 402, the same family as SUBSCRIPTION_EXPIRED:
 * permanent for this request, and answered by upgrading, not by trying again.
 */
export class PlanLimitError extends Error {
  readonly statusCode = 402
  readonly code = 'PLAN_LIMIT_REACHED'
  constructor(
    readonly feature: EnforcedLimit,
    readonly limit: number,
    readonly used: number,
  ) {
    super('PLAN_LIMIT_REACHED')
    this.name = 'PlanLimitError'
  }
}

/**
 * Derives the start of local day for the workspace using its stored time zone.
 * Unset -> UTC (owner decision Q5, 20 Oct 2026), never client ?tz=.
 */
async function workspaceStartOfDayIso(
  workspaceId: string,
  now: Date = new Date(),
): Promise<string> {
  const { data: ws, error: wsError } = await supabase
    .from('workspaces')
    .select('time_zone')
    .eq('id', workspaceId)
    .maybeSingle()

  if (wsError && !SCHEMA_ABSENT.has(wsError.code ?? '')) {
    throw new DatabaseError('Failed to read workspace time zone', wsError)
  }

  const storedTz = (ws as { time_zone?: string | null } | null)?.time_zone
  const tz = storedTz && storedTz.trim() !== '' ? storedTz.trim() : 'UTC'
  return startOfLocalDayISO(tz, now)
}

/**
 * Throws PlanLimitError when this workspace may not create one more.
 *
 * ⚠️ A PAID-PLAN TRIAL (pro trial) has a bypass; FREE is capped at 50 invoices lifetime.
 * ⚠️ The count is EXACT (`head: true`) — drafts are excluded.
 */
async function readSubscriptionPlan(
  workspaceId: string,
  db: LimitReader = defaultReader,
): Promise<{ plan?: string; is_trial?: boolean } | null | 'SKIP'> {
  const base = db.from('subscriptions').select('plan, is_trial').eq('workspace_id', workspaceId)
  const ordered = base.order ? base.order('created_at', { ascending: false }) : null
  const limited = ordered?.limit ? ordered.limit(1) : null
  if (!limited) return 'SKIP'
  const { data: sub, error: subError } = await limited.maybeSingle()
  if (subError) {
    if (SCHEMA_ABSENT.has(subError.code ?? '')) return null
    throw new DatabaseError('Failed to read the subscription for a plan limit', subError)
  }
  return sub as { plan?: string; is_trial?: boolean } | null
}

/**
 * The number of live shareable links this workspace may hold, or `null` for
 * unlimited. Throws PlanLimitError('public_links', 0, 0) when the current plan
 * does not include the feature at all.
 *
 * This is the POLICY half (which plan, which settings). The atomic count + INSERT
 * happen in public.create_public_link_within_limit(), in one transaction.
 */
export async function resolvePublicLinkCeiling(
  workspaceId: string,
  db: object = defaultReader,
): Promise<number | null> {
  // Narrow once, here: the caller's Supabase client and the test's real-Postgres
  // adapter share the four methods the policy needs, and nothing else. Typing
  // the parameter as `object` keeps the generic Supabase client out of the
  // comparison — matching it structurally is what exhausted the type checker.
  const reader = db as LimitReader
  const row = await readSubscriptionPlan(workspaceId, reader)
  if (row === 'SKIP') return null

  const isFreePlan = !row?.plan || row.plan.toLowerCase() === 'free'
  if (row?.is_trial && !isFreePlan) return null

  const planName = row?.plan ?? 'FREE'
  const limits = await effectiveLimits(workspaceId, planName, reader)
  const mode = limits.publicLinksEnabled
  if (mode === 0 || (mode === 2 && planName.toLowerCase() !== 'enterprise')) {
    throw new PlanLimitError('public_links', 0, 0)
  }
  return limits.publicLinks
}

const PLAN_LIMIT_RPC_MESSAGE = /^PLAN_LIMIT_REACHED:public_links:(\d+):(\d+)$/

/**
 * Map the SQLSTATE P0001 raised by create_public_link_within_limit() to the same
 * PlanLimitError the routes already answer with 402. `null` means "not this error".
 */
export function planLimitErrorFromRpc(
  error: { code?: string; message?: string } | null | undefined,
): PlanLimitError | null {
  if (!error || error.code !== 'P0001') return null
  const match = PLAN_LIMIT_RPC_MESSAGE.exec(error.message ?? '')
  if (!match) return null
  return new PlanLimitError('public_links', Number(match[1]), Number(match[2]))
}

/**
 * The limits this function can count itself. `public_links` is NOT one of them:
 * its count and INSERT share one transaction inside
 * public.create_public_link_within_limit() (docs/plan-limits-atomicity-01-migration.sql).
 * A separate count here would re-open the race that function closes.
 */
export type CountedLimit = Exclude<EnforcedLimit, 'public_links'>

export async function assertWithinLimit(
  workspaceId: string,
  feature: CountedLimit,
  db: LimitReader = defaultReader,
): Promise<void> {
  const row = await readSubscriptionPlan(workspaceId, db)
  if (row === 'SKIP') return

  const isFreePlan = !row?.plan || row.plan.toLowerCase() === 'free'
  // Only paid trials (e.g. pro trial) bypass enforcement; the free trial is capped at 50
  if (row?.is_trial && !isFreePlan) return

  const planName = row?.plan ?? 'FREE'
  const limits = await effectiveLimits(workspaceId, planName)

  if (feature === 'invoices') {
    // 1. Lifetime check
    const lifetimeLimit = limits.invoices
    if (lifetimeLimit !== null) {
      const { count, error } = await supabase
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId)
        .neq('status', 'draft')

      if (error) throw new DatabaseError(`Failed to count invoices for lifetime limit`, error)
      const used = count ?? 0
      if (used >= lifetimeLimit) throw new PlanLimitError('invoices', lifetimeLimit, used)
    }

    // 2. Daily check if plan carries a daily ceiling (e.g. ONLINE_*)
    const dailyLimit = limits.invoicesDaily
    if (dailyLimit !== null) {
      const startOfDay = await workspaceStartOfDayIso(workspaceId)
      const { count, error } = await supabase
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId)
        .neq('status', 'draft')
        .gte('created_at', startOfDay)

      if (error) throw new DatabaseError(`Failed to count invoices for daily limit`, error)
      const used = count ?? 0
      if (used >= dailyLimit) throw new PlanLimitError('invoices_daily', dailyLimit, used)
    }
    return
  }

  if (feature === 'invoices_daily') {
    const dailyLimit = limits.invoicesDaily
    if (dailyLimit !== null) {
      const startOfDay = await workspaceStartOfDayIso(workspaceId)
      const { count, error } = await supabase
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId)
        .neq('status', 'draft')
        .gte('created_at', startOfDay)

      if (error) throw new DatabaseError(`Failed to count invoices for daily limit`, error)
      const used = count ?? 0
      if (used >= dailyLimit) throw new PlanLimitError('invoices_daily', dailyLimit, used)
    }
    return
  }

  if (feature === 'users') {
    const userLimit = limits.users
    if (userLimit === null) return

    const { count, error } = await supabase
      .from('workspace_members')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId)

    if (error) throw new DatabaseError(`Failed to count users for member limit`, error)
    const used = count ?? 0
    if (used >= userLimit) throw new PlanLimitError('users', userLimit, used)
    return
  }
}

export async function assertPublicExperienceAllowed(
  workspaceId: string,
  db = supabase,
): Promise<void> {
  // `db` stays the Supabase client (the caller's own handle); the policy reader
  // needs only the four methods in `LimitReader`, and comparing the full generic
  // client against that shape is what exhausted the type checker here.
  const row = await readSubscriptionPlan(workspaceId, db as unknown as LimitReader)
  if (row === 'SKIP') return

  const isFreePlan = !row?.plan || row.plan.toLowerCase() === 'free'
  if (row?.is_trial && !isFreePlan) return

  const planName = row?.plan ?? 'FREE'
  const limits = await effectiveLimits(workspaceId, planName)
  const mode = limits.publicLinksEnabled
  if (mode === 0 || (mode === 2 && planName.toLowerCase() !== 'enterprise')) {
    throw new PlanLimitError('public_links', 0, 0)
  }
}
