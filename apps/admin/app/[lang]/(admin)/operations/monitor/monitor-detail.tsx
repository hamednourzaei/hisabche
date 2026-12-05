'use client'

// The core drill-down sheet and one alert row. Both read the same monitor
// contract as the panel; neither owns data of its own beyond its range/input.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Label,
  SegmentedControl,
  TrendChart,
  type TrendSeries,
} from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import { useAdminCoreSeries } from '@/hooks/use-admin-monitor'
import type {
  CorePressureItem,
  MonitorAlertEvaluationItem,
  MonitorAlertRuleItem,
  MonitorRange,
} from '@/hooks/use-admin-monitor'

import { CoreStatusBadge, RANGES, StateBadge, TrendMark } from './monitor-bits'

/** The drill-down: who owns this core, what is measured, and its history. */
export function CoreDetail({
  core,
  alerts,
}: {
  core: CorePressureItem
  alerts: MonitorAlertEvaluationItem[]
}) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const [range, setRange] = useState<MonitorRange>('24h')
  const { data, isError, refetch } = useAdminCoreSeries(core.id, range)

  const points = data?.points ?? []
  const chartSeries: TrendSeries[] = [
    {
      key: 'operations',
      label: t('admin.operations.monitor.operations'),
      color: 'hsl(var(--color-primary))',
      kind: 'area',
    },
    {
      key: 'errors',
      label: t('admin.operations.monitor.errors'),
      color: 'hsl(var(--color-destructive))',
      kind: 'line',
    },
    {
      key: 'p95',
      label: t('admin.operations.monitor.p95'),
      color: 'hsl(var(--color-warning))',
      kind: 'line',
    },
  ]

  return (
    <div className="space-y-5 px-1">
      <div className="flex flex-wrap items-center gap-2">
        <CoreStatusBadge status={core.status} />
        <span className="text-sm tabular-nums text-foreground">
          {t('admin.operations.monitor.pressure')}:{' '}
          {core.pressure === null ? UNKNOWN_VALUE : adminNumber(core.pressure, locale)}
        </span>
        <TrendMark trend={core.trend} />
      </div>

      <div className="space-y-1 text-sm">
        <p className="text-muted-foreground">
          {t('admin.operations.monitor.coreOwner')}:{' '}
          <span dir="ltr" className="font-mono text-xs text-foreground">
            {core.owner}
          </span>
        </p>
        <p className="text-muted-foreground">
          {t('admin.operations.monitor.coreSlo')}:{' '}
          <span dir="ltr" className="tabular-nums text-foreground">
            P95 ≤ {adminNumber(core.slo.p95TargetMs, locale)} ms · errors ≤{' '}
            {adminNumber(core.slo.errorBudgetPercent, locale, 1)}%
          </span>
        </p>
        {core.status === 'unknown' && core.reason && (
          <p className="text-xs text-muted-foreground">{core.reason}</p>
        )}
      </div>

      {/* Pressure breakdown — measured components vs the composite score. */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">
          {t('admin.operations.monitor.pressureBreakdown')}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('admin.operations.monitor.coverage')}: {adminNumber(core.coverage * 100, locale, 0)}% ·
          pressure-v1 {t('admin.operations.monitor.composite')}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('admin.operations.monitor.measuredWindow')}:{' '}
          {core.windowMinutes >= 24 * 60
            ? t('admin.operations.monitor.window24h')
            : t('admin.operations.monitor.window5m')}
        </p>
        <div className="space-y-1.5">
          {core.components.map((component) => (
            <div
              key={component.key}
              className="flex items-center justify-between gap-2 rounded-lg border border-border p-2 text-xs"
            >
              <span className="text-foreground">
                {t(`admin.operations.monitor.components.${component.key}`)}
                <span className="ms-1 text-muted-foreground">
                  ({t('admin.operations.monitor.componentWeight')}{' '}
                  {adminNumber(component.weight * 100, locale, 0)}%)
                </span>
              </span>
              <span className="tabular-nums text-muted-foreground">
                {component.value === null
                  ? UNKNOWN_VALUE
                  : `${adminNumber(component.value * 100, locale, 0)}% ${t('admin.operations.monitor.measured')}`}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* History */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-foreground">
          {t('admin.operations.monitor.coreHistory')}
        </p>
        <SegmentedControl
          label={t('admin.operations.monitor.coreHistory')}
          options={RANGES.map((value) => ({
            value,
            label: t(`admin.operations.monitor.range.${value}`),
          }))}
          value={range}
          onChange={setRange}
        />
        {isError ? (
          <ErrorState
            message={t('admin.operations.monitor.coreHistoryError')}
            onRetry={() => void refetch()}
          />
        ) : points.length === 0 ? (
          <EmptyState
            title={t('admin.operations.monitor.noHistory')}
            description={t('admin.operations.monitor.noHistoryHint')}
          />
        ) : (
          <TrendChart
            data={points.map((point) => ({
              bucket: point.bucket,
              operations: point.operations,
              errors: point.errors,
              p95: point.p95?.value ?? null,
            }))}
            xKey="bucket"
            series={chartSeries}
            height={200}
            ariaLabel={t('admin.operations.monitor.coreHistory')}
            formatX={(value) => adminDateTime(value, locale)}
            formatValue={(value) => adminNumber(value, locale)}
          />
        )}
      </div>

      {/* Active alerts for this core */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">
          {t('admin.operations.monitor.activeAlerts')}
        </p>
        {alerts.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t('admin.operations.monitor.noActiveAlerts')}
          </p>
        ) : (
          alerts.map((evaluation) => (
            <div key={evaluation.rule.id} className="rounded-lg border border-border p-2 text-xs">
              <span dir="ltr" className="font-mono">
                {evaluation.rule.metric}
              </span>{' '}
              <StateBadge state={evaluation.state} />
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export function AlertRow({
  evaluation,
  onEdit,
}: {
  evaluation: MonitorAlertEvaluationItem
  onEdit: (rule: MonitorAlertRuleItem, threshold: number) => void
}) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const { rule, coreId, currentValue, state, breachedForMinutes } = evaluation
  const [threshold, setThreshold] = useState(String(rule.threshold))
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span dir="ltr" className="font-mono text-xs font-semibold text-foreground">
            {rule.metric}
          </span>
          {coreId && (
            <span dir="ltr" className="font-mono text-xs text-muted-foreground">
              {coreId}
            </span>
          )}
          <Badge
            variant={rule.severity === 'critical' ? 'destructive' : 'outline'}
            className="text-xs"
          >
            {t(`admin.operations.monitor.severity.${rule.severity}`)}
          </Badge>
          <StateBadge state={state} />
        </div>
        <p className="text-xs text-muted-foreground" dir="ltr">
          {rule.comparator} {rule.threshold} · {rule.durationMinutes} min ·{' '}
          {currentValue === null ? UNKNOWN_VALUE : adminNumber(currentValue, locale, 2)}
          {state === 'pending' || state === 'breaching'
            ? ` · ${adminNumber(breachedForMinutes, locale)} min`
            : ''}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor={`alert-threshold-${rule.id}-${coreId}`} className="sr-only">
          {t('admin.operations.monitor.threshold')}
        </Label>
        <Input
          id={`alert-threshold-${rule.id}-${coreId}`}
          type="number"
          dir="ltr"
          className="w-28"
          value={threshold}
          onChange={(event) => setThreshold(event.target.value)}
        />
        <Button
          variant="outline"
          size="sm"
          disabled={threshold.trim() === '' || !Number.isFinite(Number(threshold))}
          onClick={() => onEdit(rule, Number(threshold))}
        >
          {t('admin.operations.monitor.editThreshold')}
        </Button>
      </div>
    </div>
  )
}
