'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Badge, Button, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminOfflineLicences, useRevokeOfflineLicence } from '@/hooks/use-admin-offline'
import { type OfflineLicenceRecord } from '@/hooks/use-admin-offline'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDate, UNKNOWN_VALUE } from '@/lib/admin-format'
import { IssueLicenceCard } from './issue-licence-card'

// ─── TAB 1: LICENCES LIST & MANAGEMENT ──────────────────────────────

export function LicencesTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminOfflineLicences()
  const { mutateAsync: revokeLicence } = useRevokeOfflineLicence()
  const [targetLicence, setTargetLicence] = useState<OfflineLicenceRecord | null>(null)

  const licences = data?.licences ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<OfflineLicenceRecord>[] = [
    {
      id: 'licenseId',
      labelKey: 'admin.offline.licenseId',
      locked: true,
      render: (lic) => (
        <span dir="ltr" className="font-mono text-xs font-semibold text-foreground">
          {lic.license_id.slice(0, 13)}…
        </span>
      ),
      sortValue: (lic) => lic.license_id,
    },
    {
      id: 'workspace',
      labelKey: 'admin.offline.workspace',
      showFrom: 'md',
      render: (lic) => (
        <span
          dir="ltr"
          className="block max-w-[140px] truncate font-mono text-xs text-muted-foreground"
        >
          {lic.workspace_id}
        </span>
      ),
      sortValue: (lic) => lic.workspace_id,
    },
    {
      id: 'plan',
      labelKey: 'admin.offline.plan',
      render: (lic) => (
        <Badge variant="outline" className="font-mono text-xs">
          {lic.plan}
        </Badge>
      ),
      sortValue: (lic) => lic.plan,
    },
    {
      id: 'status',
      labelKey: 'admin.offline.status',
      render: (lic) => <LicenseStatusBadge status={lic.status} />,
      sortValue: (lic) => lic.status,
    },
    {
      id: 'issuedAt',
      labelKey: 'admin.offline.issuedAt',
      showFrom: 'md',
      render: (lic) => (
        <span className="tabular-nums text-muted-foreground">
          {adminDate(lic.issued_at, locale)}
        </span>
      ),
      sortValue: (lic) => lic.issued_at,
    },
    {
      id: 'expiresAt',
      labelKey: 'admin.offline.expiresAt',
      showFrom: 'lg',
      render: (lic) => (
        <span className="tabular-nums text-muted-foreground">
          {adminDate(lic.expires_at, locale)}
        </span>
      ),
      sortValue: (lic) => lic.expires_at,
    },
    {
      id: 'actions',
      labelKey: 'admin.offline.actions',
      align: 'end',
      locked: true,
      render: (lic) =>
        lic.status === 'active' ? (
          <Button
            variant="destructive"
            size="sm"
            aria-label={`${t('admin.offline.revokeAction')} — ${lic.license_id.slice(0, 13)}…`}
            onClick={() => setTargetLicence(lic)}
          >
            {t('admin.offline.revokeAction')}
          </Button>
        ) : (
          <span className="text-muted-foreground">{UNKNOWN_VALUE}</span>
        ),
    },
  ]

  const handleRevokeConfirm = async ({ stepUpTimestamp }: { stepUpTimestamp: string }) => {
    if (!targetLicence) return
    await revokeLicence({
      licenseId: targetLicence.license_id,
      workspaceId: targetLicence.workspace_id,
      stepUpTimestamp,
    })
    setTargetLicence(null)
  }

  return (
    <div className="space-y-4">
      <IssueLicenceCard />

      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState message={t('admin.offline.loadError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-offline-licences"
          t={tableT}
          rows={licences}
          columns={columns}
          rowKey={(lic) => lic.id}
          caption={t('admin.hubs.offline.licences')}
          minWidthClass="min-w-[880px]"
          emptyState={
            <EmptyState
              title={t('admin.offline.noLicences')}
              description={t('admin.offline.noLicencesHint')}
            />
          }
        />
      )}

      {/* StepUp Dialog for Revocation */}
      <StepUpDialog
        open={Boolean(targetLicence)}
        onOpenChange={(open) => !open && setTargetLicence(null)}
        title={t('admin.offline.revokeTitle')}
        description={t('admin.offline.revokeNotice')}
        destructive
        requireReason
        reasonLabel={t('admin.offline.revokeReason')}
        confirmLabel={t('admin.offline.confirmRevoke')}
        onConfirm={handleRevokeConfirm}
      />
    </div>
  )
}

export function LicenseStatusBadge({ status }: { status: string }) {
  let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'secondary'
  if (status === 'active') variant = 'default'
  if (status === 'banned' || status === 'revoked') variant = 'destructive'
  return (
    <Badge variant={variant} className="text-xs">
      {status}
    </Badge>
  )
}
