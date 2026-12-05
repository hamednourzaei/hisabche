// ============================================
// backend/src/services/analytics/trade-today.service.ts
//
// «Today» for the priority trades (owner, 5 Dec 2026 — Part A, deep
// workspaces): what a clinic, a salon, a restaurant, a goldsmith, an exchange,
// an estate agent and a transport office open their day with.
//
// ⚠️ NOT A SECOND DOMAIN. Every part reads the service that already owns the
// facts — the operational calendar, the table service, the metal rates, the
// exchange positions, the contract obligations — and returns them as rows the
// card can show. Nothing here writes, and nothing is estimated: a figure the
// source cannot give is absent, not zero.
//
// A part whose tables are not deployed answers `unavailable: true` (the card
// says so), never an empty «nothing today» that would be a lie.
// ============================================

import { supabase } from '../../db'
import { DatabaseError } from '../../errors/database.error'
import { businessDayOf } from '../../utils/local-day'
import { ExchangeService } from '../exchange/exchange.service'
import { OperationalCalendarService } from '../operations/operational-calendar.service'
import { MetalRatesService } from '../pricing/metal-rates.service'
import type { TenancyContext } from '../tenancy.service'

export const TRADE_TODAY_PARTS = [
  'todayAppointments',
  'openTables',
  'goldToday',
  'fxPositions',
  'contractsDue',
  'tripsToday',
] as const
export type TradeTodayPart = (typeof TRADE_TODAY_PARTS)[number]

export interface TradeTodayRow {
  id: string
  title: string
  detail: string | null
  /** ISO time or YYYY-MM-DD; null = not timed. */
  at: string | null
  status: string | null
  /** Money in minor units with its currency; absent = this row has no amount. */
  money: { minor: number; currency: string } | null
  /** Where the full record lives. */
  href: string
}

export interface TradeTodayResult {
  part: TradeTodayPart
  rows: TradeTodayRow[]
  unavailable: boolean
  hidden: boolean
}

const NOT_DEPLOYED = new Set(['42703', 'PGRST204', '42P01', 'PGRST205'])
const notDeployed = (error: { code?: string } | null) =>
  Boolean(error?.code && NOT_DEPLOYED.has(error.code))

function dayWindow(ctx: TenancyContext, now: Date): { day: string; from: string; to: string } {
  const day = businessDayOf(now, ctx.timeZone)
  // A day's window wide enough for any time zone; rows are then kept by their local day.
  const start = new Date(`${day}T00:00:00.000Z`)
  return {
    day,
    from: new Date(start.getTime() - 14 * 3600_000).toISOString(),
    to: new Date(start.getTime() + 38 * 3600_000).toISOString(),
  }
}

export class TradeTodayService {
  private readonly calendar = new OperationalCalendarService()
  private readonly exchange = new ExchangeService()
  private readonly metals = new MetalRatesService()

  async read(
    ctx: TenancyContext,
    part: TradeTodayPart,
    now = new Date(),
  ): Promise<TradeTodayResult> {
    const base = { part, unavailable: false, hidden: false }
    switch (part) {
      case 'todayAppointments':
        return {
          ...base,
          rows: await this.calendarToday(ctx, now, ['appointment'], '/dashboard?view=schedule'),
        }
      case 'tripsToday':
        return {
          ...base,
          rows: await this.calendarToday(
            ctx,
            now,
            ['freight_trip', 'courier_delivery', 'delivery_note'],
            '/operations',
          ),
        }
      case 'openTables':
        return this.openTables(ctx, base)
      case 'goldToday':
        return this.goldToday(ctx, base)
      case 'fxPositions':
        return this.fxPositions(ctx, base)
      case 'contractsDue':
        return this.contractsDue(ctx, now, base)
    }
  }

  /** Today's items of these kinds from the one calendar that merges them, in time order. */
  private async calendarToday(
    ctx: TenancyContext,
    now: Date,
    types: string[],
    href: string,
  ): Promise<TradeTodayRow[]> {
    const { day, from, to } = dayWindow(ctx, now)
    const result = await this.calendar.list(ctx, { from, to, types: types.join(',') })
    return result.items
      .filter((item) =>
        item.allDay
          ? item.startsAt === day
          : businessDayOf(new Date(item.startsAt), ctx.timeZone) === day,
      )
      .map((item) => ({
        id: item.id,
        title: item.title,
        detail: item.kind,
        at: item.startsAt,
        status: item.status,
        money: null,
        href,
      }))
  }

