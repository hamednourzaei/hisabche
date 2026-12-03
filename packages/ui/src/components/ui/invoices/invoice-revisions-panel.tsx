'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { FileDiff } from 'lucide-react'
import {
  useDocumentRevisions,
  useInvoicesInfinite,
  useMyCapabilities,
  useUnitsByDimension,
  useUnmatchLine,
  useUpdateInvoice,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function InvoiceRevisionsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('invoice.read') === true
  const [invoiceId, setInvoiceId] = useState('')
  const [lineId, setLineId] = useState('')
  const [dimension, setDimension] = useState('weight')

  const invoicesInf = useInvoicesInfinite({ limit: 20, sortDirection: 'desc' })
  const revisions = useDocumentRevisions('invoice', invoiceId || undefined)
  const units = useUnitsByDimension('weight')
  const updateInvoice = useUpdateInvoice()
  const unmatchLine = useUnmatchLine()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileDiff className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.invoiceRevisions')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            placeholder={t('workbench.fields.invoiceId')}
          />
          <Input
            value={lineId}
            onChange={(e) => setLineId(e.target.value)}
            placeholder={t('workbench.fields.lineId')}
          />
          <Input
            value={dimension}
            onChange={(e) => setDimension(e.target.value)}
            placeholder="weight"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!invoiceId.trim() || updateInvoice.isPending}
            onClick={() => void updateInvoice.mutateAsync({ id: invoiceId.trim() })}
          >
            {t('common.update')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!lineId.trim() || unmatchLine.isPending}
            onClick={() => void unmatchLine.mutateAsync(lineId.trim())}
          >
            {t('workbench.actions.unmatch')}
          </Button>
        </div>
        <StructuredDataView
          data={
            revisions.data ??
            units.data ?? {
              loadedPages: invoicesInf.data?.pages.length ?? 0,
            }
          }
        />
      </CardContent>
    </Card>
  )
}
