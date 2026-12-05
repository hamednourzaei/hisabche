'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Skeleton,
  TableColumn,
} from '@/components/ui'
import { useAdminAuditLogs } from '@/hooks/use-admin-security'
import { type AdminAuditLogItem } from '@/hooks/use-admin-security'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'

// ─── TAB 1: AUDIT LOGS ──────────────────────────────────────────────

export function AuditTabContent() {
  const t = useTranslations()
  const [search, setSearch] = useState('')
  const [selectedLog, setSelectedLog] = useState<AdminAuditLogItem | null>(null)

  const { data, isLoading, isError, refetch } = useAdminAuditLogs({
    search: search.trim() || undefined,
    limit: 50,
  })

  const logs = data?.logs ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<AdminAuditLogItem>[] = [
    {
      id: 'when',
      labelKey: 'admin.auditLogs.when',
      render: (log) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {adminDateTime(log.created_at, locale)}
        </span>
      ),
      sortValue: (log) => log.created_at,
    },
    {
      id: 'action',
      labelKey: 'admin.auditLogs.action',
      render: (log) => <ActionBadge action={log.action} />,
      sortValue: (log) => log.action,
    },
    {
      id: 'entity',
      labelKey: 'admin.auditLogs.entity',
      render: (log) => (
        <div className="text-xs">
          <div className="font-medium text-foreground">{log.entity_type}</div>
          {log.entity_id && (
            <div dir="ltr" className="max-w-[140px] truncate font-mono text-muted-foreground">
              {log.entity_id}
            </div>
          )}
        </div>
      ),
      sortValue: (log) => log.entity_type,
    },
    {
      id: 'reason',
      labelKey: 'admin.auditLogs.reason',
      render: (log) => (
        <span className="block max-w-[200px] truncate text-xs text-muted-foreground">
          {log.reason ?? UNKNOWN_VALUE}
        </span>
      ),
    },
    {
      id: 'ip',
      labelKey: 'admin.auditLogs.ip',
      showFrom: 'md',
      render: (log) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {log.ip_address ?? UNKNOWN_VALUE}
        </span>
      ),
    },
    {
      id: 'details',
      labelKey: 'admin.auditLogs.details',
      align: 'end',
      locked: true,
      render: (log) => (
        <Button variant="ghost" size="sm" onClick={() => setSelectedLog(log)}>
          {t('admin.auditLogs.viewDiff')}
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="text-xs text-muted-foreground">
        {t('admin.auditLogs.totalCount', { count: data?.total ?? 0 })}
      </div>

      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.auditLogs.loadError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-audit-logs"
          t={tableT}
          rows={logs}
          columns={columns}
          rowKey={(log) => log.id}
          searchValue={search}
          onSearchChange={setSearch}
          caption={t('admin.auditLogs.title')}
          emptyState={
            <EmptyState
              title={search.trim() ? t('admin.empty.noneOnPage') : t('admin.auditLogs.empty')}
              description={
                search.trim() ? t('admin.empty.noneOnPageHint') : t('admin.auditLogs.emptyHint')
              }
            />
          }
        />
      )}

      {/* Before / After Diff Sheet */}
      <Sheet open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <SheetContent side="end" className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader className="text-start">
            <SheetTitle>{t('admin.auditLogs.diffTitle')}</SheetTitle>
          </SheetHeader>
          {selectedLog && (
            <div className="mt-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-muted/40">
                <div>
                  <span className="text-muted-foreground">{t('admin.auditLogs.action')}: </span>
                  <span className="font-semibold text-foreground">{selectedLog.action}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">ID: </span>
                  <span dir="ltr" className="font-mono">
                    {selectedLog.id}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">{t('admin.auditLogs.requestId')}: </span>
                  <span dir="ltr" className="font-mono">
                    {selectedLog.request_id ?? '—'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t('admin.auditLogs.correlationId')}:{' '}
                  </span>
                  <span dir="ltr" className="font-mono">
                    {selectedLog.correlation_id ?? '—'}
                  </span>
                </div>
              </div>

              {selectedLog.reason && (
                <div className="p-3 rounded-lg border border-border">
                  <div className="font-semibold text-foreground mb-1">
                    {t('admin.auditLogs.reason')}:
                  </div>
                  <div className="text-muted-foreground">{selectedLog.reason}</div>
                </div>
              )}

              <div className="space-y-2">
                <div className="font-semibold text-foreground">
                  {t('admin.auditLogs.beforeData')}:
                </div>
                <pre
                  dir="ltr"
                  className="p-3 rounded-lg bg-muted font-mono text-xs overflow-x-auto text-start"
                >
                  {selectedLog.old_data ? JSON.stringify(selectedLog.old_data, null, 2) : 'null'}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-foreground">
                  {t('admin.auditLogs.afterData')}:
                </div>
                <pre
                  dir="ltr"
                  className="p-3 rounded-lg bg-muted font-mono text-xs overflow-x-auto text-start"
                >
                  {selectedLog.new_data ? JSON.stringify(selectedLog.new_data, null, 2) : 'null'}
                </pre>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

export function ActionBadge({ action }: { action: string }) {
  const lower = action.toLowerCase()
  let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'secondary'
  if (lower.includes('delete') || lower.includes('revoke') || lower.includes('ban')) {
    variant = 'destructive'
  } else if (lower.includes('create') || lower.includes('insert')) {
    variant = 'default'
  }
  return (
    <Badge variant={variant} className="font-mono text-xs">
      {action}
    </Badge>
  )
}
