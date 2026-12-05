'use client'

// ============================================
// Background jobs — retry a failed job with a second factor.
// ============================================

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import { Badge, Button, DataTable, EmptyState, Skeleton, type TableColumn } from '@/components/ui'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import {
  useAdminBackgroundJobs,
  useRetryBackgroundJob,
  type BackgroundJobItem,
} from '@/hooks/use-admin-ops'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'

// ─── TAB 3: BACKGROUND JOBS ─────────────────────────────────────────

export function BackgroundJobsTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminBackgroundJobs()
  const { mutateAsync: retryJob } = useRetryBackgroundJob()
  const [targetJob, setTargetJob] = useState<BackgroundJobItem | null>(null)

  const jobs = data?.jobs ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<BackgroundJobItem>[] = [
    {
      id: 'jobType',
      labelKey: 'admin.operations.jobType',
      locked: true,
      render: (j) => (
        <span className="font-mono text-xs font-semibold text-foreground">{j.job_type}</span>
      ),
      sortValue: (j) => j.job_type,
    },
    {
      id: 'jobId',
      labelKey: 'admin.operations.jobId',
      showFrom: 'md',
      render: (j) => (
        <span dir="ltr" className="font-mono text-xs text-muted-foreground">
          {j.id.slice(0, 14)}…
        </span>
      ),
      sortValue: (j) => j.id,
    },
    {
      id: 'status',
      labelKey: 'admin.operations.status',
      render: (j) => <JobStatusBadge status={j.status} />,
      sortValue: (j) => j.status,
    },
    {
      id: 'createdAt',
      labelKey: 'admin.operations.createdAt',
      showFrom: 'md',
      render: (j) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {adminDateTime(j.created_at, locale)}
        </span>
      ),
      sortValue: (j) => j.created_at,
    },
    {
      id: 'errorMessage',
      labelKey: 'admin.operations.errorMessage',
      showFrom: 'lg',
      render: (j) => (
        <span className="block max-w-[220px] truncate font-mono text-xs text-destructive">
          {j.error_message ?? UNKNOWN_VALUE}
        </span>
      ),
    },
    {
      id: 'actions',
      labelKey: 'admin.operations.actions',
      align: 'end',
      locked: true,
      render: (j) =>
        j.status === 'FAILED' ? (
          <Button
            variant="outline"
            size="sm"
            aria-label={`${t('admin.operations.retry')} — ${j.id.slice(0, 14)}…`}
            onClick={() => setTargetJob(j)}
          >
            {t('admin.operations.retry')}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">{UNKNOWN_VALUE}</span>
        ),
    },
  ]

  const handleRetryConfirm = async ({ stepUpTimestamp }: { stepUpTimestamp: string }) => {
    if (!targetJob) return
    await retryJob({
      jobId: targetJob.id,
      stepUpTimestamp,
    })
    setTargetJob(null)
    void refetch()
  }

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.operations.jobsError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-background-jobs"
          t={tableT}
          rows={jobs}
          columns={columns}
          rowKey={(j) => j.id}
          minWidthClass="min-w-[900px]"
          emptyState={
            <EmptyState
              title={t('admin.operations.noJobs')}
              description={t('admin.operations.noJobsHint')}
            />
          }
        />
      )}

      {/* StepUp Dialog for Job Retry */}
      <StepUpDialog
        open={Boolean(targetJob)}
        onOpenChange={(open) => !open && setTargetJob(null)}
        title={t('admin.operations.retryJobTitle')}
        description={t('admin.operations.retryJobDesc', {
          jobType: targetJob?.job_type ?? '',
          jobId: targetJob?.id ?? '',
        })}
        confirmLabel={t('admin.operations.confirmRetry')}
        onConfirm={handleRetryConfirm}
      />
    </div>
  )
}

function JobStatusBadge({ status }: { status: string }) {
  let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'secondary'
  if (status === 'COMPLETED') variant = 'default'
  if (status === 'FAILED') variant = 'destructive'
  if (status === 'RUNNING') variant = 'outline'
  return (
    <Badge variant={variant} className="text-xs">
      {status}
    </Badge>
  )
}
