'use client'

// ============================================
// packages/ui/src/components/ui/dashboard/owner-command-center.tsx
//
// V60 Slice 12 — Owner Command Center alerts
// Renders decision alert cards directly from `resolveCommandCenterAlerts()` in
// `DashboardRegistry.ts`. Hides any alert whose capability is not `'available'`,
// whose permission is absent, or whose KPI figureGroup is masked server-side.
// Never renders `null` / `'insufficient_data'` as `0`.
// ============================================

import { useMemo, useState } from 'react'
import type { CapabilityKey, CapabilityStatus } from '@hisabche/validation'
import { useCashForecast, useReorderSuggestions } from '@hisabche/api'
import { Button } from '../button'
import {
  resolveCommandCenterAlerts,
  type CommandAlertId,
  type CommandCenterMetricValue,
} from './DashboardRegistry'

/**
 * The horizons the owner can pick. `7` and `30` are the default pair; `90` is
 * the quarter. The server projects `[7, horizon]` and the alert reads the
 * window that matches the choice — it used to read `windows[0]` (always the
 * 7-day figure) while sending a parameter the route did not read at all.
 */
const FORECAST_HORIZONS = [7, 30, 90] as const
type ForecastHorizon = (typeof FORECAST_HORIZONS)[number]

export interface OwnerCommandCenterProps {
  t: (key: string, fallback?: string) => string
  fmtNumber: (value: number) => string
  can: (permission: string) => boolean
  hiddenFigureGroups: readonly string[]
  blockedModules: readonly string[]
  statusOverrides?: Partial<Record<CapabilityKey, CapabilityStatus>>
  onNavigate: (href: string) => void
}

export function OwnerCommandCenterSection({
  t,
  fmtNumber,
  can,
  hiddenFigureGroups,
  blockedModules,
  statusOverrides,
  onNavigate,
}: OwnerCommandCenterProps) {
  const canForecast = can('report.financial.read') && !hiddenFigureGroups.includes('sales')
  const canInventory = can('inventory.read') && !hiddenFigureGroups.includes('stock')

  const [horizon, setHorizon] = useState<ForecastHorizon>(30)
  const cashForecast = useCashForecast(horizon, { enabled: canForecast })
  const reorder = useReorderSuggestions()

  const metrics = useMemo<Partial<Record<CommandAlertId, CommandCenterMetricValue>>>(() => {
    const map: Partial<Record<CommandAlertId, CommandCenterMetricValue>> = {}
    if (canForecast && cashForecast.data) {
      const windows = cashForecast.data.windows ?? []
      // The chosen horizon's own window; fall back to the widest one the
      // server answered with rather than silently showing another horizon's
      // figure under this label.
      const nextWindow =
        windows.find((window) => window.days === horizon) ?? windows[windows.length - 1]
      if (
        !nextWindow ||
        nextWindow.projectedCashMinor === null ||
        nextWindow.status === 'insufficient_data'
      ) {
        map.cash_forecast = { status: 'insufficient_data', primaryNumber: null }
      } else {
        map.cash_forecast = {
          status: 'ok',
          primaryNumber: Math.round(nextWindow.projectedCashMinor / 100),
        }
      }
    }
    if (canInventory && reorder.data) {
      map.stock_out_risk = {
        status: 'ok',
        primaryNumber: reorder.data.length,
      }
    }
    return map
  }, [canForecast, canInventory, cashForecast.data, reorder.data, horizon])

  const alerts = useMemo(
    () =>
      resolveCommandCenterAlerts({
        can,
        hiddenFigureGroups,
        blockedModules,
        ...(statusOverrides !== undefined ? { statusOverrides } : {}),
        metrics,
      }),
    [can, hiddenFigureGroups, blockedModules, statusOverrides, metrics],
  )

  if (alerts.length === 0) return null

  return (
    <section
      aria-label={t('dashboard.commandCenter.title', 'مرکز فرمان مدیر')}
      className="mt-4 rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
          {t('dashboard.commandCenter.title', 'هشدارهای تصمیم‌گیری')}
        </h3>
        {canForecast ? (
          <div
            role="group"
            aria-label={t('dashboard.commandCenter.horizon', 'افق پیش‌بینی')}
            className="flex items-center gap-1"
          >
            {FORECAST_HORIZONS.map((days) => (
              <Button
                key={days}
                type="button"
                size="sm"
                variant={horizon === days ? 'default' : 'outline'}
                aria-pressed={horizon === days}
                onClick={() => setHorizon(days)}
                className="tabular-nums"
              >
                {fmtNumber(days)} {t('dashboard.commandCenter.daysShort', 'روز')}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {alerts.map((alert) => {
          const metricText =
            alert.metric.status === 'insufficient_data'
              ? t('dashboard.commandCenter.insufficientData', 'داده کافی نیست')
              : alert.metric.status === 'unknown' || alert.metric.primaryNumber === null
                ? t('dashboard.commandCenter.unknown', 'نامشخص')
                : fmtNumber(alert.metric.primaryNumber)
          return (
            <button
              key={alert.id}
              type="button"
              onClick={() => onNavigate(alert.href)}
              className="flex flex-col items-start gap-1 rounded-xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-base))] p-3 text-start hover:bg-[hsl(var(--surface-muted))]"
            >
              <span className="text-xs text-[hsl(var(--fg-tertiary))]">{alert.reasonCode}</span>
              <span className="text-sm font-medium text-[hsl(var(--fg-primary))]">
                {t(alert.labelKey, alert.id)}
              </span>
              <span className="text-base font-semibold tabular-nums text-[hsl(var(--color-primary))]">
                {metricText}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
