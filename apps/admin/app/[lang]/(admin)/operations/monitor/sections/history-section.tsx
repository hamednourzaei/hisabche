'use client'

// Request/error history over the selected range. Error and empty are two
// different sentences and are drawn as such.
import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  SegmentedControl,
  TrendChart,
  type TrendSeries,
} from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, adminNumber } from '@/lib/admin-format'
import type { MonitorRange, MonitorSeriesPoint } from '@/hooks/use-admin-monitor'

import { RANGES } from '../monitor-bits'

export function HistorySection({
  series,
  range,
  isError,
  onRetry,
  onRangeChange,
}: {
  series: { unit: 'minute' | 'hour'; points: MonitorSeriesPoint[] } | undefined
  /** The range is owned by the shell: it is the key of the series query. */
  range: MonitorRange
  isError: boolean
  onRetry: () => void
  onRangeChange: (range: MonitorRange) => void
}) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const seriesPoints = useMemo(() => series?.points ?? [], [series])
  const seriesError = isError
  const refetchSeries = onRetry
  const historySeries: TrendSeries[] = [
    {
      key: 'requests',
      label: t('admin.operations.monitor.requests'),
      color: 'hsl(var(--color-primary))',
      kind: 'area',
    },
    {
      key: 'errors',
      label: t('admin.operations.monitor.errors'),
      color: 'hsl(var(--color-destructive))',
      kind: 'line',
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── History (shared TrendChart; error ≠ empty) ──────────── */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.operations.monitor.history')}</CardTitle>
          <CardDescription>{t('admin.operations.monitor.historyDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <SegmentedControl
            label={t('admin.operations.monitor.history')}
            options={RANGES.map((value) => ({
              value,
              label: t(`admin.operations.monitor.range.${value}`),
            }))}
            value={range}
            onChange={(value) => onRangeChange(value as MonitorRange)}
          />
          {seriesError ? (
            <ErrorState
              message={t('admin.operations.monitor.seriesError')}
              onRetry={() => void refetchSeries()}
            />
          ) : seriesPoints.length === 0 ? (
            <EmptyState
              title={t('admin.operations.monitor.noHistory')}
              description={t('admin.operations.monitor.noHistoryHint')}
            />
          ) : (
            <div className="space-y-3">
              <TrendChart
                data={seriesPoints.map((point) => ({
                  bucket: point.bucket,
                  requests: point.requests,
                  errors: point.errors,
                }))}
                xKey="bucket"
                series={historySeries}
                height={220}
                ariaLabel={t('admin.operations.monitor.history')}
                formatX={(value) => adminDateTime(value, locale)}
                formatValue={(value) => adminNumber(value, locale)}
              />
              <p className="text-xs text-muted-foreground">
                {t('admin.operations.monitor.historySummary', {
                  points: seriesPoints.length,
                  unit: series?.unit ?? '',
                })}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
