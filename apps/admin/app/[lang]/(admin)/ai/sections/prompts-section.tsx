'use client'

import { useTranslations } from 'next-intl'
import {
  Button,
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
import { adminDateTime, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import { useAdminAiPrompts, type AiPromptVersionItem } from '@/hooks/use-admin-ai-admin'

// ─── Section: prompt history ─────────────────────────────────────────────

export function PromptsSection({ onUse }: { onUse: (content: string) => void }) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const { data, isLoading, isError, refetch } = useAdminAiPrompts()

  const columns: TableColumn<AiPromptVersionItem>[] = [
    {
      id: 'version',
      labelKey: 'admin.ai.prompts.version',
      locked: true,
      align: 'end',
      render: (row) => <span className="tabular-nums">{adminNumber(row.version, locale)}</span>,
      sortValue: (row) => row.version,
    },
    {
      id: 'createdAt',
      labelKey: 'admin.ai.prompts.createdAt',
      render: (row) => <span className="tabular-nums">{adminDateTime(row.createdAt, locale)}</span>,
      sortValue: (row) => row.createdAt,
    },
    {
      id: 'createdBy',
      labelKey: 'admin.ai.prompts.createdBy',
      render: (row) => <span dir="ltr">{row.createdBy ?? UNKNOWN_VALUE}</span>,
      sortValue: (row) => row.createdBy ?? '',
    },
    {
      id: 'content',
      labelKey: 'admin.ai.prompts.content',
      render: (row) => (
        <span className="block max-w-[360px] whitespace-pre-wrap break-words text-xs">
          {row.content}
        </span>
      ),
    },
    {
      id: 'actions',
      labelKey: 'admin.ai.prompts.actions',
      align: 'end',
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => onUse(row.content)}>
          {t('admin.ai.prompts.use')}
        </Button>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader className="text-start">
        <CardTitle>{t('admin.ai.prompts.title')}</CardTitle>
        <CardDescription>{t('admin.ai.prompts.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState message={t('admin.ai.prompts.loadFailed')} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <Skeleton className="h-10 rounded-lg" />
        ) : (
          <DataTable
            tableId="admin-ai-prompts"
            t={tableT}
            rows={data ?? []}
            columns={columns}
            rowKey={(row) => String(row.version)}
            caption={t('admin.ai.prompts.title')}
            emptyState={
              <EmptyState
                title={t('admin.ai.prompts.empty')}
                description={t('admin.ai.prompts.emptyHint')}
              />
            }
          />
        )}
      </CardContent>
    </Card>
  )
}
