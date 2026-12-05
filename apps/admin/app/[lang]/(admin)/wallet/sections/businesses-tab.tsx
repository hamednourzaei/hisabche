'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CURRENCY_CODES } from '@hisabche/validation'
import { walletAmountToMinor, walletErrorText, walletMoney } from '@hisabche/ui'
import { Button, Card, EmptyState, Input, SelectField, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import {
  useAdjustWallet,
  useAdminWalletLedger,
  useAdminWalletSearch,
} from '@/hooks/use-admin-wallet'
import { type AdminWalletWorkspace } from '@/hooks/use-admin-wallet'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'

export function BusinessesTab() {
  const t = useTranslations()
  const lang = useLocale()
  const [q, setQ] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [selected, setSelected] = useState<AdminWalletWorkspace | null>(null)
  const search = useAdminWalletSearch(submitted)

  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setSelected(null)
          setSubmitted(q)
        }}
      >
        <Input
          value={q}
          maxLength={100}
          placeholder={t('admin.wallet.searchPlaceholder')}
          onChange={(event) => setQ(event.target.value)}
          className="w-72"
        />
        <Button type="submit" disabled={!q.trim()}>
          {t('admin.wallet.search')}
        </Button>
      </form>

      {!submitted ? null : search.isError ? (
        <ErrorState
          message={walletErrorText(search.error, t)}
          onRetry={() => void search.refetch()}
        />
      ) : search.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      ) : (search.data ?? []).length === 0 ? (
        <EmptyState title={t('admin.wallet.noBusinesses')} />
      ) : (
        <ul className="space-y-2">
          {(search.data ?? []).map((w) => (
            <li
              key={w.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 text-sm"
            >
              <span className="font-medium">{w.name}</span>
              <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">
                {w.balances.length === 0
                  ? t('wallet.noBalance')
                  : w.balances
                      .map((b) => walletMoney(b.balanceMinor, b.currency, lang))
                      .join(' · ')}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="ms-auto"
                onClick={() => setSelected(w)}
              >
                {t('admin.wallet.open')}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {selected ? <BusinessWallet key={selected.id} workspace={selected} /> : null}
    </div>
  )
}

export function BusinessWallet({ workspace }: { workspace: AdminWalletWorkspace }) {
  const dateLocale = useAdminLocale()
  const t = useTranslations()
  const lang = useLocale()
  const ledger = useAdminWalletLedger(workspace.id)
  const adjust = useAdjustWallet()
  const [currency, setCurrency] = useState(workspace.balances[0]?.currency ?? 'IRT')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const amountMinor = walletAmountToMinor(amount, currency)
  const amountInvalid = amount.trim() !== '' && (amountMinor === null || amountMinor === 0)

  return (
    <Card className="space-y-4 p-4 text-sm">
      <h3 className="font-semibold">{workspace.name}</h3>

      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">{t('admin.wallet.adjustHint')}</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="space-y-1">
            <span className="block text-xs text-muted-foreground">
              {t('admin.wallet.currency')}
            </span>
            <SelectField
              className="h-11 w-full font-mono"
              value={currency}
              onChange={(value) => setCurrency(value)}
              options={CURRENCY_CODES.map((code) => ({ value: code, label: code }))}
              aria-label={t('admin.wallet.currency')}
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs text-muted-foreground">
              {t('admin.wallet.adjustAmount')}
            </span>
            <Input
              dir="ltr"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="w-44"
            />
          </label>
          <label className="min-w-[200px] flex-1 space-y-1">
            <span className="block text-xs text-muted-foreground">
              {t('admin.wallet.adjustNote')}
            </span>
            <Input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
          </label>
          <Button
            disabled={adjust.isPending || amountMinor === null || amountMinor === 0 || !note.trim()}
            onClick={() => setConfirmOpen(true)}
          >
            {t('admin.wallet.adjust')}
          </Button>
        </div>
        {amountInvalid ? (
          <p className="text-xs text-destructive">{t('wallet.errors.WALLET_AMOUNT_INVALID')}</p>
        ) : null}
        {adjust.isError ? (
          <p role="alert" className="text-xs text-destructive">
            {walletErrorText(adjust.error, t)}
          </p>
        ) : adjust.isSuccess ? (
          <p role="status" className="text-xs text-success">
            {t('admin.wallet.adjusted')}
          </p>
        ) : null}

        <StepUpDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={t('admin.wallet.adjust')}
          description={t('admin.wallet.adjustHint')}
          confirmLabel={t('admin.wallet.adjust')}
          preview={
            <div data-wallet-adjust-preview="">
              <p className="font-medium" dir="ltr">
                {amountMinor !== null ? walletMoney(amountMinor, currency, lang) : '—'}
              </p>
              <p className="mt-1 text-muted-foreground">{note.trim()}</p>
            </div>
          }
          onConfirm={async ({ stepUpTimestamp }) => {
            if (amountMinor === null || amountMinor === 0) return
            await adjust.mutateAsync({
              workspaceId: workspace.id,
              currency,
              amountMinor,
              note,
              stepUpTimestamp,
            })
            setConfirmOpen(false)
            setAmount('')
            setNote('')
          }}
        />
      </div>

      {ledger.isError ? (
        <ErrorState
          message={walletErrorText(ledger.error, t)}
          onRetry={() => void ledger.refetch()}
        />
      ) : ledger.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-xl" />
          ))}
        </div>
      ) : (ledger.data ?? []).length === 0 ? (
        <EmptyState title={t('wallet.history.empty')} />
      ) : (
        <ul className="divide-y divide-border">
          {(ledger.data ?? []).map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-3 py-2 text-xs">
              <time
                dateTime={row.createdAt}
                suppressHydrationWarning
                className="text-muted-foreground"
              >
                {adminDateTime(row.createdAt, dateLocale)}
              </time>
              <span>{t(`wallet.kind.${row.kind}`)}</span>
              <span dir="ltr" className={row.amountMinor < 0 ? 'text-destructive' : 'text-success'}>
                {row.amountMinor > 0 ? '+' : ''}
                {walletMoney(row.amountMinor, row.currency, lang)}
              </span>
              <span dir="ltr" className="tabular-nums text-muted-foreground">
                = {walletMoney(row.balanceAfter, row.currency, lang)}
              </span>
              {row.note ? <span className="text-muted-foreground">{row.note}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
