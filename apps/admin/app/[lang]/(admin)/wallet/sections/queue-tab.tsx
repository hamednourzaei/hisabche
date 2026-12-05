'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { type WalletPaymentMethod, type WalletTopup } from '@hisabche/api'
import { walletAmountToMinor, walletErrorText, walletMoney } from '@hisabche/ui'
import { Button, EmptyState, Input, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import {
  fetchTopupReceiptUrl,
  useAdminTopups,
  useAdminWalletMethods,
  useDecideTopup,
} from '@/hooks/use-admin-wallet'
import { type TopupStatusFilter } from '@/hooks/use-admin-wallet'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'

const STATUSES: TopupStatusFilter[] = ['pending', 'approved', 'rejected', 'cancelled', 'all']

export function QueueTab() {
  const t = useTranslations()
  const [status, setStatus] = useState<TopupStatusFilter>('pending')
  const { data = [], isLoading, isError, error, refetch } = useAdminTopups(status)
  const methods = useAdminWalletMethods()
  const methodOf = new Map((methods.data ?? []).map((m) => [m.id, m]))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={status === option ? 'default' : 'outline'}
            onClick={() => setStatus(option)}
          >
            {t(`wallet.status.${option}`)}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t('admin.wallet.queueHint')}</p>
      {isError ? (
        <ErrorState message={walletErrorText(error, t)} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState title={t('admin.wallet.queueEmpty')} />
      ) : (
        <ul className="space-y-2">
          {data.map((row) => (
            <TopupRow key={row.id} row={row} method={methodOf.get(row.methodId) ?? null} />
          ))}
        </ul>
      )}
    </div>
  )
}

export function TopupRow({
  row,
  method,
}: {
  row: WalletTopup
  method: WalletPaymentMethod | null
}) {
  const dateLocale = useAdminLocale()
  const t = useTranslations()
  const lang = useLocale()
  const decide = useDecideTopup()
  const [credited, setCredited] = useState('')
  const [note, setNote] = useState('')
  const [pendingDecision, setPendingDecision] = useState<'approve' | 'reject' | null>(null)
  const [receiptError, setReceiptError] = useState<string | null>(null)
  const creditedMinor = credited.trim() ? walletAmountToMinor(credited, row.currency) : null
  const creditedInvalid = credited.trim() !== '' && (creditedMinor === null || creditedMinor <= 0)

  const openReceipt = async () => {
    setReceiptError(null)
    try {
      const url = await fetchTopupReceiptUrl(row.id)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setReceiptError(walletErrorText(err, t))
    }
  }

  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span dir="ltr" className="font-semibold tabular-nums">
          {walletMoney(row.amountMinor, row.currency, lang)}
        </span>
        <span>{method ? `${method.title} · ${t(`wallet.methodKind.${method.kind}`)}` : '—'}</span>
        <span className="text-muted-foreground">{t(`wallet.status.${row.status}`)}</span>
        <time
          className="text-xs text-muted-foreground"
          dateTime={row.createdAt}
          suppressHydrationWarning
        >
          {adminDateTime(row.createdAt, dateLocale)}
        </time>
      </div>
      <div className="grid gap-1 text-xs sm:grid-cols-2">
        <span>
          {t('wallet.topup.reference')}:{' '}
          <code dir="ltr" className="select-all font-mono">
            {row.payerReference}
          </code>
        </span>
        {row.cardLast4 ? (
          <span>
            {t('wallet.topup.cardLast4')}:{' '}
            <code dir="ltr" className="font-mono">
              {row.cardLast4}
            </code>
          </span>
        ) : null}
        <span>
          {t('wallet.topup.paidAt')}: <span dir="ltr">{row.paidAt}</span>
        </span>
        <span>
          {t('admin.subscriptions.workspaceId')}:{' '}
          <code dir="ltr" className="select-all font-mono">
            {row.workspaceId}
          </code>
        </span>
      </div>
      {row.memberNote ? (
        <p className="text-xs">
          {t('admin.wallet.memberNote')}: {row.memberNote}
        </p>
      ) : null}
      {row.hasReceipt ? (
        <Button size="sm" variant="outline" onClick={() => void openReceipt()}>
          {t('admin.wallet.openReceipt')}
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">{t('admin.wallet.noReceipt')}</p>
      )}
      {receiptError ? (
        <p role="alert" className="text-xs text-destructive">
          {receiptError}
        </p>
      ) : null}

      {row.status === 'pending' ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="space-y-1">
            <span className="block text-xs text-muted-foreground">
              {t('admin.wallet.creditedAmount', { currency: row.currency })}
            </span>
            <Input
              dir="ltr"
              inputMode="decimal"
              value={credited}
              placeholder={t('admin.wallet.creditedPlaceholder')}
              onChange={(event) => setCredited(event.target.value)}
              className="w-44"
            />
          </label>
          <label className="min-w-[200px] flex-1 space-y-1">
            <span className="block text-xs text-muted-foreground">
              {t('admin.wallet.decisionNote')}
            </span>
            <Input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
          </label>
          <Button
            disabled={decide.isPending || creditedInvalid}
            onClick={() => setPendingDecision('approve')}
          >
            {t('admin.wallet.approve')}
          </Button>
          <Button
            variant="outline"
            disabled={decide.isPending || note.trim() === ''}
            onClick={() => setPendingDecision('reject')}
          >
            {t('admin.wallet.reject')}
          </Button>
        </div>
      ) : row.creditedAmountMinor !== null || row.adminNote ? (
        <p className="text-xs text-muted-foreground">
          {row.creditedAmountMinor !== null
            ? `${t('admin.wallet.credited')}: ${walletMoney(row.creditedAmountMinor, row.currency, lang)} `
            : ''}
          {row.adminNote ?? ''}
        </p>
      ) : null}

      {creditedInvalid ? (
        <p className="text-xs text-destructive">{t('wallet.errors.WALLET_AMOUNT_INVALID')}</p>
      ) : null}
      {decide.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {walletErrorText(decide.error, t)}
        </p>
      ) : decide.isSuccess ? (
        <p role="status" className="text-xs text-success">
          {t('admin.wallet.decisionDone')}
        </p>
      ) : null}

      <StepUpDialog
        open={pendingDecision !== null}
        onOpenChange={(open) => !open && setPendingDecision(null)}
        title={pendingDecision === 'reject' ? t('admin.wallet.reject') : t('admin.wallet.approve')}
        description={t('admin.wallet.decisionHint')}
        confirmLabel={
          pendingDecision === 'reject' ? t('admin.wallet.reject') : t('admin.wallet.approve')
        }
        preview={
          <div data-wallet-preview="">
            <p className="font-medium" dir="ltr">
              {walletMoney(
                pendingDecision === 'approve' && creditedMinor !== null
                  ? creditedMinor
                  : row.amountMinor,
                row.currency,
                lang,
              )}
            </p>
            <p className="mt-1 text-muted-foreground">
              {t('wallet.topup.reference')}: <span dir="ltr">{row.payerReference}</span>
            </p>
            {note.trim() ? <p className="mt-1">{note.trim()}</p> : null}
          </div>
        }
        onConfirm={async ({ stepUpTimestamp }) => {
          if (!pendingDecision) return
          if (pendingDecision === 'approve') {
            await decide.mutateAsync({
              id: row.id,
              decision: 'approve',
              creditedMinor,
              note,
              stepUpTimestamp,
            })
          } else {
            await decide.mutateAsync({
              id: row.id,
              decision: 'reject',
              note,
              stepUpTimestamp,
            })
          }
          setPendingDecision(null)
        }}
      />
    </li>
  )
}
