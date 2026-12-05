'use client'

// ============================================
// apps/admin/app/[lang]/(admin)/operations/monitor/monitor-panel.tsx
//
// The `monitor` tab of the operations hub — ONE page for the whole system:
// system overview · core pressure ranking · core detail · history ·
// instances (online AND offline) · database · alerts + event history · wall.
//
// Rules this screen keeps:
//   - a value that could not be read is «—», never 0; a core without data is
//     UNKNOWN with its reason, never «healthy at zero»;
//   - percentiles in the open histogram bucket render «≥ 1000», not a fake
//     exact number;
//   - the live stream is the source while connected; polling is the declared
//     fallback and the badge says which one is active;
//   - every chart is the shared TrendChart (recharts), every KPI the shared
//     KpiCard, every list the shared DataTable, bytes the shared formatter;
//   - the wall token is shown exactly once, when it is created.
//
// The shell owns the reads, the step-up actions and the two dialogs; each card
// lives in ./sections and owns the state that only it uses.
// ============================================

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import {
  useAdminAlertEvents,
  useAdminMonitor,
  useAdminMonitorCores,
  useAdminMonitorSeries,
  useAdminMonitorStream,
  useAdminWallTokens,
  useCreateWallToken,
  useRevokeWallToken,
  useUpdateMonitorAlert,
  type MonitorAlertRuleItem,
  type MonitorRange,
  type WallTokenItem,
} from '@/hooks/use-admin-monitor'

import { CoreDetail } from './monitor-detail'
import { OverviewSection } from './sections/overview-section'
import { CoresSection } from './sections/cores-section'
import { HistorySection } from './sections/history-section'
import { InstancesSection } from './sections/instances-section'
import { DatabaseSection } from './sections/database-section'
import { RoutesSection } from './sections/routes-section'
import { AlertsSection } from './sections/alerts-section'
import { AlertEventsSection } from './sections/alert-events-section'
import { WallTokensSection, type WallTokenDraft } from './sections/wall-tokens-section'

type PendingAction =
  | { kind: 'alert'; rule: MonitorAlertRuleItem }
  | { kind: 'create-token'; draft: WallTokenDraft }
  | { kind: 'revoke-token'; token: WallTokenItem }
  | null

