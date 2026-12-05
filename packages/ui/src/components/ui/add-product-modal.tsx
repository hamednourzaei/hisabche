'use client'

import { UnitSelect, toValidUnit } from './units/unit-select'
import { memo, useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { DollarSign, Package, Loader2 } from 'lucide-react'
import { Button } from './button'
import { Input } from './input'
import { parseSessionMinutes } from '../../lib/session-minutes'
import { MoneyInput } from './money-input'
import { Label } from './label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './dialog'
import { SegmentedControl } from './segmented-control'
import { useCreateProduct } from '@hisabche/api'
import { useSyncStore, useBackupStore } from '@hisabche/store'
import { barcodeTakenMessage } from '../../lib/barcode/barcode-errors'
import { useBusinessProfile } from '../../hooks/use-business-profile'
import { useTerminology } from '../../hooks/use-terminology'
import { translateOr } from '../../lib/translate-or'

type AddProductModalProps = {
  open: boolean
  onClose: () => void
  onCreated?: () => void
  /** Prefilled from a scan the store did not know («unknown barcode → create»). */
  initialBarcode?: string | undefined
}

/**
 * ⚠️ WAS `"piece" | "kg" | "liter" | "meter" | "box"` — FIVE OF FIFTEEN.
 *
 * `units` (phase-l-01) seeds fifteen codes and `unitSchema` accepts all of
 * them. Narrowing to five here did not merely hide options: `toUnitType`
 * coerced everything else to "piece", so a product measured in grams opened
 * as «عدد» and SAVING the form wrote "piece" over the real unit — a silent
 * data change, structurally the T1 currency-to-AFN defect. See T2.
 */
type UnitType = string

type FormData = {
  name: string
  barcode: string
  quantity: number
  buyPrice: number
  sellPrice: number
  unit: UnitType
  offeringType: 'goods' | 'service' | 'package'
  /** 1 / 6 / 12 months once the package is first used; null = it never expires. Only a package has one. */
  packageTermMonths: 1 | 6 | 12 | null
  /** The usual length of one session, typed (minutes). Services and packages only. */
  sessionDurationMin: string
}

const inputClass =
  'bg-[hsl(var(--surface-base))] border-[hsl(var(--border-default))] text-[hsl(var(--fg-primary))] placeholder:text-[hsl(var(--fg-tertiary))] focus:border-[hsl(var(--color-primary)/0.5)] focus:ring-1 focus:ring-[hsl(var(--color-primary)/0.3)] min-h-[44px]'

export const AddProductModal = memo(function AddProductModal({
  open,
  onClose,
  onCreated,
  initialBarcode,
}: AddProductModalProps) {
  const t = useTranslations()
  const { profile } = useBusinessProfile()
  const { term } = useTerminology()
  const createProduct = useCreateProduct()
  const { setSaveStatus } = useSyncStore()
  const { addAuditEntry } = useBackupStore()
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [formData, setFormData] = useState<FormData>({
    name: '',
    barcode: initialBarcode ?? '',
    quantity: 0,
    buyPrice: 0,
    sellPrice: 0,
    unit: profile.productDefaults.unit,
    offeringType: 'goods',
    packageTermMonths: null,
    sessionDurationMin: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  // The modal stays mounted; a scan that opens it later brings its barcode.
  useEffect(() => {
    if (open && initialBarcode) setFormData((prev) => ({ ...prev, barcode: initialBarcode }))
  }, [open, initialBarcode])

  const validate = useCallback((): boolean => {
    const newErrors: Record<string, string> = {}
    if (!formData.name.trim()) {
      newErrors.name = t('product.nameRequired')
    }
    if (formData.offeringType !== 'service' && formData.quantity < 0) {
      newErrors.quantity = t('validation.min')
    }
    if (formData.buyPrice < 0) {
      newErrors.buyPrice = t('validation.min')
    }
    if (formData.sellPrice < 0) {
      newErrors.sellPrice = t('validation.min')
    }
    if (
      formData.offeringType !== 'goods' &&
      parseSessionMinutes(formData.sessionDurationMin) === undefined
    ) {
      newErrors.sessionDurationMin = t('product.sessionLengthInvalid')
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }, [formData, t])

  const handleChange = useCallback((field: keyof FormData, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => {
      const newErrors = { ...prev }
      delete newErrors[field]
      return newErrors
    })
  }, [])

  const handleSubmit = useCallback(async () => {
    if (!validate()) return

    setIsSubmitting(true)
    setSaveStatus('saving')

    // A service and a package move no stock; only a package carries a term.
    const isService = formData.offeringType !== 'goods'
    const unit = toValidUnit(formData.unit) || 'piece'
    if (!unit) {
      setErrors((prev) => ({
        ...prev,
        unit: t('warehouse.unitUnknown') || 'این واحد پشتیبانی نمی‌شود',
      }))
      return
    }

    try {
      const product = await createProduct.mutateAsync({
        name: formData.name.trim(),
        barcode: formData.barcode,
        quantity: isService ? 0 : formData.quantity,
        buyPrice: formData.buyPrice,
        sellPrice: formData.sellPrice,
        unit,
        minStockLevel: 0,
        category: 'general',
        offeringType: formData.offeringType,
        ...(formData.offeringType === 'package' && formData.packageTermMonths
          ? { packageTermMonths: formData.packageTermMonths }
          : {}),
        ...(isService && parseSessionMinutes(formData.sessionDurationMin)
          ? { sessionDurationMin: parseSessionMinutes(formData.sessionDurationMin) }
          : {}),
        isActive: true,
      })

      addAuditEntry({
        action: 'create',
        entity: 'product',
        entityId: product.id || '',
        details: `محصول جدید: ${formData.name.trim()}`,
      })

      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)

      setFormData({
        name: '',
        barcode: '',
        quantity: 0,
        buyPrice: 0,
        sellPrice: 0,
        unit: profile.productDefaults.unit,
        offeringType: 'goods',
        packageTermMonths: null,
        sessionDurationMin: '',
      })
      setErrors({})

      // ✅ FIX: این خط باعث می‌شود که کش در container پاک شود
      onCreated?.()
      onClose()
    } catch (error) {
      console.error('Failed to create product:', error)
      const taken = barcodeTakenMessage(error, t)
      setErrors(taken ? { barcode: taken } : { form: t('common.error') })
      setSaveStatus('idle')
    } finally {
      setIsSubmitting(false)
    }
  }, [
    formData,
    validate,
    createProduct,
    setSaveStatus,
    addAuditEntry,
    onCreated,
    onClose,
    t,
    profile.productDefaults.unit,
  ])

  const handleClose = useCallback(() => {
    setFormData({
      name: '',
      barcode: '',
      quantity: 0,
      buyPrice: 0,
      sellPrice: 0,
      unit: profile.productDefaults.unit,
      offeringType: 'goods',
      packageTermMonths: null,
      sessionDurationMin: '',
    })
    setErrors({})
    onClose()
  }, [onClose, profile.productDefaults.unit])

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        handleClose()
      }
    },
    [handleClose],
  )

  const isPending = isSubmitting || createProduct.isPending

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        {isPending && (
          <div className="absolute top-3 end-3 flex items-center gap-2 text-sm text-[hsl(var(--fg-secondary))]">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>{t('common.saving')}</span>
          </div>
        )}

        <DialogHeader>
          <DialogTitle>{term('addItemActionKey', t('warehouse.addProductModal'))}</DialogTitle>
          <DialogDescription>{t('warehouse.addProductDescription')}</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSubmit()
          }}
          className="space-y-4"
        >
          {/* Offering Type Switcher */}
          <div className="space-y-1">
            <Label>{t('product.offeringType') || 'نوع آیتم'}</Label>
            <SegmentedControl
              label={t('product.offeringType') || 'نوع آیتم'}
              value={formData.offeringType}
              onChange={(val) => handleChange('offeringType', val)}
              options={[
                { value: 'goods', label: t('product.goods') || 'کالا' },
                { value: 'service', label: t('product.service') || 'خدمت' },
                { value: 'package', label: t('product.package') || 'بسته' },
              ]}
            />
          </div>

          {/* A service's usual length (5 Dec 2026): the calendar ends a booking at start + this. */}
          {formData.offeringType !== 'goods' ? (
            <div className="space-y-1">
              <Label htmlFor="product-session-length">{t('product.sessionLength')}</Label>
              <Input
                id="product-session-length"
                value={formData.sessionDurationMin}
                onChange={(e) => handleChange('sessionDurationMin', e.target.value)}
                inputMode="numeric"
                placeholder={t('product.sessionLengthPlaceholder')}
                aria-invalid={Boolean(errors.sessionDurationMin)}
                className={inputClass}
              />
              {errors.sessionDurationMin ? (
                <p className="text-xs text-[hsl(var(--color-destructive))]">
                  {errors.sessionDurationMin}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* A package has a term: it starts at its first use (never at the sale) and ends 1 / 6 / 12 months later. */}
          {formData.offeringType === 'package' ? (
            <div className="space-y-1">
              <Label>{t('product.packageTerm') || 'مدت بسته'}</Label>
              <SegmentedControl
                label={t('product.packageTerm') || 'مدت بسته'}
                value={String(formData.packageTermMonths ?? 'none')}
                onChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    packageTermMonths: val === '1' ? 1 : val === '6' ? 6 : val === '12' ? 12 : null,
                  }))
                }
                options={[
                  { value: 'none', label: t('product.packageTermNone') || 'بدون مدت' },
                  { value: '1', label: t('product.packageTerm1') || '۱ ماه' },
                  { value: '6', label: t('product.packageTerm6') || '۶ ماه' },
                  { value: '12', label: t('product.packageTerm12') || '۱۲ ماه' },
                ]}
              />
              <p className="text-xs text-[hsl(var(--fg-secondary))]">
                {t('product.packageTermHint') ||
                  'مدت از اولین استفاده شروع می‌شود، نه از تاریخ فروش.'}
              </p>
            </div>
          ) : null}

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="product-name">
              {profile.vocabulary.productKey
                ? translateOr(t as never, profile.vocabulary.productKey, t('warehouse.productName'))
                : t('warehouse.productName')}
              <span className="text-[hsl(var(--color-destructive))] ms-1">*</span>
            </Label>
            <div className="relative">
              <Package className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-[hsl(var(--fg-tertiary))] pointer-events-none" />
              <Input
                id="product-name"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder={t('warehouse.productNamePlaceholder')}
                className={inputClass}
                autoFocus
                disabled={isPending}
              />
            </div>
            {errors.name && (
              <p className="text-sm text-[hsl(var(--color-destructive))]">{errors.name}</p>
            )}
          </div>

          {/* Barcode — always a string; a scanner can type straight into it */}
          <div className="space-y-2">
            <Label htmlFor="product-barcode">{t('barcode.label')}</Label>
            <Input
              id="product-barcode"
              name="barcode"
              dir="ltr"
              autoComplete="off"
              value={formData.barcode}
              onChange={(e) => handleChange('barcode', e.target.value)}
              // A scanner ends every code with Enter; here that must not submit
              // the half-filled form.
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault()
              }}
              placeholder={t('barcode.short')}
              className={inputClass}
              disabled={isPending}
            />
            {errors.barcode && (
              <p className="text-sm text-[hsl(var(--color-destructive))]" role="alert">
                {errors.barcode}
              </p>
            )}
          </div>

          {/* Quantity + Unit */}
          {formData.offeringType === 'goods' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="product-quantity">{t('warehouse.initialStock')}</Label>
                <Input
                  id="product-quantity"
                  value={formData.quantity}
                  onChange={(e) => handleChange('quantity', Number(e.target.value))}
                  type="number"
                  min={0}
                  placeholder="0"
                  className={inputClass}
                  disabled={isPending}
                />
                {errors.quantity && (
                  <p className="text-sm text-[hsl(var(--color-destructive))]">{errors.quantity}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-unit">{t('warehouse.unit')}</Label>
                <UnitSelect
                  value={formData.unit}
                  onChange={(unit) => handleChange('unit', unit)}
                  disabled={isPending}
                  className="w-full min-h-[44px]"
                  placeholder={t('warehouse.unit')}
                  t={(key, fallback) => t(key) || (fallback ?? key)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="product-unit">{t('warehouse.unit') || 'واحد تعرفه / خدمت'}</Label>
              <UnitSelect
                value={formData.unit}
                onChange={(unit) => handleChange('unit', unit)}
                disabled={isPending}
                className="w-full min-h-[44px]"
                placeholder={t('warehouse.unit')}
                t={(key, fallback) => t(key) || (fallback ?? key)}
              />
            </div>
          )}

          {/* Buy Price + Sell Price */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-buy-price">{t('warehouse.buyPrice')}</Label>
              <div className="relative">
                <DollarSign className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-[hsl(var(--fg-tertiary))] pointer-events-none" />
                <MoneyInput
                  id="product-buy-price"
                  value={formData.buyPrice}
                  onChange={(raw) => handleChange('buyPrice', Number(raw))}
                  placeholder="0.00"
                  className={`${inputClass} ps-10`}
                  disabled={isPending}
                />
              </div>
              {errors.buyPrice && (
                <p className="text-sm text-[hsl(var(--color-destructive))]">{errors.buyPrice}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-sell-price">{t('warehouse.sellPrice')}</Label>
              <div className="relative">
                <DollarSign className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-[hsl(var(--fg-tertiary))] pointer-events-none" />
                <MoneyInput
                  id="product-sell-price"
                  value={formData.sellPrice}
                  onChange={(raw) => handleChange('sellPrice', Number(raw))}
                  placeholder="0.00"
                  className={`${inputClass} ps-10`}
                  disabled={isPending}
                />
              </div>
              {errors.sellPrice && (
                <p className="text-sm text-[hsl(var(--color-destructive))]">{errors.sellPrice}</p>
              )}
            </div>
          </div>

          {/* Form Error */}
          {errors.form && (
            <p className="text-sm text-[hsl(var(--color-destructive))]">{errors.form}</p>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="w-full min-h-[44px]"
              onClick={handleClose}
              disabled={isPending}
            >
              {t('action.cancel')}
            </Button>
            <Button type="submit" className="w-full min-h-[44px]" disabled={isPending}>
              {isPending && <Loader2 className="size-4 me-2 animate-spin" />}
              {t('action.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
})

AddProductModal.displayName = 'AddProductModal'
