'use client'

// Core pressure ranking + the CSV/JSON export of the raw samples. Search,
// group filter and export range belong to this card only, so they live here.
import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Download, Loader2 } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Input,
  Label,
  Skeleton,
  TableFilterSelect,
  type TableColumn,
} from '@/components/ui'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import {
  downloadCoreExport,
  type CorePressureItem,
  type MonitorRange,
} from '@/hooks/use-admin-monitor'

import { CORE_GROUPS, CoreStatusBadge, RANGES, TrendMark, percentileText } from '../monitor-bits'

export function CoresSection({
  rows,
  isLoading,
  isError,
  onRetry,
  onOpenCore,
}: {
  rows: CorePressureItem[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  onOpenCore: (id: string) => void
}) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const coresError = isError
  const coresLoading = isLoading
  const refetchCores = onRetry
  const setOpenCoreId = onOpenCore
  const [coreSearch, setCoreSearch] = useState('')
  const [coreGroup, setCoreGroup] = useState('all')
  const [exportRange, setExportRange] = useState<MonitorRange>('24h')
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null)
  const [exportFailed, setExportFailed] = useState(false)

  // Highest pressure first; UNKNOWN cores sink to the bottom but stay visible.
  const rankedCores = useMemo(() => {
    const query = coreSearch.trim().toLowerCase()
    return rows
      .filter((core) => coreGroup === 'all' || core.group === coreGroup)
      .filter(
        (core) =>
          query === '' ||
          core.id.toLowerCase().includes(query) ||
          core.owner.toLowerCase().includes(query),
      )
      .slice()
      .sort((a, b) => (b.pressure ?? -1) - (a.pressure ?? -1))
  }, [rows, coreSearch, coreGroup])

  const handleExport = async (format: 'csv' | 'json') => {
    setExporting(format)
    setExportFailed(false)
    try {
      await downloadCoreExport(exportRange, format)
    } catch {
      setExportFailed(true)
    } finally {
      setExporting(null)
    }
  }

  const coreColumns: TableColumn<CorePressureItem>[] = [
    {
      id: 'core',
      labelKey: 'admin.operations.monitor.core',
      locked: true,
      render: (row) => (
        <div className="space-y-0.5">
          <span dir="ltr" className="block font-mono text-xs font-semibold text-foreground">
            {row.id}
          </span>
          <span className="block text-xs text-muted-foreground">
            {t(`admin.operations.monitor.groups.${row.group}`)}
          </span>
        </div>
      ),
      sortValue: (row) => row.id,
    },
    {
      id: 'status',
      labelKey: 'admin.operations.monitor.coreStatus',
      render: (row) => (
        <div className="space-y-0.5">
          <CoreStatusBadge status={row.status} />
          {/* Which window the verdict describes: live 5 minutes, or the
                24-hour fallback for a core with no traffic right now. */}
          <span className="block whitespace-nowrap text-xs text-muted-foreground">
            {row.windowMinutes >= 24 * 60
              ? t('admin.operations.monitor.window24h')
              : t('admin.operations.monitor.window5m')}
          </span>
        </div>
      ),
      sortValue: (row) => row.status,
    },
    {
      id: 'pressure',
      labelKey: 'admin.operations.monitor.pressure',
      render: (row) => (
        <span className="inline-flex items-center gap-1 tabular-nums">
          {row.pressure === null ? UNKNOWN_VALUE : adminNumber(row.pressure, locale)}
          <TrendMark trend={row.trend} />
        </span>
      ),
      sortValue: (row) => row.pressure ?? -1,
    },
    {
      id: 'calls',
      labelKey: 'admin.operations.monitor.callsPerMin',
      showFrom: 'md',
      render: (row) => (
        <span className="tabular-nums">
          {row.callsPerMin === null ? UNKNOWN_VALUE : adminNumber(row.callsPerMin, locale, 1)}
        </span>
      ),
      sortValue: (row) => row.callsPerMin ?? -1,
    },
    {
      id: 'success',
      labelKey: 'admin.operations.monitor.successRate',
      showFrom: 'lg',
      render: (row) => (
        <span className="tabular-nums">
          {row.successRate === null ? UNKNOWN_VALUE : `${adminNumber(row.successRate, locale, 1)}%`}
        </span>
      ),
      sortValue: (row) => row.successRate ?? -1,
    },
    {
      id: 'errorRate',
      labelKey: 'admin.operations.monitor.coreErrorRate',
      render: (row) => (
        <span className="tabular-nums">
          {row.errorRate === null ? UNKNOWN_VALUE : `${adminNumber(row.errorRate, locale, 2)}%`}
        </span>
      ),
      sortValue: (row) => row.errorRate ?? -1,
    },
    {
      id: 'p50',
      labelKey: 'admin.operations.monitor.p50',
      showFrom: 'lg',
      render: (row) => <span className="tabular-nums">{percentileText(row.p50, locale)}</span>,
      sortValue: (row) => row.p50?.value ?? -1,
    },
    {
      id: 'p95',
      labelKey: 'admin.operations.monitor.p95',
      showFrom: 'md',
      render: (row) => <span className="tabular-nums">{percentileText(row.p95, locale)}</span>,
      sortValue: (row) => row.p95?.value ?? -1,
    },
    {
      id: 'p99',
      labelKey: 'admin.operations.monitor.p99',
      showFrom: 'lg',
      render: (row) => <span className="tabular-nums">{percentileText(row.p99, locale)}</span>,
      sortValue: (row) => row.p99?.value ?? -1,
    },
    {
      id: 'inflight',
      labelKey: 'admin.operations.monitor.inFlight',
      showFrom: 'lg',
      render: (row) => <span className="tabular-nums">{adminNumber(row.inflightMax, locale)}</span>,
      sortValue: (row) => row.inflightMax,
    },
    {
      id: 'queue',
      labelKey: 'admin.operations.monitor.queue',
      render: (row) => (
        <span className="tabular-nums">
          {row.queueDepth === null ? UNKNOWN_VALUE : adminNumber(row.queueDepth, locale)}
        </span>
      ),
      sortValue: (row) => row.queueDepth ?? -1,
    },
    {
      id: 'retry',
      labelKey: 'admin.operations.monitor.retry',
      showFrom: 'lg',
      render: (row) => (
        <span className="tabular-nums">
          {row.retryCount === null ? UNKNOWN_VALUE : adminNumber(row.retryCount, locale)}
        </span>
      ),
      sortValue: (row) => row.retryCount ?? -1,
    },
    {
      id: 'depWait',
      labelKey: 'admin.operations.monitor.depWait',
      showFrom: 'lg',
      render: (row) => (
        <span className="tabular-nums">
          {row.dependencyWaitAvgMs === null
            ? UNKNOWN_VALUE
            : `${adminNumber(row.dependencyWaitAvgMs, locale, 1)} ms`}
        </span>
      ),
      sortValue: (row) => row.dependencyWaitAvgMs ?? -1,
    },
    {
      id: 'lastSample',
      labelKey: 'admin.operations.monitor.lastSample',
      showFrom: 'md',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {row.lastSample ? adminDateTime(row.lastSample, locale) : UNKNOWN_VALUE}
        </span>
      ),
      sortValue: (row) => row.lastSample ?? '',
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── Core pressure ranking ───────────────────────────────── */}
      <Card>
        <CardHeader className="text-start">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{t('admin.operations.monitor.coresTitle')}</CardTitle>
              <CardDescription>{t('admin.operations.monitor.coresDesc')}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <TableFilterSelect
                label={t('admin.operations.monitor.exportRange')}
                value={exportRange}
                onChange={(value) => setExportRange(value as MonitorRange)}
                options={RANGES.map((value) => ({
                  value,
                  label: t(`admin.operations.monitor.range.${value}`),
                }))}
              />
              {(['csv', 'json'] as const).map((format) => (
                <Button
                  key={format}
                  variant="outline"
                  size="sm"
                  disabled={exporting !== null}
                  onClick={() => void handleExport(format)}
                >
                  {exporting === format ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="size-4" aria-hidden="true" />
                  )}
                  {format === 'csv'
                    ? t('admin.operations.monitor.downloadCsv')
                    : t('admin.operations.monitor.downloadJson')}
                </Button>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('admin.operations.monitor.exportHint')}
          </p>
          {exportFailed && (
            <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
              {t('admin.operations.monitor.downloadFailed')}
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-56 flex-1">
              <Label htmlFor="core-search" className="sr-only">
                {t('admin.operations.monitor.coreSearch')}
              </Label>
              <Input
                id="core-search"
                value={coreSearch}
                placeholder={t('admin.operations.monitor.coreSearchPlaceholder')}
                onChange={(event) => setCoreSearch(event.target.value)}
              />
            </div>
            <TableFilterSelect
              label={t('admin.operations.monitor.coreGroup')}
              value={coreGroup}
              onChange={setCoreGroup}
              options={[
                { value: 'all', label: t('admin.operations.monitor.allGroups') },
                ...CORE_GROUPS.map((group) => ({
                  value: group,
                  label: t(`admin.operations.monitor.groups.${group}`),
                })),
              ]}
            />
          </div>
          {coresError ? (
            <ErrorState
              message={t('admin.operations.monitor.coresError')}
              onRetry={() => void refetchCores()}
            />
          ) : coresLoading ? (
            <Skeleton className="h-48 rounded-xl" />
          ) : (
            <DataTable
              tableId="admin-monitor-cores"
              t={tableT}
              rows={rankedCores}
              columns={coreColumns}
              rowKey={(row) => row.id}
              onRowClick={(row) => setOpenCoreId(row.id)}
              caption={t('admin.operations.monitor.coresTitle')}
              minWidthClass="min-w-[960px]"
              cardTone={(row) =>
                row.status === 'critical'
                  ? 'destructive'
                  : row.status === 'warning'
                    ? 'warning'
                    : undefined
              }
              emptyState={<EmptyState title={t('admin.operations.monitor.noCores')} />}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
