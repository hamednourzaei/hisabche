'use client'

// Resolved and open alert events: the history behind the current evaluation.
import { useTranslations } from 'next-intl'
import {
  Badge,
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
import { adminDateTime, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import type { AlertEventItem } from '@/hooks/use-admin-monitor'

export function AlertEventsSection({
  alertEvents,
}: {
  alertEvents: { events: AlertEventItem[] } | undefined
}) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()

  const eventColumns: TableColumn<AlertEventItem>[] = [
    {
      id: 'core',
      labelKey: 'admin.operations.monitor.alertEventCore',
      locked: true,
      render: (row) => (
        <span dir="ltr" className="font-mono text-xs">
          {row.coreId || t('admin.operations.monitor.dbTitle')}
        </span>
      ),
      sortValue: (row) => row.coreId,
    },
    {
      id: 'metric',
      labelKey: 'admin.operations.monitor.alertEventMetric',
      render: (row) => (
        <span dir="ltr" className="font-mono text-xs">
          {row.metric}
        </span>
      ),
      sortValue: (row) => row.metric,
    },
    {
      id: 'value',
      labelKey: 'admin.operations.monitor.alertEventValue',
      render: (row) => (
        <span className="tabular-nums">
          {row.value === null ? UNKNOWN_VALUE : adminNumber(row.value, locale, 2)}
        </span>
      ),
      sortValue: (row) => row.value ?? -1,
    },
    {
      id: 'state',
      labelKey: 'admin.operations.monitor.coreStatus',
      render: (row) => (
        <Badge variant={row.resolvedAt ? 'secondary' : 'destructive'} className="text-xs">
          {row.resolvedAt
            ? t('admin.operations.monitor.eventResolved')
            : t('admin.operations.monitor.eventOpen')}
        </Badge>
      ),
      sortValue: (row) => (row.resolvedAt ? 1 : 0),
    },
    {
      id: 'raised',
      labelKey: 'admin.operations.monitor.raisedAt',
      showFrom: 'md',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {adminDateTime(row.raisedAt, locale)}
        </span>
      ),
      sortValue: (row) => row.raisedAt,
    },
    {
      id: 'resolved',
      labelKey: 'admin.operations.monitor.resolvedAt',
      showFrom: 'lg',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {row.resolvedAt ? adminDateTime(row.resolvedAt, locale) : UNKNOWN_VALUE}
        </span>
      ),
      sortValue: (row) => row.resolvedAt ?? '',
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── Alert event history ─────────────────────────────────── */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.operations.monitor.alertEvents')}</CardTitle>
          <CardDescription>{t('admin.operations.monitor.alertEventsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            tableId="admin-monitor-alert-events"
            t={tableT}
            rows={alertEvents?.events ?? []}
            columns={eventColumns}
            rowKey={(row) => row.id}
            caption={t('admin.operations.monitor.alertEvents')}
            minWidthClass="min-w-[720px]"
            emptyState={<EmptyState title={t('admin.operations.monitor.noAlertEvents')} />}
          />
        </CardContent>
      </Card>
    </div>
  )
}
