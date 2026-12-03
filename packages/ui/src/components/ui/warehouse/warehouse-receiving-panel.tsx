'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { PackageCheck } from 'lucide-react'
import { toIsoDay } from '@hisabche/formatting'
import {
  useDraftPOFromReorder,
  useMyCapabilities,
  useNotifyMeDispatch,
  usePurchaseOrder,
  useReceiveGoods,
  useRegisterWarranty,
  useSerialAction,
  useSerialHolds,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function WarehouseReceivingPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('inventory.read') === true
  const [serialId, setSerialId] = useState('')
  const [poId, setPoId] = useState('')
  const [productId, setProductId] = useState('')

  const serialHolds = useSerialHolds(productId || undefined)
  const serialAction = useSerialAction('return')
  const po = usePurchaseOrder(poId || '')
  const receiveGoods = useReceiveGoods()
  const draftPo = useDraftPOFromReorder()
  const registerWarranty = useRegisterWarranty()
  const notifyDispatch = useNotifyMeDispatch()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PackageCheck className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.receiving')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={serialId}
            onChange={(e) => setSerialId(e.target.value)}
            placeholder={t('workbench.fields.serialId')}
          />
          <Input
            value={poId}
            onChange={(e) => setPoId(e.target.value)}
            placeholder={t('workbench.fields.poId')}
          />
          <Input
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            placeholder={t('workbench.fields.productId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!serialId.trim() || serialAction.isPending}
            onClick={() =>
              void serialAction.mutateAsync({ serialId: serialId.trim(), action: 'release' })
            }
          >
            {t('workbench.actions.releaseSerial')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!poId.trim() || receiveGoods.isPending}
            onClick={() => void receiveGoods.mutateAsync(poId.trim())}
          >
            {t('workbench.actions.receive')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!productId.trim() || draftPo.isPending}
            onClick={() =>
              void draftPo.mutateAsync([
                {
                  supplierId: poId.trim() || 'default',
                  productId: productId.trim(),
                  suggestedQuantity: 1,
                },
              ])
            }
          >
            {t('workbench.actions.draftPo')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!serialId.trim() || registerWarranty.isPending}
            onClick={() =>
              void registerWarranty.mutateAsync({
                invoiceId: poId.trim() || 'inv-1',
                productId: productId.trim() || 'prod-1',
                serialNumber: serialId.trim(),
                startDate: toIsoDay(new Date()),
                warrantyMonths: 12,
              })
            }
          >
            {t('workbench.actions.warranty')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!productId.trim() || notifyDispatch.isPending}
            onClick={() => void notifyDispatch.mutateAsync(productId.trim())}
          >
            {t('workbench.actions.notifyStock')}
          </Button>
        </div>
        <StructuredDataView data={po.data ?? serialHolds.data} />
      </CardContent>
    </Card>
  )
}
