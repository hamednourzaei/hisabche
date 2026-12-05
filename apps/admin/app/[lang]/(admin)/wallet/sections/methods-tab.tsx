'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { CURRENCY_CODES } from '@hisabche/validation'
import { walletErrorText } from '@hisabche/ui'
import { Button, Card, EmptyState, Input, SelectField, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { useAdminWalletMethods, useSaveWalletMethod } from '@/hooks/use-admin-wallet'
import { type AdminWalletMethodInput } from '@/hooks/use-admin-wallet'

const EMPTY_METHOD: AdminWalletMethodInput = {
  kind: 'card_to_card',
  currency: 'IRT',
  title: '',
  instructions: '',
  destination: '',
  isActive: true,
  sortOrder: 0,
}

export function MethodsTab() {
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

export function MethodForm({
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
