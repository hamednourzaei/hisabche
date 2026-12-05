'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Input,
  SelectField,
  Skeleton,
  TableColumn,
} from '@/components/ui'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import {
  useAdminAiBudgets,
  useDeleteAdminAiBudget,
  useSaveAdminAiBudget,
  type AiBudgetItem,
} from '@/hooks/use-admin-ai-admin'
import { moneyFromMicros, errorText } from './ai-section-shared'

// ─── Section: monthly budgets ────────────────────────────────────────────

export function BudgetsSection() {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const { data, isLoading, isError, refetch } = useAdminAiBudgets()
  const save = useSaveAdminAiBudget()
  const remove = useDeleteAdminAiBudget()

  const [draft, setDraft] = useState({
    scope: 'platform' as 'platform' | 'workspace',
    workspaceId: '',
    currency: 'USD',
    // Entered in the currency's own unit; converted to micros on save.
    amount: '',
    alertPercent: '80',
  })
  const [pendingAction, setPendingAction] = useState<
    { kind: 'save' } | { kind: 'delete'; id: string } | null
  >(null)

  const draftMicros = Math.round(Number(draft.amount) * 1_000_000)
  const draftValid =
    /^[A-Za-z]{3}$/.test(draft.currency.trim()) &&
    Number.isFinite(Number(draft.amount)) &&
    Number(draft.amount) > 0 &&
    Number.isInteger(draftMicros) &&
    Number.isInteger(Number(draft.alertPercent)) &&
    (draft.scope === 'platform' || draft.workspaceId.trim().length > 0)

  const columns: TableColumn<AiBudgetItem>[] = [
    {
      id: 'scope',
      labelKey: 'admin.ai.budgets.scope',
      locked: true,
      render: (row) => (
        <Badge variant={row.scope === 'platform' ? 'default' : 'secondary'} className="text-xs">
          {t(`admin.ai.budgets.scopeName.${row.scope}`)}
        </Badge>
      ),
      sortValue: (row) => row.scope,
    },
    {
      id: 'currency',
      labelKey: 'admin.ai.budgets.currency',
      render: (row) => <span dir="ltr">{row.currency}</span>,
      sortValue: (row) => row.currency,
    },
    {
      id: 'limit',
      labelKey: 'admin.ai.budgets.limit',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {moneyFromMicros(row.monthlyLimitMicros, row.currency, locale)}
        </span>
      ),
      sortValue: (row) => row.monthlyLimitMicros,
    },
    {
      id: 'spent',
      labelKey: 'admin.ai.budgets.spent',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {moneyFromMicros(row.spentMicros, row.currency, locale)}
        </span>
      ),
      sortValue: (row) => row.spentMicros,
    },
    {
      id: 'percent',
      labelKey: 'admin.ai.budgets.percent',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {row.percentUsed === null ? UNKNOWN_VALUE : `${adminNumber(row.percentUsed, locale, 1)}%`}
        </span>
      ),
      sortValue: (row) => row.percentUsed,
    },
    {
      id: 'alert',
      labelKey: 'admin.ai.budgets.alertPercent',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">{adminNumber(row.alertPercent, locale)}%</span>
      ),
      sortValue: (row) => row.alertPercent,
    },
    {
      id: 'actions',
      labelKey: 'admin.ai.budgets.actions',
      align: 'end',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setPendingAction({ kind: 'delete', id: row.id })}
        >
          {t('common.delete')}
        </Button>
      ),
    },
  ]

  return (
    <>
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.ai.budgets.title')}</CardTitle>
          <CardDescription>{t('admin.ai.budgets.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isError ? (
            <ErrorState message={t('admin.ai.budgets.loadFailed')} onRetry={() => void refetch()} />
          ) : isLoading ? (
            <Skeleton className="h-10 rounded-lg" />
          ) : (
            <DataTable
              tableId="admin-ai-budgets"
              t={tableT}
              rows={data ?? []}
              columns={columns}
              rowKey={(row) => row.id}
              caption={t('admin.ai.budgets.title')}
              emptyState={
                <EmptyState
                  title={t('admin.ai.budgets.empty')}
                  description={t('admin.ai.budgets.emptyHint')}
                />
              }
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.budgets.scope')}
              </span>
              <SelectField
                value={draft.scope}
                onChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    scope: value as 'platform' | 'workspace',
                  }))
                }
                options={[
                  { value: 'platform', label: t('admin.ai.budgets.scopeName.platform') },
                  { value: 'workspace', label: t('admin.ai.budgets.scopeName.workspace') },
                ]}
                aria-label={t('admin.ai.budgets.scope')}
              />
            </label>
            {draft.scope === 'workspace' ? (
              <label className="space-y-1.5">
                <span className="text-xs text-[hsl(var(--fg-secondary))]">
                  {t('admin.ai.workspaceId')}
                </span>
                <Input
                  value={draft.workspaceId}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, workspaceId: event.target.value }))
                  }
                  placeholder="00000000-0000-0000-0000-000000000000"
                />
              </label>
            ) : null}
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.budgets.currency')}
              </span>
              <Input
                value={draft.currency}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    currency: event.target.value.toUpperCase(),
                  }))
                }
                maxLength={3}
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.budgets.limit')}
              </span>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={draft.amount}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, amount: event.target.value }))
                }
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.budgets.alertPercent')}
              </span>
              <Input
                type="number"
                min={1}
                max={100}
                value={draft.alertPercent}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, alertPercent: event.target.value }))
                }
              />
            </label>
          </div>

          <p className="text-xs text-[hsl(var(--fg-tertiary))]">{t('admin.ai.budgets.hint')}</p>

          <Button
            type="button"
            disabled={!draftValid || save.isPending}
            onClick={() => setPendingAction({ kind: 'save' })}
          >
            {save.isPending ? t('common.saving') : t('admin.ai.budgets.add')}
          </Button>

          {save.isError ? (
            <p className="text-xs text-[hsl(var(--color-destructive))]" role="alert">
              {errorText(save.error, t('admin.error.generic'))}
            </p>
          ) : null}
          {remove.isError ? (
            <p className="text-xs text-[hsl(var(--color-destructive))]" role="alert">
              {errorText(remove.error, t('admin.error.generic'))}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <StepUpDialog
        open={pendingAction !== null}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={
          pendingAction?.kind === 'delete'
            ? t('admin.ai.budgets.deleteTitle')
            : t('admin.ai.budgets.confirmTitle')
        }
        description={
          pendingAction?.kind === 'delete'
            ? t('admin.ai.budgets.deleteDesc')
            : t('admin.ai.budgets.confirmDesc')
        }
        onConfirm={async ({ stepUpTimestamp }) => {
          if (!pendingAction) return
          if (pendingAction.kind === 'delete') {
            await remove.mutateAsync({ id: pendingAction.id, stepUpTimestamp })
          } else {
            await save.mutateAsync({
              scope: draft.scope,
              workspaceId: draft.scope === 'workspace' ? draft.workspaceId.trim() : undefined,
              currency: draft.currency.trim().toUpperCase(),
              monthlyLimitMicros: draftMicros,
              alertPercent: Number(draft.alertPercent),
              stepUpTimestamp,
            })
            setDraft((current) => ({ ...current, amount: '' }))
          }
          setPendingAction(null)
        }}
      />
    </>
  )
}
