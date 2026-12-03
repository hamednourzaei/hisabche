'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Landmark } from 'lucide-react'
import {
  useBankTransfer,
  useBudgets,
  useBudgetVariance,
  useCancelFxTradeDraft,
  useCreateFxTradeDraft,
  useFxTradeDraft,
  useFxTradeDrafts,
  useMyCapabilities,
  useSubmitFxTradeDraft,
  useTaxReturn,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function AccountingTreasuryPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('accounting.read') === true
  const [budgetId, setBudgetId] = useState('')
  const [fxDraftId, setFxDraftId] = useState('')
  const [amountMinor, setAmountMinor] = useState('')

  const budgets = useBudgets()
  const variance = useBudgetVariance()
  const taxReturn = useTaxReturn({ from: '2026-01-01', to: '2026-12-31' })
  const fxDrafts = useFxTradeDrafts()
  const fxDraft = useFxTradeDraft(fxDraftId || null)
  const bankTransfer = useBankTransfer()
  const createFx = useCreateFxTradeDraft()
  const submitFx = useSubmitFxTradeDraft()
  const cancelFx = useCancelFxTradeDraft()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.treasury')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={budgetId}
            onChange={(e) => setBudgetId(e.target.value)}
            placeholder={t('workbench.fields.budgetId')}
          />
          <Input
            value={fxDraftId}
            onChange={(e) => setFxDraftId(e.target.value)}
            placeholder={t('workbench.fields.draftId')}
          />
          <Input
            type="number"
            value={amountMinor}
            onChange={(e) => setAmountMinor(e.target.value)}
            placeholder={t('workbench.fields.amount')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!amountMinor.trim() || bankTransfer.isPending}
            onClick={() =>
              void bankTransfer.mutateAsync({
                sessionId: budgetId.trim() || 'default',
                transferId: fxDraftId.trim() || 'transfer-1',
                direction: 'to_bank',
                amountMinor: Math.max(1, Number(amountMinor) || 1),
                reason: 'treasury',
              })
            }
          >
            {t('workbench.actions.transfer')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={createFx.isPending}
            onClick={() => void createFx.mutateAsync({})}
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!fxDraftId.trim() || submitFx.isPending}
            onClick={() => void submitFx.mutateAsync(fxDraftId.trim())}
          >
            {t('workbench.actions.submit')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={!fxDraftId.trim() || cancelFx.isPending}
            onClick={() => void cancelFx.mutateAsync(fxDraftId.trim())}
          >
            {t('common.cancel')}
          </Button>
        </div>
        <StructuredDataView
          data={variance.data ?? fxDraft.data ?? taxReturn.data ?? budgets.data ?? fxDrafts.data}
        />
      </CardContent>
    </Card>
  )
}
