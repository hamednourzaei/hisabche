// ============================================
// packages/validation/src/schemas/industry-home.ts
//
// Each industry's home (owner, 5 Dec 2026 — Part A phases 3–6, first layer):
// the main action and the few places a person of this trade opens every day,
// derived from data the code already decides — the operator (11 kinds of
// work), the industry pack's capabilities, and what the pack EXCLUDES.
//
// ⚠️ ONE MECHANISM FOR ALL 68. A trade gets its tiles from its operator; an
// override only adds or replaces for a trade whose day differs (a translator's
// jobs, a teacher's classes). A tile whose capability the trade does not have,
// or that the pack excludes, is not shown — nothing irrelevant on the home.
//
// Destinations are existing hub routes; industry-home.test.ts checks each one
// against apps/web's pages so a tile can never lead nowhere.
// ============================================

import type { CapabilityKey } from './business-capabilities'
import { INDUSTRY_PACKS } from './industry-packs'
import { INDUSTRY_OPERATOR, type IndustryKey, type OperatorKey } from './industry-profiles'

export interface IndustryHomeTile {
  readonly id: string
  /** `industryHome.tile.<id>` in common.json (fa, af, en). */
  readonly labelKey: string
  readonly destination: string
  /** Shown only when the trade has this capability; null = every trade of the operator. */
  readonly capability: CapabilityKey | null
}

const tile = (
  id: string,
  destination: string,
  capability: CapabilityKey | null = null,
): IndustryHomeTile => ({ id, labelKey: `industryHome.tile.${id}`, destination, capability })

const NEW_SALE = tile('newSale', '/invoices/new')
const INVOICES = tile('invoices', '/invoices')
const CUSTOMERS = tile('customers', '/customers')
const STOCK = tile('stock', '/warehouse?view=products')
const REORDER = tile('reorder', '/warehouse?view=reorder')
const TRANSFERS = tile('transfers', '/warehouse?view=transfers')
const CALENDAR = tile('calendar', '/dashboard?view=schedule', 'resource_capacity')
const SESSIONS = tile('sessions', '/customers?tab=sessions', 'package_credits')
const TABLES = tile('tables', '/table-service', 'table_service')
const TILL = tile('till', '/till')
const PRODUCTION = tile('production', '/manufacturing')
const OPERATIONS = tile('operations', '/operations')
const BOOKING_PAGE = tile('bookingPage', '/public-experience', 'resource_capacity')
const REPORTS = tile('reports', '/accounting?tab=reports')
const TEAM = tile('team', '/team-and-payroll')

export const OPERATOR_HOME_TILES: Readonly<Record<OperatorKey, readonly IndustryHomeTile[]>> = {
  everyday_sales: [NEW_SALE, TILL, STOCK, REORDER, CUSTOMERS, REPORTS],
  wholesale_measurement: [NEW_SALE, CUSTOMERS, STOCK, TRANSFERS, INVOICES, REPORTS],
  sku_serial: [NEW_SALE, STOCK, REORDER, CUSTOMERS, INVOICES, REPORTS],
  value_trade: [NEW_SALE, CUSTOMERS, INVOICES, STOCK, REPORTS],
  food_recipe: [NEW_SALE, TABLES, TILL, PRODUCTION, STOCK, REPORTS],
  health: [CALENDAR, NEW_SALE, CUSTOMERS, STOCK, INVOICES, REPORTS],
  booking_services: [CALENDAR, SESSIONS, CUSTOMERS, BOOKING_PAGE, NEW_SALE, REPORTS],
  repair_ticket: [OPERATIONS, NEW_SALE, CUSTOMERS, STOCK, INVOICES, REPORTS],
  production_project_land: [OPERATIONS, PRODUCTION, NEW_SALE, CUSTOMERS, STOCK, REPORTS],
  transport_travel: [OPERATIONS, NEW_SALE, CUSTOMERS, INVOICES, TEAM, REPORTS],
  generic: [NEW_SALE, CUSTOMERS, INVOICES, STOCK, REPORTS],
}

/** Trades whose day leads with something their operator's tiles do not. */
export const INDUSTRY_HOME_OVERRIDES: Partial<Record<IndustryKey, readonly IndustryHomeTile[]>> = {
  // A translator's day is jobs and their due dates, then the calendar.
  translation: [
    tile('jobs', '/dashboard#translation-jobs'),
    CALENDAR,
    CUSTOMERS,
    NEW_SALE,
    REPORTS,
  ],
  consulting: [tile('jobs', '/dashboard#translation-jobs'), CALENDAR, CUSTOMERS, NEW_SALE, REPORTS],
  // A teacher's day is classes: the calendar, then the students and their packages.
  education: [CALENDAR, SESSIONS, CUSTOMERS, BOOKING_PAGE, NEW_SALE, REPORTS],
}

/**
 * Trades whose home shows the jobs panel (a job, its due day, the file handed
 * over) — and which of them also carry two languages.
 */
export const JOBS_PANEL_OF: Readonly<Partial<Record<IndustryKey, 'jobs' | 'translation_jobs'>>> = {
  translation: 'translation_jobs',
  consulting: 'jobs',
  photography: 'jobs',
  printing: 'jobs',
}

export const DELIVERABLE_JOB_INDUSTRIES: readonly IndustryKey[] = Object.keys(
  JOBS_PANEL_OF,
) as IndustryKey[]

export interface IndustryHome {
  readonly industry: IndustryKey
  readonly operator: OperatorKey
  /** The trade's main action (its pack's primary action route). */
  readonly primaryRoute: string
  readonly tiles: readonly IndustryHomeTile[]
  /** Languages are a translator's; the jobs panel shows them only then. */
  readonly jobsPanel: 'none' | 'jobs' | 'translation_jobs'
}

export function industryHomeFor(industry: IndustryKey): IndustryHome {
  const pack = INDUSTRY_PACKS[industry]
  const operator = INDUSTRY_OPERATOR[industry]
  const has = new Set<CapabilityKey>(pack.capability_defaults)
  const excluded = new Set<CapabilityKey>(pack.capability_exclusions)
  const tiles = (INDUSTRY_HOME_OVERRIDES[industry] ?? OPERATOR_HOME_TILES[operator]).filter(
    (item) =>
      item.capability === null || (has.has(item.capability) && !excluded.has(item.capability)),
  )
  return {
    industry,
    operator,
    primaryRoute: pack.primary_action.route,
    tiles,
    jobsPanel: JOBS_PANEL_OF[industry] ?? 'none',
  }
}