export function MonitorPanel() {
  const t = useTranslations()
  const stream = useAdminMonitorStream()
  const { data, isLoading, isError, refetch } = useAdminMonitor({ paused: stream.paused })
  const {
    data: coreData,
    isLoading: coresLoading,
    isError: coresError,
    refetch: refetchCores,
  } = useAdminMonitorCores({ paused: stream.paused })
  const [historyRange, setHistoryRange] = useState<MonitorRange>('1h')
  const {
    data: series,
    isError: seriesError,
    refetch: refetchSeries,
  } = useAdminMonitorSeries(historyRange)
  const { data: alertEvents } = useAdminAlertEvents()
  const { data: tokens, isLoading: tokensLoading, refetch: refetchTokens } = useAdminWallTokens()
  const { mutateAsync: updateAlert } = useUpdateMonitorAlert()
  const { mutateAsync: createToken } = useCreateWallToken()
  const { mutateAsync: revokeToken } = useRevokeWallToken()

  const [pending, setPending] = useState<PendingAction>(null)
  const [thresholdDraft, setThresholdDraft] = useState('')
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [openCoreId, setOpenCoreId] = useState<string | null>(null)

  const overview = data?.overview
  const vitals = data?.vitals
  const alerts = data?.alerts ?? []
  const cores = useMemo(() => coreData?.cores ?? [], [coreData])
  const counts = coreData?.counts
  const instances = coreData?.instances ?? []

  const openCore = cores.find((core) => core.id === openCoreId) ?? null

  const defaultExpiry = (): string =>
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)

  const handleConfirm = async ({
    stepUpTimestamp,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!pending) return
    if (pending.kind === 'alert') {
      await updateAlert({
        id: pending.rule.id,
        threshold: Number(thresholdDraft),
        durationMinutes: pending.rule.durationMinutes,
        isEnabled: pending.rule.isEnabled,
        severity: pending.rule.severity,
        stepUpTimestamp,
      })
    } else if (pending.kind === 'create-token') {
      // An empty field means "thirty days from now". Computed in the handler,
      // never during render: a clock read while rendering is not a pure render.
      const expiresAt = pending.draft.expiresAt === '' ? defaultExpiry() : pending.draft.expiresAt
      const created = await createToken({
        label: pending.draft.label,
        expiresAt: new Date(expiresAt).toISOString(),
        ipCidr: pending.draft.ipCidr.trim() === '' ? undefined : pending.draft.ipCidr.trim(),
        stepUpTimestamp,
      })
      setCreatedToken(created.token)
      void refetchTokens()
    } else {
      await revokeToken({ id: pending.token.id, stepUpTimestamp })
      void refetchTokens()
    }
    setPending(null)
  }

  if (isError) {
    return (
      <ErrorState message={t('admin.operations.monitor.error')} onRetry={() => void refetch()} />
    )
  }

  return (
    <div className="space-y-6">
      <OverviewSection
        stream={stream}
        overview={overview}
        vitals={vitals}
        counts={counts}
        instances={instances}
        isLoading={isLoading}
        onRefresh={() => void refetch()}
      />

      <CoresSection
        rows={cores}
        isLoading={coresLoading}
        isError={coresError}
        onRetry={() => void refetchCores()}
        onOpenCore={(id) => setOpenCoreId(id)}
      />

      <HistorySection
        series={series}
        range={historyRange}
        isError={seriesError}
        onRetry={() => void refetchSeries()}
        onRangeChange={setHistoryRange}
      />

      <InstancesSection rows={instances} />

      <DatabaseSection vitals={vitals} />

      <RoutesSection overview={overview} />

      <AlertsSection
        alerts={alerts}
        onEdit={(rule, threshold) => {
          setThresholdDraft(String(threshold))
          setPending({ kind: 'alert', rule })
        }}
      />

      <AlertEventsSection alertEvents={alertEvents} />

      <WallTokensSection
        tokens={tokens}
        isLoading={tokensLoading}
        createdToken={createdToken}
        onRequestCreate={(draft) => setPending({ kind: 'create-token', draft })}
        onRequestRevoke={(token) => setPending({ kind: 'revoke-token', token })}
      />

      <Sheet open={openCore !== null} onOpenChange={(open) => !open && setOpenCoreId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>
              {openCore ? `${t('admin.operations.monitor.coreDetail')} — ${openCore.id}` : ''}
            </SheetTitle>
          </SheetHeader>
          {openCore && (
            <CoreDetail
              core={openCore}
              alerts={alerts.filter(
                (evaluation) =>
                  evaluation.coreId === openCore.id && evaluation.state === 'breaching',
              )}
            />
          )}
        </SheetContent>
      </Sheet>

      <StepUpDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={
          pending?.kind === 'alert'
            ? t('admin.operations.monitor.alertConfirmTitle')
            : pending?.kind === 'create-token'
              ? t('admin.operations.monitor.tokenConfirmTitle')
              : t('admin.operations.monitor.tokenRevokeTitle')
        }
        description={
          pending?.kind === 'alert'
            ? t('admin.operations.monitor.alertConfirmDesc', {
                metric: pending.rule.metric,
                threshold: thresholdDraft,
              })
            : pending?.kind === 'create-token'
              ? t('admin.operations.monitor.tokenConfirmDesc')
              : t('admin.operations.monitor.tokenRevokeDesc')
        }
        destructive={pending?.kind === 'revoke-token'}
        confirmLabel={t('admin.operations.monitor.confirm')}
        onConfirm={handleConfirm}
      />
    </div>
  )
}
