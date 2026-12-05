'use client'

import { useTranslations } from 'next-intl'
import { Badge, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminSecurityEvents } from '@/hooks/use-admin-security'
import { type AdminSecurityEventItem } from '@/hooks/use-admin-security'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'

// ─── TAB 4: SECURITY EVENTS ─────────────────────────────────────────

export function EventsTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminSecurityEvents({ limit: 50 })
  const events = data?.events ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<AdminSecurityEventItem>[] = [
    {
      id: 'when',
      labelKey: 'admin.security.when',
      render: (ev) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {adminDateTime(ev.createdAt, locale)}
        </span>
      ),
      sortValue: (ev) => ev.createdAt,
    },
    {
      id: 'type',
      labelKey: 'admin.security.eventType',
      render: (ev) => <EventBadge eventType={ev.eventType} />,
      sortValue: (ev) => ev.eventType,
    },
    {
      id: 'actor',
      labelKey: 'admin.security.actor',
      render: (ev) => (
        <span className="text-xs font-medium text-foreground">
          {ev.adminEmail ?? UNKNOWN_VALUE}
        </span>
      ),
      sortValue: (ev) => ev.adminEmail,
    },
    {
      id: 'ip',
      labelKey: 'admin.security.ip',
      showFrom: 'md',
      render: (ev) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {ev.ipAddress ?? UNKNOWN_VALUE}
        </span>
      ),
    },
    {
      id: 'details',
      labelKey: 'admin.security.details',
      showFrom: 'lg',
      render: (ev) => (
        <pre dir="ltr" className="max-w-[240px] truncate rounded bg-muted/40 p-1 text-xs">
          {JSON.stringify(ev.details)}
        </pre>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.security.eventsError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-security-events"
          t={tableT}
          rows={events}
          columns={columns}
          rowKey={(ev) => ev.id}
          caption={t('admin.hubs.security.events')}
          emptyState={
            <EmptyState
              title={t('admin.security.noEvents')}
              description={t('admin.security.noEventsHint')}
            />
          }
        />
      )}
    </div>
  )
}

export function EventBadge({ eventType }: { eventType: string }) {
  let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'secondary'
  if (eventType === 'UNAUTHORIZED_ACCESS' || eventType.includes('FAIL')) {
    variant = 'destructive'
  } else if (eventType === 'STEP_UP_PASSED') {
    variant = 'default'
  } else if (eventType === 'STEP_UP_REQUIRED') {
    variant = 'outline'
  }
  return (
    <Badge variant={variant} className="font-mono text-xs">
      {eventType}
    </Badge>
  )
}
