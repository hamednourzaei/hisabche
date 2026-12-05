'use client'

import { useTranslations } from 'next-intl'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDate } from '@/lib/admin-format'
import type { AdminWorkspace } from '@/hooks/use-admin-workspaces'
import {
  SUBSCRIPTION_EFFECT_NOT_VERIFIED,
  useEnsureWorkspaceSubscription,
  useRenewSubscription,
  useUpdateSubscriptionPlan,
  useUpdateSubscriptionStatus,
  type Plan,
  type SubscriptionStatus,
} from '@/hooks/use-admin-subscriptions'

/**
 * The one governed path for changing a workspace's subscription.
 *
 * Before this dialog existed the row fired PATCH/PUT on the spot: no preview of
 * what would change, no operator-written reason, no TOTP step-up (which the
 * route requires in production), and «success» was inferred from a 2xx. Every
 * action here is: preview → reason → step-up → write → read-back.
 */
export type SubscriptionIntent =
  { kind: 'plan'; plan: Plan } | { kind: 'status'; status: SubscriptionStatus } | { kind: 'reset' }

export function SubscriptionChangeDialog({
  intent,
  workspace,
  onClose,
  onVerified,
}: {
  intent: SubscriptionIntent | null
  workspace: AdminWorkspace
  onClose: () => void
  /** Called only after the server row was read back and matched the intent. */
  onVerified: (periodEnd: string | null) => void
}) {
  const t = useTranslations()
  const dateLocale = useAdminLocale()
  const updatePlan = useUpdateSubscriptionPlan()
  const updateStatus = useUpdateSubscriptionStatus()
  const ensureSubscription = useEnsureWorkspaceSubscription()
  const renewSubscription = useRenewSubscription()

  if (!intent) return null

  const currentIntent = intent
  const samePlan = currentIntent.kind === 'plan' && currentIntent.plan === workspace.plan
  const expectedPeriodEnd = renewsPeriod(currentIntent) ? projectedPeriodEnd(workspace) : null

  const title =
    currentIntent.kind === 'reset'
      ? t('admin.subscriptions.confirmResetTitle')
      : currentIntent.kind === 'plan'
        ? t('admin.subscriptions.confirmPlanTitle')
        : t('admin.subscriptions.confirmStatusTitle')

  const handleConfirm = async ({
    stepUpTimestamp,
    reason,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    const justification = reason?.trim() ?? ''

    async function runIntent() {
      if (currentIntent.kind === 'reset') {
        return workspace.subscriptionId
          ? renewSubscription.mutateAsync({
              subscriptionId: workspace.subscriptionId,
              reason: justification,
              stepUpTimestamp,
            })
          : ensureSubscription.mutateAsync({
              workspaceId: workspace.id,
              status: 'active',
              reason: justification,
              stepUpTimestamp,
            })
      }

      if (currentIntent.kind === 'status') {
        return workspace.subscriptionId
          ? updateStatus.mutateAsync({
              subscriptionId: workspace.subscriptionId,
              status: currentIntent.status,
              reason: justification,
              stepUpTimestamp,
            })
          : ensureSubscription.mutateAsync({
              workspaceId: workspace.id,
              status: currentIntent.status,
              reason: justification,
              stepUpTimestamp,
            })
      }

      // Choosing the plan the workspace already has is a RENEWAL, not a no-op:
      // that silent branch is why «تمدید با همین پلن» had no path at all.
      if (samePlan && workspace.subscriptionId) {
        return renewSubscription.mutateAsync({
          subscriptionId: workspace.subscriptionId,
          reason: justification,
          stepUpTimestamp,
        })
      }

      return workspace.subscriptionId
        ? updatePlan.mutateAsync({
            subscriptionId: workspace.subscriptionId,
            plan: currentIntent.plan,
            reason: justification,
            stepUpTimestamp,
          })
        : ensureSubscription.mutateAsync({
            workspaceId: workspace.id,
            plan: currentIntent.plan,
            reason: justification,
            stepUpTimestamp,
          })
    }

    try {
      const result = await runIntent()

      // The hooks already refused a row that does not show the change; this
      // only reports the period the server actually stored.
      onVerified(result?.subscription?.period_end ?? null)
    } catch (error) {
      if (error instanceof Error && error.message === SUBSCRIPTION_EFFECT_NOT_VERIFIED) {
        throw new Error(t('admin.subscriptions.effectNotVerified'), { cause: error })
      }
      throw error
    }
  }

  return (
    <StepUpDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={title}
      description={t('admin.subscriptions.confirmHint')}
      requireReason
      confirmLabel={
        samePlan ? t('admin.subscriptions.renewSamePlan') : t('admin.security.confirmAction')
      }
      preview={
        <Preview
          intent={currentIntent}
          workspace={workspace}
          expectedPeriodEnd={expectedPeriodEnd}
          dateLocale={dateLocale}
        />
      }
      onConfirm={handleConfirm}
    />
  )
}

function Preview({
  intent,
  workspace,
  expectedPeriodEnd,
  dateLocale,
}: {
  intent: SubscriptionIntent
  workspace: AdminWorkspace
  expectedPeriodEnd: string | null
  dateLocale: ReturnType<typeof useAdminLocale>
}) {
  const t = useTranslations()
  const currentPlan = workspace.plan
  const currentStatus = workspace.subscriptionStatus
  const currentPeriodEnd = workspace.subscriptionPeriodEnd

  const periodLine = expectedPeriodEnd ? (
    <p className="mt-1" data-preview-period="">
      {t('admin.subscriptions.previewPeriod', {
        from: currentPeriodEnd
          ? adminDate(currentPeriodEnd, dateLocale)
          : t('admin.subscriptions.previewNoPeriod'),
        to: adminDate(expectedPeriodEnd, dateLocale),
      })}
    </p>
  ) : null

  // A trial is ended by the daily worker unless this write clears the trial
  // flag — which every renewal here does. Saying so is not decoration: without
  // it an operator cannot tell «extend the trial» from «start a paid period».
  const trialNote =
    workspace.isTrial === true ? (
      <p className="mt-2 text-xs text-warning" data-preview-trial="">
        {t('admin.subscriptions.trialConversionHint', {
          date: workspace.trialEndsAt
            ? adminDate(workspace.trialEndsAt, dateLocale)
            : t('admin.subscriptions.none'),
        })}
      </p>
    ) : null

  if (intent.kind === 'plan') {
    return (
      <div>
        <p className="font-medium" data-preview-plan="">
          {t('admin.subscriptions.previewPlan', {
            from: currentPlan ? t(`admin.plan.${currentPlan}`) : t('admin.subscriptions.none'),
            to: t(`admin.plan.${intent.plan}`),
          })}
        </p>
        {periodLine}
        {intent.plan === currentPlan ? (
          <p className="mt-1 text-muted-foreground">{t('admin.subscriptions.renewSamePlanHint')}</p>
        ) : null}
        {trialNote}
      </div>
    )
  }

  if (intent.kind === 'status') {
    return (
      <div>
        <p className="font-medium" data-preview-status="">
          {t('admin.subscriptions.previewStatus', {
            from: currentStatus
              ? t(`admin.status.${currentStatus}`)
              : t('admin.subscriptions.none'),
            to: t(`admin.status.${intent.status}`),
          })}
        </p>
        {periodLine}
        {trialNote}
      </div>
    )
  }

  return (
    <div>
      <p className="font-medium">{t('admin.subscriptions.resetEffect')}</p>
      {periodLine}
      {trialNote}
    </div>
  )
}

function renewsPeriod(intent: SubscriptionIntent): boolean {
  if (intent.kind === 'reset') return true
  return intent.kind === 'plan' || intent.status === 'active'
}

/** One billing interval after the later of «now» and the current period end. */
function projectedPeriodEnd(workspace: AdminWorkspace): string | null {
  const months = annualPeriod(workspace.subscriptionPeriodStart, workspace.subscriptionPeriodEnd)
    ? 12
    : 1
  const current = workspace.subscriptionPeriodEnd
    ? Date.parse(workspace.subscriptionPeriodEnd)
    : Number.NaN
  const base = Number.isFinite(current) && current > Date.now() ? new Date(current) : new Date()
  const next = new Date(base)
  next.setMonth(next.getMonth() + months)
  return next.toISOString()
}

function annualPeriod(start: string | null, end: string | null): boolean {
  if (!start || !end) return false
  const span = Date.parse(end) - Date.parse(start)
  return Number.isFinite(span) && span > 300 * 24 * 60 * 60 * 1000
}
