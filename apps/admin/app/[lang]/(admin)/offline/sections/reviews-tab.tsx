'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminOfflineReviews, useDecideOfflineReview } from '@/hooks/use-admin-offline'
import { type OfflineReviewRecord } from '@/hooks/use-admin-offline'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'

// ─── TAB 5: REVIEW QUEUE (TIER-2 SIGNALS) ───────────────────────────

export function ReviewQueueTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminOfflineReviews()
  const { mutateAsync: decideReview } = useDecideOfflineReview()
  const [selectedReview, setSelectedReview] = useState<OfflineReviewRecord | null>(null)
  const [reviewMode, setReviewMode] = useState<'ban' | 'not_abuse' | null>(null)

  const reviews = data?.reviews ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<OfflineReviewRecord>[] = [
    {
      id: 'when',
      labelKey: 'admin.offline.when',
      render: (r) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {adminDateTime(r.created_at, locale)}
        </span>
      ),
      sortValue: (r) => r.created_at,
    },
    {
      id: 'signal',
      labelKey: 'admin.offline.signalType',
      render: (r) => <span className="font-mono font-semibold text-warning">{r.signal_type}</span>,
      sortValue: (r) => r.signal_type,
    },
    {
      id: 'licenseId',
      labelKey: 'admin.offline.licenseId',
      showFrom: 'md',
      render: (r) => (
        <span dir="ltr" className="font-mono text-xs text-muted-foreground">
          {r.license_id.slice(0, 14)}…
        </span>
      ),
    },
    {
      id: 'details',
      labelKey: 'admin.offline.details',
      showFrom: 'lg',
      render: (r) => (
        <span
          dir="ltr"
          className="block max-w-[200px] truncate font-mono text-xs text-muted-foreground"
        >
          {JSON.stringify(r.details)}
        </span>
      ),
    },
    {
      id: 'actions',
      labelKey: 'admin.offline.actions',
      align: 'end',
      locked: true,
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="destructive"
            size="sm"
            aria-label={`${t('admin.offline.banAction')} — ${r.license_id.slice(0, 14)}…`}
            onClick={() => {
              setSelectedReview(r)
              setReviewMode('ban')
            }}
          >
            {t('admin.offline.banAction')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={`${t('admin.offline.notAbuseAction')} — ${r.license_id.slice(0, 14)}…`}
            onClick={() => {
              setSelectedReview(r)
              setReviewMode('not_abuse')
            }}
          >
            {t('admin.offline.notAbuseAction')}
          </Button>
        </div>
      ),
    },
  ]

  const handleReviewConfirm = async ({
    stepUpTimestamp,
    reason,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!selectedReview || !reviewMode || !reason) return
    await decideReview({
      reviewId: selectedReview.id,
      verdict: reviewMode,
      reason,
      workspaceId: selectedReview.workspace_id,
      licenseId: selectedReview.license_id,
      stepUpTimestamp,
    })
    setSelectedReview(null)
    setReviewMode(null)
    void refetch()
  }

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.offline.reviewError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-offline-reviews"
          t={tableT}
          rows={reviews}
          columns={columns}
          rowKey={(r) => r.id}
          caption={t('admin.hubs.offline.reviews')}
          minWidthClass="min-w-[820px]"
          emptyState={
            <EmptyState
              title={t('admin.offline.emptyReviewQueue')}
              description={t('admin.offline.emptyReviewQueueHint')}
            />
          }
        />
      )}

      {/* Review Decision StepUp Dialog */}
      <StepUpDialog
        open={Boolean(selectedReview && reviewMode)}
        onOpenChange={(open) => !open && setSelectedReview(null)}
        title={
          reviewMode === 'ban'
            ? t('admin.offline.confirmReviewBan')
            : t('admin.offline.confirmReviewNotAbuse')
        }
        description={
          reviewMode === 'ban'
            ? t('admin.offline.reviewBanDesc')
            : t('admin.offline.reviewNotAbuseDesc')
        }
        destructive={reviewMode === 'ban'}
        requireReason
        reasonLabel={t('admin.offline.decisionReasonLabel')}
        confirmLabel={t('admin.offline.confirmDecision')}
        onConfirm={handleReviewConfirm}
      />
    </div>
  )
}
