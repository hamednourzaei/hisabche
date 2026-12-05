'use client'

import { useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Skeleton,
  TableColumn,
} from '@/components/ui'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'
import { useAdminAiAudit, type AiAuditItem } from '@/hooks/use-admin-ai-admin'

// ─── Section: audit trail ────────────────────────────────────────────────

export function AuditSection() {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const { data, isLoading, isError, refetch } = useAdminAiAudit()

  const columns: TableColumn<AiAuditItem>[] = [
    {
      id: 'event',
      labelKey: 'admin.ai.audit.event',
      locked: true,
      render: (row) => (
        <span dir="ltr" className="font-mono text-xs">
          {row.eventType}
        </span>
      ),
      sortValue: (row) => row.eventType,
    },
    {
      id: 'actor',
      labelKey: 'admin.ai.audit.actor',
      render: (row) => <span dir="ltr">{row.adminEmail ?? UNKNOWN_VALUE}</span>,
      sortValue: (row) => row.adminEmail ?? '',
    },
    {
      id: 'at',
      labelKey: 'admin.ai.audit.at',
      render: (row) => <span className="tabular-nums">{adminDateTime(row.createdAt, locale)}</span>,
      sortValue: (row) => row.createdAt,
    },
    {
      id: 'details',
      labelKey: 'admin.ai.audit.details',
      render: (row) => (
        <span
          dir="ltr"
          className="block max-w-[320px] truncate font-mono text-xs"
          title={JSON.stringify(row.details)}
        >
          {JSON.stringify(row.details)}
        </span>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader className="text-start">
        <CardTitle>{t('admin.ai.audit.title')}</CardTitle>
        <CardDescription>{t('admin.ai.audit.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState message={t('admin.ai.audit.loadFailed')} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <Skeleton className="h-10 rounded-lg" />
        ) : (
          <DataTable
            tableId="admin-ai-audit"
            t={tableT}
            rows={data ?? []}
            columns={columns}
            rowKey={(row) => row.id}
            caption={t('admin.ai.audit.title')}
            emptyState={
              <EmptyState
                title={t('admin.ai.audit.empty')}
                description={t('admin.ai.audit.emptyHint')}
              />
            }
          />
        )}
      </CardContent>
    </Card>
  )
}
