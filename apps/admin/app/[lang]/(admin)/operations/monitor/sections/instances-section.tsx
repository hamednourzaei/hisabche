'use client'

// Every instance, online AND offline: an offline worker is a fact, not a gap.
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
import { adminDateTime, adminNumber } from '@/lib/admin-format'
import type { CoreInstanceItem } from '@/hooks/use-admin-monitor'

import { bytes } from '../monitor-bits'

export function InstancesSection({ rows }: { rows: CoreInstanceItem[] }) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const instances = rows

  const instanceColumns: TableColumn<CoreInstanceItem>[] = [
    {
      id: 'instance',
      labelKey: 'admin.operations.monitor.instance',
      locked: true,
      render: (row) => (
        <div className="flex items-center gap-2">
          <span
            className={
              row.online
                ? 'size-2 shrink-0 rounded-full bg-[hsl(var(--color-success))]'
                : 'size-2 shrink-0 rounded-full bg-[hsl(var(--color-destructive))]'
            }
            aria-hidden="true"
          />
          <span dir="ltr" className="font-mono text-xs text-foreground">
            {row.instanceId}
          </span>
        </div>
      ),
      sortValue: (row) => row.instanceId,
    },
    {
      id: 'state',
      labelKey: 'admin.operations.monitor.coreStatus',
      render: (row) => (
        <Badge variant={row.online ? 'default' : 'destructive'} className="text-xs">
          {row.online
            ? t('admin.operations.monitor.online')
            : t('admin.operations.monitor.offline')}
        </Badge>
      ),
      sortValue: (row) => (row.online ? 0 : 1),
    },
    {
      id: 'role',
      labelKey: 'admin.operations.monitor.processRole',
      render: (row) => (
        <span dir="ltr" className="font-mono text-xs">
          {row.processRole}
        </span>
      ),
      sortValue: (row) => row.processRole,
    },
    {
      id: 'cpu',
      labelKey: 'admin.operations.monitor.cpu',
      render: (row) => (
        <span className="tabular-nums">{adminNumber(row.cpuPercent, locale, 1)}%</span>
      ),
      sortValue: (row) => row.cpuPercent,
    },
    {
      id: 'memory',
      labelKey: 'admin.operations.monitor.memory',
      render: (row) => (
        <span className="tabular-nums">{adminNumber(row.memoryPercent, locale, 1)}%</span>
      ),
      sortValue: (row) => row.memoryPercent,
    },
    {
      id: 'rss',
      labelKey: 'admin.operations.monitor.rss',
      showFrom: 'lg',
      render: (row) => <span className="tabular-nums">{bytes(row.rssBytes, locale)}</span>,
      sortValue: (row) => row.rssBytes ?? -1,
    },
    {
      id: 'eventLoop',
      labelKey: 'admin.operations.monitor.eventLoop',
      showFrom: 'md',
      render: (row) => (
        <span className="tabular-nums">{adminNumber(row.eventLoopP99Ms, locale, 1)} ms</span>
      ),
      sortValue: (row) => row.eventLoopP99Ms,
    },
    {
      id: 'inflight',
      labelKey: 'admin.operations.monitor.inflight',
      showFrom: 'md',
      render: (row) => (
        <span className="tabular-nums">{adminNumber(row.inflightRequests, locale)}</span>
      ),
      sortValue: (row) => row.inflightRequests,
    },
    {
      id: 'sockets',
      labelKey: 'admin.operations.monitor.syncSockets',
      showFrom: 'lg',
      render: (row) => <span className="tabular-nums">{adminNumber(row.syncSockets, locale)}</span>,
      sortValue: (row) => row.syncSockets,
    },
    {
      id: 'seen',
      labelKey: 'admin.operations.monitor.lastSeen',
      showFrom: 'md',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {adminDateTime(row.lastSeen, locale)}
        </span>
      ),
      sortValue: (row) => row.lastSeen,
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── Instances (online AND offline, with role + lastSeen) ── */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.operations.monitor.instances')}</CardTitle>
          <CardDescription>{t('admin.operations.monitor.instancesDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            tableId="admin-monitor-instances"
            t={tableT}
            rows={instances}
            columns={instanceColumns}
            rowKey={(row) => row.instanceId}
            caption={t('admin.operations.monitor.instances')}
            minWidthClass="min-w-[860px]"
            cardTone={(row) => (row.online ? undefined : 'destructive')}
            emptyState={<EmptyState title={t('admin.operations.monitor.noInstances')} />}
          />
        </CardContent>
      </Card>
    </div>
  )
}
