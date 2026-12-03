'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Factory } from 'lucide-react'
import {
  useLocalProjectBilling,
  useLocalProjectCost,
  useLocalProjects,
  useLocalProjectTime,
  useManufacturingMrpPlan,
  useMyCapabilities,
  useTimesheetBillingPreview,
  useTimesheetProfitability,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function ProjectsBillingPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('manufacturing.read') === true || caps.can('project.read') === true
  const [projectId, setProjectId] = useState('')
  const [productId, setProductId] = useState('')

  const localProjects = useLocalProjects()
  const localTime = useLocalProjectTime(projectId || null)
  const localCost = useLocalProjectCost(projectId || null)
  const localBilling = useLocalProjectBilling(projectId || null)
  const profitability = useTimesheetProfitability(canRead)
  const billingPreview = useTimesheetBillingPreview(canRead)
  const mrpPlan = useManufacturingMrpPlan()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Factory className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.mrpAndBilling')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder={t('workbench.fields.projectId')}
          />
          <Input
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            placeholder={t('workbench.fields.productId')}
          />
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!productId.trim() || mrpPlan.isPending}
          onClick={() => void mrpPlan.mutateAsync({ productId: productId.trim(), quantity: 1 })}
        >
          {t('workbench.actions.runMrp')}
        </Button>
        <StructuredDataView
          data={
            mrpPlan.data ??
            billingPreview.data ??
            profitability.data ??
            localBilling.data ??
            localCost.data ??
            localTime.data ??
            localProjects.data
          }
        />
      </CardContent>
    </Card>
  )
}
