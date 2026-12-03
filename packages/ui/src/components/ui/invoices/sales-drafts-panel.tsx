'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ClipboardList } from 'lucide-react'
import {
  useCancelSalesOrderDraft,
  useCreateSalesOrderDraft,
  useMyCapabilities,
  usePromotionQuote,
  useRecordOrder,
  useSalesOrder,
  useSalesOrderDraft,
  useSalesOrderDrafts,
  useSubmitSalesOrderDraft,
  useUpdateSalesOrderDraft,
  useVoidOrder,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function SalesDraftsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canSales = caps.can('invoice.read') === true
  const [draftId, setDraftId] = useState('')
  const [orderId, setOrderId] = useState('')
  const [promoCode, setPromoCode] = useState('')

  const drafts = useSalesOrderDrafts()
  const draft = useSalesOrderDraft(draftId || null)
  const order = useSalesOrder(orderId || null)
  const createDraft = useCreateSalesOrderDraft()
  const updateDraft = useUpdateSalesOrderDraft()
  const submitDraft = useSubmitSalesOrderDraft()
  const cancelDraft = useCancelSalesOrderDraft()
  const recordOrder = useRecordOrder()
  const voidOrder = useVoidOrder()
  const promoQuote = usePromotionQuote()

  if (!canSales) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.salesDrafts')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={draftId}
            onChange={(e) => setDraftId(e.target.value)}
            placeholder={t('workbench.fields.draftId')}
          />
          <Input
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder={t('workbench.fields.orderId')}
          />
          <Input
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value)}
            placeholder={t('workbench.fields.promoCode')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={createDraft.isPending}
            onClick={() => void createDraft.mutateAsync({ lines: [] })}
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!draftId.trim() || updateDraft.isPending}
            onClick={() => void updateDraft.mutateAsync({ id: draftId.trim(), lines: [] })}
          >
            {t('common.update')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!draftId.trim() || submitDraft.isPending}
            onClick={() => void submitDraft.mutateAsync(draftId.trim())}
          >
            {t('workbench.actions.submit')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={!draftId.trim() || cancelDraft.isPending}
            onClick={() => void cancelDraft.mutateAsync(draftId.trim())}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={recordOrder.isPending}
            onClick={() =>
              void recordOrder.mutateAsync({
                items: [],
                channel: 'pos',
                paymentMethod: 'cash',
              } as never)
            }
          >
            {t('workbench.actions.recordOrder')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={!orderId.trim() || voidOrder.isPending}
            onClick={() => void voidOrder.mutateAsync(orderId.trim())}
          >
            {t('workbench.actions.voidOrder')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!promoCode.trim() || promoQuote.isPending}
            onClick={() => void promoQuote.mutateAsync({ code: promoCode.trim(), lines: [] })}
          >
            {t('workbench.actions.quote')}
          </Button>
        </div>
        <StructuredDataView data={draft.data ?? order.data ?? drafts.data} />
      </CardContent>
    </Card>
  )
}
