'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminOfflineBans, useLiftOfflineBan } from '@/hooks/use-admin-offline'
import { type OfflineLicenceRecord } from '@/hooks/use-admin-offline'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'

// ─── TAB 4: AUTOMATIC BANS (TIER-1 WITH EVIDENCE) ───────────────────

export function AutomaticBansTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminOfflineBans()
  const { mutateAsync: liftBan } = useLiftOfflineBan()
  const [targetBan, setTargetBan] = useState<OfflineLicenceRecord | null>(null)

  const bans = data?.bans ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<OfflineLicenceRecord>[] = [
    {
      id: 'licenseId',
      labelKey: 'admin.offline.licenseId',
      locked: true,
      render: (b) => (
        <span dir="ltr" className="font-mono text-xs font-semibold text-foreground">
          {b.license_id.slice(0, 14)}…
        </span>
      ),
      sortValue: (b) => b.license_id,
    },
    {
      id: 'workspace',
      labelKey: 'admin.offline.workspace',
      showFrom: 'md',
      render: (b) => (
        <span
          dir="ltr"
          className="block max-w-[140px] truncate font-mono text-xs text-muted-foreground"
        >
          {b.workspace_id}
        </span>
      ),
      sortValue: (b) => b.workspace_id,
    },
    {
      id: 'banReason',
      labelKey: 'admin.offline.banReason',
      render: (b) => (
        <span className="block max-w-[200px] truncate font-mono text-xs font-medium text-destructive">
          {b.ban_reason ?? UNKNOWN_VALUE}
        </span>
      ),
      sortValue: (b) => b.ban_reason,
    },
    {
      id: 'bannedAt',
      labelKey: 'admin.offline.bannedAt',
      showFrom: 'md',
      render: (b) => (
        <span className="tabular-nums text-muted-foreground">
          {adminDateTime(b.banned_at, locale)}
        </span>
      ),
      sortValue: (b) => b.banned_at,
    },
    {
      id: 'actions',
      labelKey: 'admin.offline.actions',
      align: 'end',
      locked: true,
      render: (b) => (
        <Button
          size="sm"
          aria-label={`${t('admin.offline.liftBanAction')} — ${b.license_id.slice(0, 14)}…`}
          onClick={() => setTargetBan(b)}
        >
          {t('admin.offline.liftBanAction')}
        </Button>
      ),
    },
  ]

  const handleLiftConfirm = async ({
    stepUpTimestamp,
    reason,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!targetBan || !reason) return
    await liftBan({
      licenseId: targetBan.license_id,
      workspaceId: targetBan.workspace_id,
      reason,
      stepUpTimestamp,
    })
    setTargetBan(null)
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
        <ErrorState message={t('admin.offline.bansError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-offline-bans"
          t={tableT}
          rows={bans}
          columns={columns}
          rowKey={(b) => b.id}
          caption={t('admin.hubs.offline.bans')}
          minWidthClass="min-w-[800px]"
          emptyState={
            <EmptyState
              title={t('admin.offline.noBans')}
              description={t('admin.offline.noBansHint')}
            />
          }
        />
      )}

      {/* Lift Ban StepUp Dialog with MANDATORY Reason + TOTP */}
      <StepUpDialog
        open={Boolean(targetBan)}
        onOpenChange={(open) => !open && setTargetBan(null)}
        title={t('admin.offline.liftBanTitle')}
        description={t('admin.offline.liftBanDesc')}
        requireReason
        reasonLabel={t('admin.offline.liftBanReasonLabel')}
        confirmLabel={t('admin.offline.confirmLiftBan')}
        onConfirm={handleLiftConfirm}
      />
    </div>
  )
}
