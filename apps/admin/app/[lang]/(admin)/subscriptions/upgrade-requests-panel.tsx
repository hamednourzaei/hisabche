'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { apiErrorMessage } from '@hisabche/api'

import { Button, Card, EmptyState, Input, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import {
  SUBSCRIPTION_EFFECT_NOT_VERIFIED,
  useAdminUpgradeRequests,
  useDecideUpgradeRequest,
  type AdminUpgradeRequest,
  type UpgradeRequestStatusFilter,
} from '@/hooks/use-admin-subscriptions'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'

const FILTERS: UpgradeRequestStatusFilter[] = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'all',
]

/**
 * The upgrade queue. A member asks from /billing; this approves once the money
 * arrived. Approval is ONE server transaction (approve_subscription_upgrade):
 * that workspace's plan becomes active from now, and its history records it.
 */
export function UpgradeRequestsPanel() {
  const t = useTranslations()
  const [status, setStatus] = useState<UpgradeRequestStatusFilter>('pending')
  const {
    data: requests = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminUpgradeRequests(status)

  return (
    <Card className="space-y-3 p-4" data-upgrade-queue="">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{t('admin.upgrades.title')}</h2>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              aria-pressed={status === option}
              className={
                status === option
                  ? 'rounded-lg bg-accent px-2.5 py-1 text-xs font-medium'
                  : 'rounded-lg px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent'
              }
            >
              {t(`admin.upgrades.status.${option}`)}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{t('admin.upgrades.hint')}</p>

      {isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          message={apiErrorMessage(error, t('admin.error.generic'))}
          onRetry={() => void refetch()}
        />
      ) : requests.length === 0 ? (
        <EmptyState title={t('admin.upgrades.empty')} description={t('admin.upgrades.hint')} />
      ) : (
        <ul className="space-y-2">
          {requests.map((request) => (
            <UpgradeRequestRow key={request.id} request={request} />
          ))}
        </ul>
      )}
    </Card>
  )
}

function UpgradeRequestRow({ request }: { request: AdminUpgradeRequest }) {
  const dateLocale = useAdminLocale()
  const t = useTranslations()
  const decide = useDecideUpgradeRequest()
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null)
  // Only a plan the product does not price needs an amount from the admin.
  const [amount, setAmount] = useState('')
  const needsAmount = request.amount_minor === null

  const errorText =
    decide.error instanceof Error && decide.error.message === SUBSCRIPTION_EFFECT_NOT_VERIFIED
      ? t('admin.subscriptions.effectNotVerified')
      : decide.isError
        ? apiErrorMessage(decide.error, t('admin.error.generic'))
        : null

  const handleConfirm = async ({
    stepUpTimestamp,
    reason,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!decision) return
    await decide.mutateAsync({
      id: request.id,
      decision,
      ...(decision === 'approve' && needsAmount ? { amountMinor: Number(amount) } : {}),
      note: reason ?? '',
      stepUpTimestamp,
      ...(decision === 'approve' ? { expectedPlan: request.requested_plan } : {}),
    })
    setDecision(null)
  }

  return (
    <li className="space-y-2 rounded-xl border border-border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">
          {t(`admin.plan.${request.current_plan}`)} → {t(`admin.plan.${request.requested_plan}`)}
        </span>
        <span className="text-muted-foreground">
          {t(`admin.upgrades.interval.${request.billing_interval}`)}
        </span>
        <span className="text-muted-foreground">
          {t('admin.upgrades.amount')}:{' '}
          {request.amount_minor === null
            ? t('admin.upgrades.negotiated')
            : `${(request.amount_minor / 100).toFixed(2)} ${request.currency ?? ''}`}
        </span>
        <span className="text-muted-foreground">
          {t(`admin.upgrades.status.${request.status}`)}
        </span>
        <time
          className="text-xs text-muted-foreground"
          dateTime={request.created_at}
          suppressHydrationWarning
        >
          {adminDateTime(request.created_at, dateLocale)}
        </time>
      </div>
      <div className="text-xs text-muted-foreground">
        {t('admin.subscriptions.workspaceId')}:{' '}
        <code dir="ltr" className="select-all font-mono">
          {request.workspace_id}
        </code>
      </div>
      {request.payment_method || request.payment_reference ? (
        <div className="text-xs">
          {request.payment_method ? t(`admin.upgrades.method.${request.payment_method}`) : ''}
          {request.payment_reference ? ` · ${t('admin.upgrades.reference')}: ` : ''}
          {request.payment_reference ? (
            <code dir="ltr" className="select-all font-mono">
              {request.payment_reference}
            </code>
          ) : null}
        </div>
      ) : null}
      {request.member_note ? (
        <p className="text-xs">
          {t('admin.upgrades.memberNote')}: {request.member_note}
        </p>
      ) : null}

      {request.status === 'pending' ? (
        <div className="flex flex-wrap items-end gap-2">
          {needsAmount ? (
            <label className="space-y-1">
              <span className="block text-xs text-muted-foreground">
                {t('admin.upgrades.amountAgreed')}
              </span>
              <Input
                type="number"
                min={0}
                step={1}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="w-40"
              />
            </label>
          ) : null}
          <Button
            disabled={decide.isPending || (needsAmount && amount.trim() === '')}
            onClick={() => setDecision('approve')}
          >
            {t('admin.upgrades.approve')}
          </Button>
          <Button
            variant="outline"
            disabled={decide.isPending}
            onClick={() => setDecision('reject')}
          >
            {t('admin.upgrades.reject')}
          </Button>
        </div>
      ) : request.admin_note ? (
        <p className="text-xs text-muted-foreground">{request.admin_note}</p>
      ) : null}

      {errorText ? (
        <p role="alert" className="text-xs text-destructive">
          {errorText}
        </p>
      ) : decide.isSuccess ? (
        <p role="status" className="text-xs text-[hsl(var(--color-success))]">
          {t('admin.upgrades.done')}
        </p>
      ) : null}

      <StepUpDialog
        open={decision !== null}
        onOpenChange={(open) => !open && setDecision(null)}
        title={decision === 'reject' ? t('admin.upgrades.reject') : t('admin.upgrades.approve')}
        description={t('admin.upgrades.decisionHint', {
          plan: t(`admin.plan.${request.requested_plan}`),
        })}
        requireReason
        confirmLabel={
          decision === 'reject' ? t('admin.upgrades.reject') : t('admin.upgrades.approve')
        }
        preview={
          <div data-upgrade-preview="">
            <p className="font-medium">
              {t(`admin.plan.${request.current_plan}`)} →{' '}
              {t(`admin.plan.${request.requested_plan}`)}
            </p>
            <p className="mt-1 text-muted-foreground">
              {t('admin.upgrades.intervalLabel')}:{' '}
              {t(`admin.upgrades.interval.${request.billing_interval}`)}
            </p>
            <p className="mt-1 text-muted-foreground">
              {t('admin.upgrades.amount')}:{' '}
              {request.amount_minor === null
                ? t('admin.upgrades.negotiated')
                : `${(request.amount_minor / 100).toFixed(2)} ${request.currency ?? ''}`}
            </p>
          </div>
        }
        onConfirm={handleConfirm}
      />
    </li>
  )
}
