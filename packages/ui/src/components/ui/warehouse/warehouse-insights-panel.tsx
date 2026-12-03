'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Boxes } from 'lucide-react'
import {
  useLotTrail,
  useMyCapabilities,
  useProductCostTrail,
  useProductDuplicatesCompare,
  useProductLayersByVariant,
  useProductsLowStock,
  useProductVariantsMatrix,
  useProductVariantStock,
  useUpdateProductTranslations,
  useWarehouseStock,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function WarehouseInsightsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('inventory.read') === true
  const [productId, setProductId] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [lotId, setLotId] = useState('')
  const [otherProductId, setOtherProductId] = useState('')
  const [faTitle, setFaTitle] = useState('')

  const warehouseStock = useWarehouseStock(warehouseId || undefined)
  const lowStock = useProductsLowStock(canRead)
  const variantsMatrix = useProductVariantsMatrix(productId || undefined)
  const variantStock = useProductVariantStock(productId || undefined)
  const costTrail = useProductCostTrail(productId || undefined)
  const lotTrail = useLotTrail('product', lotId || '')
  const variantLayers = useProductLayersByVariant(productId || undefined)
  const dupCompare = useProductDuplicatesCompare(Boolean(productId && otherProductId))
  const updateTranslations = useUpdateProductTranslations()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Boxes className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.inventoryInsights')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <Input
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            placeholder={t('workbench.fields.productId')}
          />
          <Input
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            placeholder={t('workbench.fields.warehouseId')}
          />
          <Input
            value={lotId}
            onChange={(e) => setLotId(e.target.value)}
            placeholder={t('workbench.fields.lotId')}
          />
          <Input
            value={otherProductId}
            onChange={(e) => setOtherProductId(e.target.value)}
            placeholder={t('workbench.fields.otherProductId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Input
            className="max-w-xs"
            value={faTitle}
            onChange={(e) => setFaTitle(e.target.value)}
            placeholder={t('workbench.fields.translation')}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!productId.trim() || !faTitle.trim() || updateTranslations.isPending}
            onClick={() =>
              void updateTranslations.mutateAsync({
                id: productId.trim(),
                translations: { fa: faTitle.trim() },
              })
            }
          >
            {t('common.save')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!productId.trim() || !otherProductId.trim() || dupCompare.isFetching}
            onClick={() => void dupCompare.refetch()}
          >
            {t('workbench.actions.compare')}
          </Button>
        </div>
        <StructuredDataView
          data={
            warehouseStock.data ??
            variantsMatrix.data ??
            variantStock.data ??
            costTrail.data ??
            lotTrail.data ??
            variantLayers.data ??
            lowStock.data
          }
        />
      </CardContent>
    </Card>
  )
}
