'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  Skeleton,
  TableColumn,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui'
import { useAdminOfflineLogs } from '@/hooks/use-admin-offline'
import { type OfflineLogRecord } from '@/hooks/use-admin-offline'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'

// ─── TAB 3: LICENCE LOG (APPEND-ONLY) ───────────────────────────────

export function LicenseLogTabContent() {
  const t = useTranslations()
  const [selectedLog, setSelectedLog] = useState<OfflineLogRecord | null>(null)
  const { data, isLoading, isError, refetch } = useAdminOfflineLogs()
  const logs = data?.logs ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<OfflineLogRecord>[] = [
    {
      id: 'when',
      labelKey: 'admin.offline.when',
      render: (l) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {adminDateTime(l.created_at, locale)}
        </span>
      ),
      sortValue: (l) => l.created_at,
    },
    {
      id: 'event',
      labelKey: 'admin.offline.event',
      render: (l) => <LogEventBadge event={l.event} />,
      sortValue: (l) => l.event,
    },
    {
      id: 'licenseId',
      labelKey: 'admin.offline.licenseId',
      showFrom: 'md',
      render: (l) => (
        <span
          dir="ltr"
          className="block max-w-[120px] truncate font-mono text-xs text-muted-foreground"
        >
          {l.license_id.slice(0, 13)}…
        </span>
      ),
    },
    {
      id: 'reason',
      labelKey: 'admin.offline.reason',
      showFrom: 'md',
      render: (l) => (
        <span className="block max-w-[180px] truncate text-muted-foreground">
          {l.reason ?? UNKNOWN_VALUE}
        </span>
      ),
    },
    {
      id: 'ip',
      labelKey: 'admin.offline.ip',
      showFrom: 'lg',
      render: (l) => (
        <span className="tabular-nums font-mono text-muted-foreground">
          {l.ip_address ?? UNKNOWN_VALUE}
        </span>
      ),
    },
    {
      id: 'evidence',
      labelKey: 'admin.offline.evidence',
      align: 'end',
      locked: true,
      render: (l) =>
        l.evidence ? (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`${t('admin.offline.viewEvidence')} — ${l.license_id.slice(0, 13)}…`}
            onClick={() => setSelectedLog(l)}
          >
            {t('admin.offline.viewEvidence')}
          </Button>
        ) : (
          <span className="text-muted-foreground">{UNKNOWN_VALUE}</span>
        ),
    },
  ]

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.offline.logsError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-offline-log"
          t={tableT}
          rows={logs}
          columns={columns}
          rowKey={(l) => l.id}
          caption={t('admin.hubs.offline.log')}
          minWidthClass="min-w-[860px]"
          emptyState={
            <EmptyState
              title={t('admin.offline.emptyLogs')}
              description={t('admin.offline.emptyLogsHint')}
            />
          }
        />
      )}

      {/* Evidence Sheet */}
      <Sheet open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <SheetContent side="end" className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader className="text-start">
            <SheetTitle>{t('admin.offline.evidenceTitle')}</SheetTitle>
          </SheetHeader>
          {selectedLog && (
            <div className="mt-4 space-y-3 text-xs">
              <div className="p-3 bg-muted/40 rounded-lg space-y-1">
                <div>
                  <span className="text-muted-foreground">{t('admin.offline.event')}:</span>{' '}
                  <span className="font-semibold">{selectedLog.event}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">{t('admin.offline.reason')}:</span>{' '}
                  <span>{selectedLog.reason ?? '—'}</span>
                </div>
              </div>
              <pre
                dir="ltr"
                className="p-3 rounded-lg bg-muted font-mono text-xs overflow-x-auto text-start"
              >
                {JSON.stringify(selectedLog.evidence, null, 2)}
              </pre>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

export function LogEventBadge({ event }: { event: string }) {
  let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'secondary'
  if (event === 'ban' || event === 'revoke') variant = 'destructive'
  if (event === 'issue' || event === 'activate') variant = 'default'
  if (event === 'unban') variant = 'outline'
  return (
    <Badge variant={variant} className="text-xs font-mono">
      {event}
    </Badge>
  )
}
