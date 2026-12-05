'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { WalletPaymentMethod, WalletTopup } from '@hisabche/api'
import { CURRENCY_CODES } from '@hisabche/validation'
import { walletAmountToMinor, walletErrorText, walletMoney } from '@hisabche/ui'

import { Button, Card, EmptyState, Input, SelectField, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import {
  fetchTopupReceiptUrl,
  useAdjustWallet,
  useAdminTopups,
  useAdminWalletLedger,
  useAdminWalletMethods,
  useAdminWalletSearch,
  useDecideTopup,
  useSaveWalletMethod,
  type AdminWalletMethodInput,
  type AdminWalletWorkspace,
  type TopupStatusFilter,
} from '@/hooks/use-admin-wallet'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'

const TABS = ['queue', 'methods', 'businesses'] as const
type Tab = (typeof TABS)[number]

const STATUSES: TopupStatusFilter[] = ['pending', 'approved', 'rejected', 'cancelled', 'all']

export function WalletClient() {
  const t = useTranslations()
  const [tab, setTab] = useState<Tab>('queue')
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={tab === option ? 'default' : 'outline'}
            onClick={() => setTab(option)}
          >
            {t(`admin.wallet.tabs.${option}`)}
          </Button>
        ))}
      </div>
      {tab === 'queue' && <QueueTab />}
      {tab === 'methods' && <MethodsTab />}
      {tab === 'businesses' && <BusinessesTab />}
    </div>
  )
}

function QueueTab() {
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

function TopupRow({ row, method }: { row: WalletTopup; method: WalletPaymentMethod | null }) {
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

const EMPTY_METHOD: AdminWalletMethodInput = {
  kind: 'card_to_card',
  currency: 'IRT',
  title: '',
  instructions: '',
  destination: '',
  isActive: true,
  sortOrder: 0,
}

function MethodsTab() {
  const t = useTranslations()
  const { data = [], isLoading, isError, error, refetch } = useAdminWalletMethods()
  const [editing, setEditing] = useState<{
    id: string | null
    input: AdminWalletMethodInput
  } | null>(null)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t('admin.wallet.methodsHint')}</p>
        <Button size="sm" onClick={() => setEditing({ id: null, input: EMPTY_METHOD })}>
          {t('admin.wallet.addMethod')}
        </Button>
      </div>
      {editing ? (
        <MethodForm
          key={editing.id ?? 'new'}
          id={editing.id}
          initial={editing.input}
          onDone={() => setEditing(null)}
        />
      ) : null}
      {isError ? (
        <ErrorState message={walletErrorText(error, t)} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          title={t('wallet.topup.noMethods')}
          description={t('admin.wallet.noMethodsHint')}
        />
      ) : (
        <ul className="space-y-2">
          {data.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 text-sm"
            >
              <span className="font-medium">{m.title}</span>
              <span className="text-muted-foreground">
                {t(`wallet.methodKind.${m.kind}`)} · {m.currency}
              </span>
              <code dir="ltr" className="font-mono text-xs">
                {m.destination}
              </code>
              <span className="text-xs text-muted-foreground">
                {m.isActive ? t('admin.wallet.active') : t('admin.wallet.inactive')}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="ms-auto"
                onClick={() => {
                  const { id, ...input } = m
                  setEditing({ id, input })
                }}
              >
                {t('admin.wallet.edit')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function MethodForm({
  id,
  initial,
  onDone,
}: {
  id: string | null
  initial: AdminWalletMethodInput
  onDone: () => void
}) {
  const t = useTranslations()
  const save = useSaveWalletMethod()
  const [input, setInput] = useState(initial)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const set = <K extends keyof AdminWalletMethodInput>(key: K, value: AdminWalletMethodInput[K]) =>
    setInput((current) => ({ ...current, [key]: value }))

  return (
    <Card className="space-y-3 p-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="block text-xs text-muted-foreground">{t('admin.wallet.kind')}</span>
          <SelectField
            className="h-11 w-full"
            value={input.kind}
            onChange={(value) => set('kind', value as AdminWalletMethodInput['kind'])}
            options={[
              { value: 'card_to_card', label: t('wallet.methodKind.card_to_card') },
              { value: 'foreign_currency', label: t('wallet.methodKind.foreign_currency') },
            ]}
            aria-label={t('admin.wallet.kind')}
          />
        </label>
        <label className="space-y-1">
          <span className="block text-xs text-muted-foreground">{t('admin.wallet.currency')}</span>
          <SelectField
            className="h-11 w-full font-mono"
            value={input.currency}
            onChange={(value) => set('currency', value)}
            options={CURRENCY_CODES.map((code) => ({ value: code, label: code }))}
            aria-label={t('admin.wallet.currency')}
          />
        </label>
        <Input
          label={t('admin.wallet.methodTitle')}
          value={input.title}
          maxLength={120}
          onChange={(event) => set('title', event.target.value)}
        />
        <Input
          label={t('admin.wallet.destination')}
          dir="ltr"
          value={input.destination}
          maxLength={200}
          onChange={(event) => set('destination', event.target.value)}
        />
      </div>
      <label className="block space-y-1">
        <span className="block text-xs text-muted-foreground">
          {t('admin.wallet.instructions')}
        </span>
        <textarea
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          rows={3}
          maxLength={2000}
          value={input.instructions}
          onChange={(event) => set('instructions', event.target.value)}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={input.isActive}
          onChange={(event) => set('isActive', event.target.checked)}
        />
        <span>{t('admin.wallet.active')}</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={save.isPending || !input.title.trim() || !input.destination.trim()}
          onClick={() => setConfirmOpen(true)}
        >
          {t('admin.wallet.save')}
        </Button>
        <Button variant="outline" onClick={onDone}>
          {t('admin.wallet.cancel')}
        </Button>
      </div>
      {save.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {walletErrorText(save.error, t)}
        </p>
      ) : null}

      <StepUpDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('admin.wallet.save')}
        description={t('admin.wallet.methodConfirmHint')}
        confirmLabel={t('admin.wallet.save')}
        preview={
          <div data-wallet-method-preview="">
            <p className="font-medium">{input.title}</p>
            <p className="mt-1 text-muted-foreground" dir="ltr">
              {input.kind} · {input.currency} · {input.destination}
            </p>
          </div>
        }
        onConfirm={async ({ stepUpTimestamp }) => {
          await save.mutateAsync({ id, input, stepUpTimestamp })
          setConfirmOpen(false)
          onDone()
        }}
      />
    </Card>
  )
}

function BusinessesTab() {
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

function BusinessWallet({ workspace }: { workspace: AdminWalletWorkspace }) {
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
