'use client'

// Top routes by time and by bytes: the two lists share one column builder.
import { useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  type TableColumn,
} from '@/components/ui'
import { useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import type { MonitorOverviewItem, MonitorRouteItem } from '@/hooks/use-admin-monitor'

import { bytes } from '../monitor-bits'

export function RoutesSection({ overview }: { overview: MonitorOverviewItem | undefined }) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()

  const routeColumns = (kind: 'time' | 'bytes'): TableColumn<MonitorRouteItem>[] => [
    {
      id: 'route',
      labelKey: 'admin.operations.monitor.route',
      locked: true,
      render: (row) => (
        <span dir="ltr" className="block max-w-[260px] truncate font-mono text-xs text-foreground">
          {row.route}
        </span>
      ),
      sortValue: (row) => row.route,
    },
    {
      id: 'method',
      labelKey: 'admin.operations.monitor.method',
      render: (row) => <span className="font-mono text-xs">{row.method}</span>,
      sortValue: (row) => row.method,
    },
    {
      id: 'count',
      labelKey: 'admin.operations.monitor.count',
      render: (row) => <span className="tabular-nums">{adminNumber(row.count, locale)}</span>,
      sortValue: (row) => row.count,
    },
    {
      id: 'measure',
      labelKey:
        kind === 'time' ? 'admin.operations.monitor.totalMs' : 'admin.operations.monitor.bytes',
      align: 'end',
      render: (row) =>
        kind === 'time' ? (
          <span className="tabular-nums">
            {row.totalMs === null || row.totalMs === undefined
              ? UNKNOWN_VALUE
              : `${adminNumber(row.totalMs, locale)} ms`}
          </span>
        ) : (
          <span className="tabular-nums">{bytes(row.bytes ?? null, locale)}</span>
        ),
      sortValue: (row) => (kind === 'time' ? (row.totalMs ?? 0) : (row.bytes ?? 0)),
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── Top routes ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="text-start">
            <CardTitle>{t('admin.operations.monitor.topByTime')}</CardTitle>
            <CardDescription>{t('admin.operations.monitor.topByTimeDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              tableId="admin-monitor-top-time"
              t={tableT}
              rows={overview?.topRoutesByTime ?? []}
              columns={routeColumns('time')}
              rowKey={(row) => `${row.method}-${row.route}`}
              caption={t('admin.operations.monitor.topByTime')}
              minWidthClass="min-w-[560px]"
              emptyState={<EmptyState title={t('admin.operations.monitor.noTraffic')} />}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="text-start">
            <CardTitle>{t('admin.operations.monitor.topByBytes')}</CardTitle>
            <CardDescription>{t('admin.operations.monitor.topByBytesDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              tableId="admin-monitor-top-bytes"
              t={tableT}
              rows={overview?.topRoutesByBytes ?? []}
              columns={routeColumns('bytes')}
              rowKey={(row) => `${row.method}-${row.route}`}
              caption={t('admin.operations.monitor.topByBytes')}
              minWidthClass="min-w-[560px]"
              emptyState={<EmptyState title={t('admin.operations.monitor.noTraffic')} />}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