  private async openTables(
    ctx: TenancyContext,
    base: Omit<TradeTodayResult, 'rows'>,
  ): Promise<TradeTodayResult> {
    const sessions = await supabase
      .from('table_sessions')
      .select('id, table_id, stage, guest_count, opened_at')
      .eq('workspace_id', ctx.workspaceId)
      .is('closed_at', null)
      .order('opened_at', { ascending: true })
    if (notDeployed(sessions.error)) return { ...base, rows: [], unavailable: true }
    if (sessions.error) throw new DatabaseError('Failed to read the open tables', sessions.error)
    const rows = (sessions.data ?? []) as Array<{
      id: string
      table_id: string
      stage: string
      guest_count: number
      opened_at: string
    }>
    const names = new Map<string, string>()
    if (rows.length > 0) {
      const tables = await supabase
        .from('restaurant_tables')
        .select('id, name')
        .eq('workspace_id', ctx.workspaceId)
        .in('id', [...new Set(rows.map((row) => row.table_id))])
      if (tables.error && !notDeployed(tables.error)) {
        throw new DatabaseError('Failed to read the tables', tables.error)
      }
      for (const table of (tables.data ?? []) as Array<{ id: string; name: string | null }>) {
        if (table.name) names.set(table.id, table.name)
      }
    }
    return {
      ...base,
      rows: rows.map((row) => ({
        id: row.id,
        title: names.get(row.table_id) ?? '',
        detail: String(row.guest_count),
        at: row.opened_at,
        status: row.stage,
        money: null,
        href: '/table-service',
      })),
    }
  }

  /** The day's gold rate per gram: 24k as recorded, 21k and 18k derived from it by purity. */
  private async goldToday(
    ctx: TenancyContext,
    base: Omit<TradeTodayResult, 'rows'>,
  ): Promise<TradeTodayResult> {
    let latest: { id: string; rate_date: string; rate_24k_minor_per_gram: number | string } | null
    try {
      latest = (await this.metals.getLatestMetalRate(ctx.workspaceId)) as typeof latest
    } catch (error) {
      if (notDeployed(error as { code?: string })) return { ...base, rows: [], unavailable: true }
      throw error
    }
    if (!latest) return { ...base, rows: [] }
    const { data: workspace } = await supabase
      .from('workspaces')
      .select('base_currency')
      .eq('id', ctx.workspaceId)
      .maybeSingle()
    const currency = String(
      (workspace as { base_currency?: string } | null)?.base_currency ?? 'AFN',
    )
    const per24 = Number(latest.rate_24k_minor_per_gram)
    return {
      ...base,
      rows: [24, 21, 18].map((karat) => ({
        id: `${latest!.id}:${karat}`,
        title: `${karat}`,
        detail: null,
        at: latest!.rate_date,
        status: null,
        money: { minor: Math.round((per24 * karat) / 24), currency },
        href: '/warehouse',
      })),
    }
  }

  private async fxPositions(
    ctx: TenancyContext,
    base: Omit<TradeTodayResult, 'rows'>,
  ): Promise<TradeTodayResult> {
    const positions = (await this.exchange.positions(ctx)) as {
      ready: boolean
      positions: Array<{ currency: string; heldMinor: number }>
    }
    if (!positions.ready) return { ...base, rows: [], unavailable: true }
    return {
      ...base,
      rows: positions.positions.map((row) => ({
        id: row.currency,
        title: row.currency,
        detail: null,
        at: null,
        status: null,
        money: { minor: Number(row.heldMinor), currency: row.currency },
        href: '/operations',
      })),
    }
  }

  /** Rent and other contract bills due in the next 7 days (and the overdue ones). */
  private async contractsDue(
    ctx: TenancyContext,
    now: Date,
    base: Omit<TradeTodayResult, 'rows'>,
  ): Promise<TradeTodayResult> {
    const { day } = dayWindow(ctx, now)
    const until = new Date(new Date(`${day}T00:00:00.000Z`).getTime() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10)
    const due = await supabase
      .from('contract_obligations')
      .select('id, contract_id, period_key, due_date, status')
      .eq('workspace_id', ctx.workspaceId)
      .eq('kind', 'bill')
      .eq('status', 'pending')
      .lte('due_date', until)
      .order('due_date', { ascending: true })
      .limit(50)
    if (notDeployed(due.error)) return { ...base, rows: [], unavailable: true }
    if (due.error) throw new DatabaseError('Failed to read the contract bills', due.error)
    const rows = (due.data ?? []) as Array<{
      id: string
      contract_id: string
      period_key: string
      due_date: string
      status: string
    }>
    const contracts = new Map<string, { title: string; amount_minor: number; currency: string }>()
    if (rows.length > 0) {
      const read = await supabase
        .from('contracts')
        .select('id, title, amount_minor, currency')
        .eq('workspace_id', ctx.workspaceId)
        .in('id', [...new Set(rows.map((row) => row.contract_id))])
      if (read.error) throw new DatabaseError('Failed to read the contracts', read.error)
      for (const row of (read.data ?? []) as Array<{
        id: string
        title: string
        amount_minor: number
        currency: string
      }>) {
        contracts.set(row.id, row)
      }
    }
    return {
      ...base,
      rows: rows.map((row) => {
        const contract = contracts.get(row.contract_id)
        return {
          id: row.id,
          title: contract?.title ?? '',
          detail: row.period_key,
          at: row.due_date,
          status: row.due_date < day ? 'overdue' : 'due',
          money: contract
            ? { minor: Number(contract.amount_minor), currency: contract.currency }
            : null,
          href: '/operations',
        }
      }),
    }
  }
}
