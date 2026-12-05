'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Badge, Button, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminActionRequests, useDecideActionRequest } from '@/hooks/use-admin-billing'
import { type AdminActionRequestItem } from '@/hooks/use-admin-billing'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'

// ─── MAKER-CHECKER TAB ──────────────────────────────────────────────

export function MakerCheckerTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminActionRequests()
  const { mutateAsync: decideRequest } = useDecideActionRequest()
  const [selectedReq, setSelectedReq] = useState<AdminActionRequestItem | null>(null)
  const [decideMode, setDecideMode] = useState<'APPROVED' | 'REJECTED' | null>(null)

  const requests = data?.requests ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<AdminActionRequestItem>[] = [
    {
      id: 'when',
      labelKey: 'admin.revenue.when',
      render: (r) => (
        <span className="tabular-nums text-muted-foreground">
          {adminDateTime(r.created_at, locale)}
        </span>
      ),
      sortValue: (r) => r.created_at,
    },
    {
      id: 'actionType',
      labelKey: 'admin.revenue.actionType',
      render: (r) => <span className="font-semibold text-foreground">{r.action_type}</span>,
      sortValue: (r) => r.action_type,
    },
    {
      id: 'proposedBy',
      labelKey: 'admin.revenue.proposedBy',
      showFrom: 'md',
      render: (r) => <span className="text-muted-foreground">{r.proposed_by}</span>,
      sortValue: (r) => r.proposed_by,
    },
    {
      id: 'status',
      labelKey: 'admin.revenue.status',
      render: (r) => (
        <Badge
          variant={
            r.status === 'APPROVED'
              ? 'default'
              : r.status === 'REJECTED'
                ? 'destructive'
                : 'secondary'
          }
          className="text-xs"
        >
          {r.status}
        </Badge>
      ),
      sortValue: (r) => r.status,
    },
    {
      id: 'approver',
      labelKey: 'admin.revenue.approver',
      showFrom: 'md',
      render: (r) => (
        <span className="text-muted-foreground">{r.approved_by ?? UNKNOWN_VALUE}</span>
      ),
      sortValue: (r) => r.approved_by,
    },
    {
      id: 'actions',
      labelKey: 'admin.revenue.actions',
      align: 'end',
      locked: true,
      render: (r) =>
        r.status === 'PENDING' ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="sm"
              className="min-h-[36px] text-xs"
              aria-label={`${t('admin.revenue.approve')} — ${r.action_type}`}
              onClick={() => {
                setSelectedReq(r)
                setDecideMode('APPROVED')
              }}
            >
              {t('admin.revenue.approve')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="min-h-[36px] text-xs"
              aria-label={`${t('admin.revenue.reject')} — ${r.action_type}`}
              onClick={() => {
                setSelectedReq(r)
                setDecideMode('REJECTED')
              }}
            >
              {t('admin.revenue.reject')}
            </Button>
          </div>
        ) : (
          <span className="text-muted-foreground">{UNKNOWN_VALUE}</span>
        ),
    },
  ]

  const handleDecideConfirm = async ({
    stepUpTimestamp,
    reason,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!selectedReq || !decideMode) return
    await decideRequest({
      id: selectedReq.id,
      approved: decideMode === 'APPROVED',
      rejectionReason: reason,
      stepUpTimestamp,
    })
    setSelectedReq(null)
    setDecideMode(null)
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
        <ErrorState message={t('admin.revenue.makerCheckerError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-maker-checker"
          t={tableT}
          rows={requests}
          columns={columns}
          rowKey={(r) => r.id}
          caption={t('admin.hubs.revenue.makerChecker')}
          minWidthClass="min-w-[820px]"
          emptyState={
            <EmptyState
              title={t('admin.revenue.noPendingActions')}
              description={t('admin.revenue.noPendingActionsHint')}
            />
          }
        />
      )}

      {/* StepUp Dialog for Maker-Checker Decision */}
      <StepUpDialog
        open={Boolean(selectedReq && decideMode)}
        onOpenChange={(open) => !open && setSelectedReq(null)}
        title={
          decideMode === 'APPROVED'
            ? t('admin.revenue.confirmApprove')
            : t('admin.revenue.confirmReject')
        }
        description={
          decideMode === 'APPROVED'
            ? t('admin.revenue.approveDesc', { actionType: selectedReq?.action_type ?? '' })
            : t('admin.revenue.rejectDesc')
        }
        destructive={decideMode === 'REJECTED'}
        requireReason={decideMode === 'REJECTED'}
        reasonLabel={t('admin.revenue.rejectionReasonLabel')}
        onConfirm={handleDecideConfirm}
      />
    </div>
  )
}
