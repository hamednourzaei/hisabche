'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Cpu } from 'lucide-react'
import {
  useAllocateJointCost,
  useColdStorageLogs,
  useCreateColdStorageLog,
  useCreateOperationalChecklist,
  useCrossSellPairs,
  useGenerateShelfLabels,
  useMyCapabilities,
  useOmegaAllergensPropagate,
  useOmegaCarbonScope,
  useOmegaCustomsLandedCost,
  useOmegaDropshipRoute,
  useOmegaMinorityInterest,
  useOmegaSspAllocate,
  useOmegaTransferPrice,
  useOmegaUtilityValidate,
  useOperationalChecklists,
} from '@hisabche/api'
import { PageShellHeader, PageTemplate } from '../page-template'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { Input } from '../input'

export function AdvancedEnginesHubContainer() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('report.operational.read') === true
  const canWrite = caps.can('invoice.create') === true

  const crossSell = useCrossSellPairs()
  const coldStorage = useColdStorageLogs()
  const checklists = useOperationalChecklists()

  const allocateJoint = useAllocateJointCost()
  const addColdLog = useCreateColdStorageLog()
  const addChecklist = useCreateOperationalChecklist()
  const shelfLabels = useGenerateShelfLabels()

  const customsLanded = useOmegaCustomsLandedCost()
  const sspAllocate = useOmegaSspAllocate()
  const dropshipRoute = useOmegaDropshipRoute()
  const transferPrice = useOmegaTransferPrice()
  const utilityValidate = useOmegaUtilityValidate()
  const carbonScope = useOmegaCarbonScope()
  const minorityInterest = useOmegaMinorityInterest()
  const allergens = useOmegaAllergensPropagate()

  const [payloadText, setPayloadText] = useState('{}')
  const [lastOutput, setLastOutput] = useState<unknown>(null)

  if (!canRead) {
    return (
      <PageTemplate template="hub">
        <PageShellHeader title={t('engines.title')} subtitle={t('engines.subtitle')} />
        <Card>
          <CardContent className="py-8 text-center text-sm text-[hsl(var(--fg-secondary))]">
            {t('common.forbidden')}
          </CardContent>
        </Card>
      </PageTemplate>
    )
  }

  const parseInput = (): Record<string, unknown> => {
    try {
      return JSON.parse(payloadText) as Record<string, unknown>
    } catch {
      return {}
    }
  }

  const runAction = async (fn: (arg: never) => Promise<unknown>) => {
    const out = await fn(parseInput() as never)
    setLastOutput(out)
  }

  return (
    <PageTemplate template="hub">
      <PageShellHeader title={t('engines.title')} subtitle={t('engines.subtitle')} />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="size-4" aria-hidden="true" />
            <span>{t('engines.runnerTitle')}</span>
          </CardTitle>
          <CardDescription>{t('engines.runnerHelp')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            aria-label={t('engines.payloadLabel')}
          />
          <div className="flex flex-wrap gap-2">
            {canWrite ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(allocateJoint.mutateAsync)}
                >
                  Joint Cost
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(addColdLog.mutateAsync)}
                >
                  Cold Storage Log
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(addChecklist.mutateAsync)}
                >
                  Checklist
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(shelfLabels.mutateAsync)}
                >
                  Shelf Labels
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(customsLanded.mutateAsync)}
                >
                  Customs Landed
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(sspAllocate.mutateAsync)}
                >
                  IFRS-15 SSP
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(dropshipRoute.mutateAsync)}
                >
                  Dropship Route
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(transferPrice.mutateAsync)}
                >
                  Transfer Price
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(utilityValidate.mutateAsync)}
                >
                  Utility Validate
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(carbonScope.mutateAsync)}
                >
                  Carbon Scope
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(minorityInterest.mutateAsync)}
                >
                  Minority Interest
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction(allergens.mutateAsync)}
                >
                  Allergens
                </Button>
              </>
            ) : null}
          </div>
          <pre className="max-h-56 overflow-auto rounded-xl bg-[hsl(var(--surface-muted))] p-3 text-xs">
            {JSON.stringify(
              lastOutput ?? {
                crossSell: crossSell.data ?? [],
                coldStorage: coldStorage.data ?? [],
                checklists: checklists.data ?? [],
              },
              null,
              2,
            )}
          </pre>
        </CardContent>
      </Card>
    </PageTemplate>
  )
}
