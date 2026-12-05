'use client'

// Database vitals. An unavailable database is said in words with its reason,
// never drawn as a row of zeros.
import { useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  KpiCard,
  KpiGrid,
  Skeleton,
  type TableColumn,
} from '@/components/ui'
import { useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import type { MonitorStatementItem, MonitorVitalsItem } from '@/hooks/use-admin-monitor'

import { bytes } from '../monitor-bits'

export function DatabaseSection({ vitals }: { vitals: MonitorVitalsItem | undefined }) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()

  const statementColumns: TableColumn<MonitorStatementItem>[] = [
    {
      id: 'query',
      labelKey: 'admin.operations.monitor.query',
      locked: true,
      render: (row) => (
        <span dir="ltr" className="block max-w-[420px] truncate font-mono text-xs text-foreground">
          {row.query}
        </span>
      ),
      sortValue: (row) => row.query,
    },
    {
      id: 'calls',
      labelKey: 'admin.operations.monitor.calls',
      align: 'end',
      render: (row) => <span className="tabular-nums">{adminNumber(row.calls, locale)}</span>,
      sortValue: (row) => row.calls,
    },
    {
      id: 'totalMs',
      labelKey: 'admin.operations.monitor.totalMs',
      align: 'end',
      render: (row) => <span className="tabular-nums">{adminNumber(row.total_ms, locale, 1)}</span>,
      sortValue: (row) => row.total_ms,
    },
    {
      id: 'meanMs',
      labelKey: 'admin.operations.monitor.meanMs',
      align: 'end',
      render: (row) => <span className="tabular-nums">{adminNumber(row.mean_ms, locale, 2)}</span>,
      sortValue: (row) => row.mean_ms,
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── Database ────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.operations.monitor.dbTitle')}</CardTitle>
          <CardDescription>{t('admin.operations.monitor.dbDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {!vitals ? (
            <Skeleton className="h-24 rounded-xl" />
          ) : !vitals.available ? (
            <EmptyState
              title={t('admin.operations.monitor.dbUnavailable')}
              description={vitals.reason ?? UNKNOWN_VALUE}
            />
          ) : (
            <KpiGrid className="lg:grid-cols-6">
              <KpiCard
                label={t('admin.operations.monitor.dbSize')}
                value={bytes(vitals.databaseSizeBytes, locale)}
              />
              <KpiCard
                label={t('admin.operations.monitor.connections')}
                value={
                  vitals.connections
                    ? `${adminNumber(vitals.connections.total, locale)} / ${adminNumber(vitals.connections.max, locale)}`
                    : UNKNOWN_VALUE
                }
              />
              <KpiCard
                label={t('admin.operations.monitor.cacheHit')}
                value={
                  vitals.cacheHitRatio === null
                    ? UNKNOWN_VALUE
                    : `${(vitals.cacheHitRatio * 100).toFixed(2)}%`
                }
              />
              <KpiCard
                label={t('admin.operations.monitor.replicationLag')}
                value={
                  vitals.replicationLagSeconds === null
                    ? t('admin.operations.monitor.noReplica')
                    : `${adminNumber(vitals.replicationLagSeconds, locale, 1)} s`
                }
              />
              <KpiCard
                label={t('admin.operations.monitor.waitingLocks')}
                value={
                  vitals.waitingLocks === null
                    ? UNKNOWN_VALUE
                    : adminNumber(vitals.waitingLocks, locale)
                }
              />
              <KpiCard
                label={t('admin.operations.monitor.longestTransaction')}
                value={
                  vitals.longestTransactionSeconds === null
                    ? UNKNOWN_VALUE
                    : `${adminNumber(vitals.longestTransactionSeconds, locale, 1)} s`
                }
              />
            </KpiGrid>
          )}

          {vitals?.statementsUnavailableReason && (
            <p className="mt-4 text-xs text-muted-foreground">
              {t('admin.operations.monitor.statementsUnavailable')}:{' '}
              {vitals.statementsUnavailableReason}
            </p>
          )}

          {vitals?.statements && vitals.statements.length > 0 && (
            <div className="mt-4">
              <DataTable
                tableId="admin-monitor-statements"
                t={tableT}
                rows={vitals.statements}
                columns={statementColumns}
                rowKey={(row, index) => `${index}-${row.calls}`}
                caption={t('admin.operations.monitor.topStatements')}
                minWidthClass="min-w-[640px]"
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
