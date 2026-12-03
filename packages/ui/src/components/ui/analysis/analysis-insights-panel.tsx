'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { BarChart3 } from 'lucide-react'
import {
  useAiQuery,
  useDimensionTotals,
  useEntitySummary,
  useEventStats,
  useFinancialAnalytics,
  useInventoryAnalytics,
  useMyCapabilities,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function AnalysisInsightsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('report.read') === true || caps.can('accounting.read') === true
  const [question, setQuestion] = useState('')
  const [dimensionId, setDimensionId] = useState('')
  const [entityType, setEntityType] = useState('customer')
  const [entityId, setEntityId] = useState('')

  const financial = useFinancialAnalytics(canRead)
  const inventory = useInventoryAnalytics(canRead)
  const events = useEventStats(canRead)
  const dimensionTotals = useDimensionTotals(dimensionId || undefined)
  const entitySummary = useEntitySummary(entityType, entityId)
  const aiQuery = useAiQuery()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.analytics')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('workbench.fields.aiQuestion')}
          />
          <Input
            value={dimensionId}
            onChange={(e) => setDimensionId(e.target.value)}
            placeholder={t('workbench.fields.dimensionId')}
          />
          <div className="flex gap-2">
            <Input
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              placeholder={t('workbench.fields.entityId')}
            />
            <Button
              type="button"
              size="sm"
              disabled={!question.trim() || aiQuery.isPending}
              onClick={() => void aiQuery.mutateAsync({ prompt: question.trim() })}
            >
              {t('workbench.actions.ask')}
            </Button>
          </div>
        </div>
        <StructuredDataView
          data={
            aiQuery.data ??
            entitySummary.data ??
            dimensionTotals.data ?? {
              financial: Boolean(financial.data),
              inventory: Boolean(inventory.data),
              events: Boolean(events.data),
            }
          }
        />
      </CardContent>
    </Card>
  )
}
