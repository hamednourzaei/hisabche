'use client'

// System overview: the live connection, the KPI row and the database verdict.
import { useTranslations } from 'next-intl'
import { Activity, AlertTriangle, Building2, Database, Server, Users } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  KpiCard,
  KpiGrid,
} from '@/components/ui'
import type { MonitorStreamStatus } from '@/lib/monitor-stream'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import type {
  CoreInstanceItem,
  CoreSnapshot,
  MonitorOverviewItem,
  MonitorVitalsItem,
} from '@/hooks/use-admin-monitor'

import { bytes, percent } from '../monitor-bits'

export function OverviewSection({
  stream,
  overview,
  vitals,
  counts,
  instances,
  isLoading,
  onRefresh,
}: {
  stream: MonitorStreamStatus & { reconnect: () => void }
  overview: MonitorOverviewItem | undefined
  vitals: MonitorVitalsItem | undefined
  counts: CoreSnapshot['counts'] | undefined
  instances: CoreInstanceItem[]
  isLoading: boolean
  onRefresh: () => void
}) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const refetch = onRefresh
  const onlineInstances = instances.filter((instance) => instance.online)
  const workers = onlineInstances.filter((instance) => instance.processRole !== 'api')
  const connectionVariant =
    stream.state === 'connected'
      ? 'default'
      : stream.state === 'fallback' || stream.state === 'reconnecting'
        ? 'outline'
        : 'secondary'

  return (
    <div className="space-y-6">
      {/* ── System overview ─────────────────────────────────────── */}
      <Card>
        <CardHeader className="text-start">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{t('admin.operations.monitor.title')}</CardTitle>
              <CardDescription>{t('admin.operations.monitor.description')}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span role="status" aria-live="polite" className="flex items-center gap-2">
                <Badge variant={connectionVariant} className="text-xs">
                  {t(`admin.operations.monitor.connection.${stream.state}`)}
                </Badge>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {t('admin.operations.monitor.lastEvent')}:{' '}
                  {stream.lastEventAt
                    ? adminDateTime(new Date(stream.lastEventAt).toISOString(), locale)
                    : UNKNOWN_VALUE}
                </span>
              </span>
              {stream.state !== 'connected' && (
                <Button variant="outline" size="sm" onClick={stream.reconnect}>
                  {t('admin.operations.monitor.reconnect')}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                {t('admin.operations.monitor.refresh')}
              </Button>
            </div>
          </div>
          {stream.state === 'fallback' && (
            <p className="text-xs text-muted-foreground">
              {t('admin.operations.monitor.fallbackHint')}
            </p>
          )}
        </CardHeader>
        <CardContent>
          {isLoading || !overview ? (
            <KpiGrid className="lg:grid-cols-6">
              {Array.from({ length: 12 }, (_, index) => (
                <KpiCard key={index} label="" value="" isLoading />
              ))}
            </KpiGrid>
          ) : (
            <KpiGrid className="lg:grid-cols-6">
              <KpiCard
                label={t('admin.operations.monitor.onlineUsers')}
                value={overview.onlineUsers}
                icon={Users}
              />
              <KpiCard
                label={t('admin.operations.monitor.onlineWorkspaces')}
                value={overview.onlineWorkspaces}
                icon={Building2}
              />
              <KpiCard
                label={t('admin.operations.monitor.requests')}
                value={overview.requests}
                icon={Activity}
              />
              <KpiCard
                label={t('admin.operations.monitor.errorRate')}
                value={percent(overview.errors5xx, overview.requests)}
                icon={AlertTriangle}
                hint={`${adminNumber(overview.errors5xx, locale)} / ${adminNumber(overview.requests, locale)}`}
              />
              <KpiCard
                label={t('admin.operations.monitor.bandwidth')}
                value={bytes(overview.bytesOut, locale)}
                hint={
                  overview.bytesUnknownRows > 0
                    ? t('admin.operations.monitor.bandwidthUnknown', {
                        count: overview.bytesUnknownRows,
                      })
                    : undefined
                }
              />
              <KpiCard
                label={t('admin.operations.monitor.instancesOnline')}
                value={onlineInstances.length}
                icon={Server}
                hint={`${t('admin.operations.monitor.workersOnline')}: ${adminNumber(workers.length, locale)}`}
              />
              <KpiCard
                label={t('admin.operations.monitor.coresHealthy')}
                value={counts ? counts.healthy : UNKNOWN_VALUE}
                tone="success"
              />
              <KpiCard
                label={t('admin.operations.monitor.coresWarning')}
                value={counts ? counts.warning : UNKNOWN_VALUE}
                tone="warning"
              />
              <KpiCard
                label={t('admin.operations.monitor.coresCritical')}
                value={counts ? counts.critical : UNKNOWN_VALUE}
                tone="destructive"
              />
              <KpiCard
                label={t('admin.operations.monitor.coresUnknown')}
                value={counts ? counts.unknown : UNKNOWN_VALUE}
              />
              <KpiCard
                label={t('admin.operations.monitor.dbTitle')}
                value={
                  vitals?.available
                    ? t('admin.operations.monitor.state.ok')
                    : t('admin.operations.monitor.dbUnavailable')
                }
                icon={Database}
              />
              <KpiCard
                label={t('admin.operations.monitor.waitingLocks')}
                value={
                  vitals?.waitingLocks === null || vitals?.waitingLocks === undefined
                    ? UNKNOWN_VALUE
                    : adminNumber(vitals.waitingLocks, locale)
                }
              />
            </KpiGrid>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
