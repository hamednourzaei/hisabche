'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Badge, Button, DataTable, EmptyState, Skeleton, TableColumn } from '@/components/ui'
import { useAdminOfflineDevices, useReleaseOfflineDevice } from '@/hooks/use-admin-offline'
import { type OfflineDeviceRecord } from '@/hooks/use-admin-offline'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'

// ─── TAB 2: DEVICES (COMPUTER / MOBILE SEATS) ───────────────────────

export function DevicesTabContent() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminOfflineDevices()
  const { mutateAsync: releaseDevice } = useReleaseOfflineDevice()
  const [targetDevice, setTargetDevice] = useState<OfflineDeviceRecord | null>(null)

  const devices = data?.devices ?? []
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<OfflineDeviceRecord>[] = [
    {
      id: 'seat',
      labelKey: 'admin.offline.seatType',
      render: (d) => (
        <Badge variant="outline" className="text-xs">
          {d.device_seat === 'computer'
            ? t('admin.offline.seatComputer')
            : t('admin.offline.seatMobile')}
        </Badge>
      ),
      sortValue: (d) => d.device_seat,
    },
    {
      id: 'deviceId',
      labelKey: 'admin.offline.deviceId',
      locked: true,
      render: (d) => (
        <span dir="ltr" className="font-mono text-xs text-foreground">
          {d.device_id.slice(0, 16)}…
        </span>
      ),
      sortValue: (d) => d.device_id,
    },
    {
      id: 'workspace',
      labelKey: 'admin.offline.workspace',
      showFrom: 'md',
      render: (d) => (
        <span
          dir="ltr"
          className="block max-w-[140px] truncate font-mono text-xs text-muted-foreground"
        >
          {d.workspace_id}
        </span>
      ),
      sortValue: (d) => d.workspace_id,
    },
    {
      id: 'label',
      labelKey: 'admin.offline.label',
      showFrom: 'lg',
      render: (d) => <span className="text-foreground">{d.label ?? UNKNOWN_VALUE}</span>,
    },
    {
      id: 'status',
      labelKey: 'admin.offline.status',
      render: (d) => (
        <Badge variant={d.is_active ? 'default' : 'secondary'} className="text-xs">
          {d.is_active ? t('admin.offline.deviceActive') : t('admin.offline.deviceReleased')}
        </Badge>
      ),
      sortValue: (d) => (d.is_active ? 1 : 0),
    },
    {
      id: 'lastSeen',
      labelKey: 'admin.offline.lastSeen',
      showFrom: 'md',
      render: (d) => (
        <span className="tabular-nums text-muted-foreground">
          {adminDateTime(d.last_seen_at, locale)}
        </span>
      ),
      sortValue: (d) => d.last_seen_at,
    },
    {
      id: 'actions',
      labelKey: 'admin.offline.actions',
      align: 'end',
      locked: true,
      render: (d) =>
        d.is_active ? (
          <Button
            variant="outline"
            size="sm"
            aria-label={`${t('admin.offline.releaseSeat')} — ${d.device_id.slice(0, 16)}…`}
            onClick={() => setTargetDevice(d)}
          >
            {t('admin.offline.releaseSeat')}
          </Button>
        ) : (
          <span className="text-muted-foreground">{UNKNOWN_VALUE}</span>
        ),
    },
  ]

  const handleReleaseConfirm = async ({ stepUpTimestamp }: { stepUpTimestamp: string }) => {
    if (!targetDevice) return
    await releaseDevice({
      deviceId: targetDevice.device_id,
      workspaceId: targetDevice.workspace_id,
      stepUpTimestamp,
    })
    setTargetDevice(null)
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
        <ErrorState message={t('admin.offline.devicesError')} onRetry={() => void refetch()} />
      )}

      {!isLoading && !isError && (
        <DataTable
          tableId="admin-offline-devices"
          t={tableT}
          rows={devices}
          columns={columns}
          rowKey={(d) => d.id}
          caption={t('admin.hubs.offline.devices')}
          minWidthClass="min-w-[880px]"
          emptyState={
            <EmptyState
              title={t('admin.offline.noDevices')}
              description={t('admin.offline.noDevicesHint')}
            />
          }
        />
      )}

      {/* StepUp Dialog for Releasing Device */}
      <StepUpDialog
        open={Boolean(targetDevice)}
        onOpenChange={(open) => !open && setTargetDevice(null)}
        title={t('admin.offline.releaseTitle')}
        description={t('admin.offline.releaseDesc')}
        confirmLabel={t('admin.offline.confirmRelease')}
        onConfirm={handleReleaseConfirm}
      />
    </div>
  )
}
