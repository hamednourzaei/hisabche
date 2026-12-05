'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Input,
  SegmentedControl,
  SelectField,
  Skeleton,
  TableColumn,
} from '@/components/ui'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import {
  useAdminAiPrices,
  useAdminAiUsage,
  useDeleteAdminAiPrice,
  useSaveAdminAiPrice,
  type AiPriceItem,
  type AiUsageRangeName,
  type AiUsageRowItem,
} from '@/hooks/use-admin-ai-admin'
import { AI_PROVIDER_OPTIONS, moneyFromMicros, errorText } from './ai-section-shared'

const USAGE_RANGES: readonly AiUsageRangeName[] = ['24h', '7d', '30d', '90d']

// ─── Section: usage + prices ─────────────────────────────────────────────

export function UsageSection() {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const [range, setRange] = useState<AiUsageRangeName>('7d')
  const { data: rows, isLoading, isError, refetch } = useAdminAiUsage(range)
  const { data: prices, isLoading: pricesLoading } = useAdminAiPrices()
  const savePrice = useSaveAdminAiPrice()
  const deletePrice = useDeleteAdminAiPrice()

  const [priceDraft, setPriceDraft] = useState({
    provider: 'anthropic' as 'anthropic' | 'openai',
    model: '',
    currency: 'USD',
    input: '',
    output: '',
  })
  const [pendingAction, setPendingAction] = useState<
    { kind: 'save-price' } | { kind: 'delete-price'; id: string } | null
  >(null)

  const usageColumns: TableColumn<AiUsageRowItem>[] = [
    {
      id: 'day',
      labelKey: 'admin.ai.usage.day',
      locked: true,
      render: (row) => <span className="tabular-nums">{adminDateTime(row.day, locale)}</span>,
      sortValue: (row) => row.day,
    },
    {
      id: 'provider',
      labelKey: 'admin.ai.usage.provider',
      render: (row) => <span dir="ltr">{row.provider || UNKNOWN_VALUE}</span>,
      sortValue: (row) => row.provider,
    },
    {
      id: 'model',
      labelKey: 'admin.ai.usage.model',
      render: (row) => (
        <span dir="ltr" className="font-mono text-xs">
          {row.model || UNKNOWN_VALUE}
        </span>
      ),
      sortValue: (row) => row.model,
    },
    {
      id: 'queries',
      labelKey: 'admin.ai.usage.queries',
      align: 'end',
      render: (row) => <span className="tabular-nums">{adminNumber(row.queries, locale)}</span>,
      sortValue: (row) => row.queries,
    },
    {
      id: 'promptTokens',
      labelKey: 'admin.ai.usage.promptTokens',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {row.promptTokens === null ? UNKNOWN_VALUE : adminNumber(row.promptTokens, locale)}
        </span>
      ),
      sortValue: (row) => row.promptTokens,
    },
    {
      id: 'completionTokens',
      labelKey: 'admin.ai.usage.completionTokens',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {row.completionTokens === null
            ? UNKNOWN_VALUE
            : adminNumber(row.completionTokens, locale)}
        </span>
      ),
      sortValue: (row) => row.completionTokens,
    },
    {
      id: 'cost',
      labelKey: 'admin.ai.usage.cost',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {moneyFromMicros(row.costMicros, row.currency, locale)}
        </span>
      ),
      sortValue: (row) => row.costMicros,
    },
    {
      id: 'unpriced',
      labelKey: 'admin.ai.usage.unpriced',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {row.unpricedQueries > 0 ? adminNumber(row.unpricedQueries, locale) : UNKNOWN_VALUE}
        </span>
      ),
      sortValue: (row) => row.unpricedQueries,
    },
  ]

  const priceColumns: TableColumn<AiPriceItem>[] = [
    {
      id: 'provider',
      labelKey: 'admin.ai.usage.provider',
      locked: true,
      render: (row) => <span dir="ltr">{row.provider}</span>,
      sortValue: (row) => row.provider,
    },
    {
      id: 'model',
      labelKey: 'admin.ai.usage.model',
      render: (row) => (
        <span dir="ltr" className="font-mono text-xs">
          {row.model}
        </span>
      ),
      sortValue: (row) => row.model,
    },
    {
      id: 'currency',
      labelKey: 'admin.ai.price.currency',
      render: (row) => <span dir="ltr">{row.currency}</span>,
      sortValue: (row) => row.currency,
    },
    {
      id: 'input',
      labelKey: 'admin.ai.price.input',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {moneyFromMicros(row.inputMicrosPerMillion, row.currency, locale)}
        </span>
      ),
      sortValue: (row) => row.inputMicrosPerMillion,
    },
    {
      id: 'output',
      labelKey: 'admin.ai.price.output',
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {moneyFromMicros(row.outputMicrosPerMillion, row.currency, locale)}
        </span>
      ),
      sortValue: (row) => row.outputMicrosPerMillion,
    },
    {
      id: 'actions',
      labelKey: 'admin.ai.price.actions',
      align: 'end',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setPendingAction({ kind: 'delete-price', id: row.id })}
        >
          {t('common.delete')}
        </Button>
      ),
    },
  ]

  const draftValid =
    priceDraft.model.trim().length > 0 &&
    /^[A-Za-z]{3}$/.test(priceDraft.currency.trim()) &&
    Number.isInteger(Number(priceDraft.input)) &&
    Number.isInteger(Number(priceDraft.output))

  return (
    <>
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.ai.usage.title')}</CardTitle>
          <CardDescription>{t('admin.ai.usage.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <SegmentedControl
            label={t('admin.ai.usage.title')}
            value={range}
            onChange={setRange}
            options={USAGE_RANGES.map((value) => ({
              value,
              label: t(`admin.ai.usage.range.${value}`),
            }))}
          />

          {isError ? (
            <ErrorState message={t('admin.ai.usage.loadFailed')} onRetry={() => void refetch()} />
          ) : isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 rounded-lg" />
              <Skeleton className="h-10 rounded-lg" />
            </div>
          ) : (
            <DataTable
              tableId="admin-ai-usage"
              t={tableT}
              rows={rows ?? []}
              columns={usageColumns}
              rowKey={(row, index) => `${row.day}-${row.model}-${index}`}
              caption={t('admin.ai.usage.title')}
              emptyState={
                <EmptyState
                  title={t('admin.ai.usage.empty')}
                  description={t('admin.ai.usage.emptyHint')}
                />
              }
            />
          )}
          <p className="text-xs text-[hsl(var(--fg-tertiary))]">
            {t('admin.ai.usage.unpricedHint')}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.ai.price.title')}</CardTitle>
          <CardDescription>{t('admin.ai.price.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {pricesLoading ? (
            <Skeleton className="h-10 rounded-lg" />
          ) : (
            <DataTable
              tableId="admin-ai-prices"
              t={tableT}
              rows={prices ?? []}
              columns={priceColumns}
              rowKey={(row) => row.id}
              caption={t('admin.ai.price.title')}
              emptyState={
                <EmptyState
                  title={t('admin.ai.price.empty')}
                  description={t('admin.ai.price.emptyHint')}
                />
              }
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.providerName')}
              </span>
              <SelectField
                value={priceDraft.provider}
                onChange={(value) =>
                  setPriceDraft((current) => ({
                    ...current,
                    provider: value as 'anthropic' | 'openai',
                  }))
                }
                options={AI_PROVIDER_OPTIONS}
                aria-label={t('admin.ai.provider')}
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">{t('admin.ai.model')}</span>
              <Input
                value={priceDraft.model}
                onChange={(event) =>
                  setPriceDraft((current) => ({ ...current, model: event.target.value }))
                }
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.price.currency')}
              </span>
              <Input
                value={priceDraft.currency}
                onChange={(event) =>
                  setPriceDraft((current) => ({
                    ...current,
                    currency: event.target.value.toUpperCase(),
                  }))
                }
                maxLength={3}
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.price.input')}
              </span>
              <Input
                type="number"
                min={0}
                value={priceDraft.input}
                onChange={(event) =>
                  setPriceDraft((current) => ({ ...current, input: event.target.value }))
                }
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('admin.ai.price.output')}
              </span>
              <Input
                type="number"
                min={0}
                value={priceDraft.output}
                onChange={(event) =>
                  setPriceDraft((current) => ({ ...current, output: event.target.value }))
                }
              />
            </label>
          </div>

          <p className="text-xs text-[hsl(var(--fg-tertiary))]">{t('admin.ai.price.hint')}</p>

          <Button
            type="button"
            disabled={!draftValid || savePrice.isPending}
            onClick={() => setPendingAction({ kind: 'save-price' })}
          >
            {savePrice.isPending ? t('common.saving') : t('admin.ai.price.add')}
          </Button>

          {savePrice.isError ? (
            <p className="text-xs text-[hsl(var(--color-destructive))]" role="alert">
              {errorText(savePrice.error, t('admin.error.generic'))}
            </p>
          ) : null}
          {deletePrice.isError ? (
            <p className="text-xs text-[hsl(var(--color-destructive))]" role="alert">
              {errorText(deletePrice.error, t('admin.error.generic'))}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <StepUpDialog
        open={pendingAction !== null}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={
          pendingAction?.kind === 'delete-price'
            ? t('admin.ai.price.deleteTitle')
            : t('admin.ai.price.confirmTitle')
        }
        description={
          pendingAction?.kind === 'delete-price'
            ? t('admin.ai.price.deleteDesc')
            : t('admin.ai.price.confirmDesc')
        }
        onConfirm={async ({ stepUpTimestamp }) => {
          if (!pendingAction) return
          if (pendingAction.kind === 'delete-price') {
            await deletePrice.mutateAsync({ id: pendingAction.id, stepUpTimestamp })
          } else {
            await savePrice.mutateAsync({
              provider: priceDraft.provider,
              model: priceDraft.model.trim(),
              currency: priceDraft.currency.trim().toUpperCase(),
              inputMicrosPerMillion: Number(priceDraft.input),
              outputMicrosPerMillion: Number(priceDraft.output),
              stepUpTimestamp,
            })
            setPriceDraft((current) => ({ ...current, model: '', input: '', output: '' }))
          }
          setPendingAction(null)
        }}
      />
    </>
  )
}
