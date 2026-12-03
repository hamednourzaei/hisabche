'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { z } from 'zod'
import { Calculator } from 'lucide-react'
import {
  useMyCapabilities,
  useOmegaAllergensPropagate,
  useOmegaCarbonScope,
  useOmegaCustomsLandedCost,
  useOmegaDropshipRoute,
  useOmegaMinorityInterest,
  useOmegaSspAllocate,
  useOmegaTransferPrice,
  useOmegaUtilityValidate,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { SelectField } from '../select-field'
import { StructuredDataView } from './structured-kv'

type OmegaEngineId =
  | 'customsLanded'
  | 'sspAllocate'
  | 'dropshipRoute'
  | 'transferPrice'
  | 'utilityValidate'
  | 'carbonScope'
  | 'minorityInterest'
  | 'allergens'

const numericAmountSchema = z.object({
  amountMinor: z.coerce.number().nonnegative(),
  ratePercent: z.coerce.number().min(0).max(100),
})

export function AdvancedOmegaEnginesPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canWrite = caps.can('invoice.create') === true

  const customsLanded = useOmegaCustomsLandedCost()
  const sspAllocate = useOmegaSspAllocate()
  const dropshipRoute = useOmegaDropshipRoute()
  const transferPrice = useOmegaTransferPrice()
  const utilityValidate = useOmegaUtilityValidate()
  const carbonScope = useOmegaCarbonScope()
  const minorityInterest = useOmegaMinorityInterest()
  const allergens = useOmegaAllergensPropagate()

  const [engine, setEngine] = useState<OmegaEngineId>('customsLanded')
  const [amountInput, setAmountInput] = useState('')
  const [rateInput, setRateInput] = useState('10')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [output, setOutput] = useState<unknown>(null)

  const handleRun = async () => {
    const parsed = numericAmountSchema.safeParse({
      amountMinor: amountInput,
      ratePercent: rateInput,
    })
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Invalid numeric input')
      return
    }
    setFieldError(null)
    const { amountMinor, ratePercent } = parsed.data
    if (engine === 'customsLanded') {
      setOutput(
        await customsLanded.mutateAsync({ cifMinor: amountMinor, dutyPct: ratePercent } as never),
      )
    } else if (engine === 'sspAllocate') {
      setOutput(
        await sspAllocate.mutateAsync({ contractTotalMinor: amountMinor, items: [] } as never),
      )
    } else if (engine === 'dropshipRoute') {
      setOutput(await dropshipRoute.mutateAsync({ orderValueMinor: amountMinor } as never))
    } else if (engine === 'transferPrice') {
      setOutput(
        await transferPrice.mutateAsync({
          costMinor: amountMinor,
          markupPct: ratePercent,
        } as never),
      )
    } else if (engine === 'utilityValidate') {
      setOutput(
        await utilityValidate.mutateAsync({ units: amountMinor, tariffPct: ratePercent } as never),
      )
    } else if (engine === 'carbonScope') {
      setOutput(
        await carbonScope.mutateAsync({ fuelUnits: amountMinor, factor: ratePercent } as never),
      )
    } else if (engine === 'minorityInterest') {
      setOutput(
        await minorityInterest.mutateAsync({
          netIncomeMinor: amountMinor,
          nciPct: ratePercent,
        } as never),
      )
    } else {
      setOutput(await allergens.mutateAsync({ productId: String(amountMinor) } as never))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="size-4" aria-hidden="true" />
          <span>{t('engines.omegaTitle')}</span>
        </CardTitle>
        <CardDescription>{t('engines.omegaHelp')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <SelectField
          value={engine}
          onChange={(v) => {
            setEngine(v as OmegaEngineId)
            setFieldError(null)
          }}
          options={[
            { value: 'customsLanded', label: 'Customs Landed Cost' },
            { value: 'sspAllocate', label: 'IFRS-15 SSP Allocate' },
            { value: 'dropshipRoute', label: 'Dropship Route' },
            { value: 'transferPrice', label: 'Transfer Price' },
            { value: 'utilityValidate', label: 'Utility Validate' },
            { value: 'carbonScope', label: 'Carbon Scope' },
            { value: 'minorityInterest', label: 'Minority Interest' },
            { value: 'allergens', label: 'Allergens Propagate' },
          ]}
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            type="number"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder={t('workbench.fields.amount')}
          />
          <Input
            type="number"
            value={rateInput}
            onChange={(e) => setRateInput(e.target.value)}
            placeholder="%"
          />
        </div>
        {fieldError ? (
          <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
            {fieldError}
          </p>
        ) : null}
        {canWrite ? (
          <Button type="button" size="sm" onClick={() => void handleRun()}>
            {t('common.run')}
          </Button>
        ) : null}
        <StructuredDataView data={output} />
      </CardContent>
    </Card>
  )
}
