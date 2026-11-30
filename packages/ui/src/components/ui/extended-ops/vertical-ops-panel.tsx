'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Layers } from 'lucide-react'
import {
  apiErrorMessage,
  useRecordVerticalOp,
  useUpdateVerticalOpStatus,
  useVerticalOps,
} from '@hisabche/api'
import {
  SPECIALIZED_VERTICAL_CAPABILITIES,
  VERTICAL_CAPABILITY_SPECS,
  computeFuelVarianceMilli,
  profileAllowsCapability,
  type SpecializedVerticalCapability,
  type VerticalOpStatus,
} from '@hisabche/validation'

import { useBookCurrency } from '../../../hooks/use-book-currency'
import { useBusinessProfile } from '../../../hooks/use-business-profile'
import { useDateFormat } from '../../../hooks/use-date-format'
import { Button } from '../button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../dialog'
import { Input } from '../input'
import { SelectField } from '../select-field'
import { ExpressCard, ExpressResultBox } from './express-card'

export function VerticalOpsPanel({
  industryOnly = false,
  compactTrigger = false,
}: {
  industryOnly?: boolean | undefined
  compactTrigger?: boolean | undefined
} = {}) {
  const t = useTranslations('extendedOps.verticalOps')
  const tCaps = useTranslations('capabilities')
  const tCommon = useTranslations('common')
  const { profile, declared, businessTypes, settled } = useBusinessProfile()
  const { date } = useDateFormat()
  const bookCurrency = useBookCurrency()

  const activeCapabilities = useMemo(() => {
    const enabled = SPECIALIZED_VERTICAL_CAPABILITIES.filter((k) =>
      profileAllowsCapability(profile, k, { declared, businessTypes }),
    )
    if (declared) return enabled
    return enabled.length > 0 ? enabled : SPECIALIZED_VERTICAL_CAPABILITIES
  }, [profile, declared, businessTypes])

  const [open, setOpen] = useState(false)
  const [selectedCapability, setSelectedCapability] = useState<SpecializedVerticalCapability>(
    activeCapabilities[0] ?? 'room_nights',
  )
  const effectiveCapability = activeCapabilities.includes(selectedCapability)
    ? selectedCapability
    : (activeCapabilities[0] ?? selectedCapability)
  const [referenceCode, setReferenceCode] = useState('')
  const [title, setTitle] = useState('')
  const [amountInput, setAmountInput] = useState('')
  const [quantityInput, setQuantityInput] = useState('')
  const [accessReason, setAccessReason] = useState('')
  const [openingDip, setOpeningDip] = useState('')
  const [closingDip, setClosingDip] = useState('')
  const [meteredSales, setMeteredSales] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const recordsQuery = useVerticalOps(
    activeCapabilities.length > 0 ? effectiveCapability : undefined,
    { enabled: settled && activeCapabilities.length > 0 },
  )
  const recordOp = useRecordVerticalOp()
  const updateStatus = useUpdateVerticalOpStatus()

  if ((industryOnly || declared) && activeCapabilities.length === 0) {
    return null
  }

  const spec = VERTICAL_CAPABILITY_SPECS[effectiveCapability]

  const handleSubmit = () => {
    setFormError(null)
    if (!referenceCode.trim() || !title.trim()) {
      setFormError(t('missingRequired'))
      return
    }

    let amountMinor: number | undefined
    if (spec.tracksAmount && amountInput.trim().length > 0) {
      const parsedAmount = Number(amountInput.trim())
      if (!Number.isInteger(parsedAmount) || parsedAmount < 0) {
        setFormError(t('invalidNumber'))
        return
      }
      amountMinor = parsedAmount
    }

    let quantityMilli: number | undefined
    if (spec.tracksQuantity && quantityInput.trim().length > 0) {
      const parsedQty = Number(quantityInput.trim())
      if (!Number.isInteger(parsedQty) || parsedQty < 0) {
        setFormError(t('invalidNumber'))
        return
      }
      quantityMilli = parsedQty
    }

    const metadata: Record<string, string | number | boolean | null> = {}
    if (spec.requiresAccessReason) {
      if (accessReason.trim().length < 2) {
        setFormError(t('accessReasonRequired'))
        return
      }
      metadata.accessReason = accessReason.trim()
    }

    if (
      effectiveCapability === 'fuel_tank_reconciliation' &&
      openingDip.trim() &&
      closingDip.trim() &&
      meteredSales.trim()
    ) {
      const o = Number(openingDip.trim())
      const c = Number(closingDip.trim())
      const m = Number(meteredSales.trim())
      if (Number.isInteger(o) && Number.isInteger(c) && Number.isInteger(m)) {
        metadata.varianceMilli = computeFuelVarianceMilli({
          openingDipMilli: o,
          closingDipMilli: c,
          meteredSalesMilli: m,
        })
      }
    }

    recordOp.mutate(
      {
        capabilityKey: effectiveCapability,
        referenceCode: referenceCode.trim(),
        title: title.trim(),
        ...(amountMinor !== undefined ? { amountMinor } : {}),
        ...(amountMinor !== undefined && bookCurrency ? { currency: bookCurrency } : {}),
        ...(quantityMilli !== undefined ? { quantityMilli } : {}),
        ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
      },
      {
        onSuccess: () => {
          setReferenceCode('')
          setTitle('')
          setAmountInput('')
          setQuantityInput('')
          setAccessReason('')
        },
        onError: (err: unknown) => {
          setFormError(apiErrorMessage(err, t('saveFailed')))
        },
      },
    )
  }

  if (compactTrigger) {
    return (
      <>
        <section
          data-extended-panel="vertical-ops"
          className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[hsl(var(--color-primary)/0.2)] bg-[hsl(var(--surface-elevated))] px-4 py-3 text-start"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[hsl(var(--color-primary))]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[hsl(var(--fg-primary))]">{t('title')}</p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setOpen(true)}
            className="min-h-[44px] sm:min-h-[36px] rounded-xl bg-[image:var(--gradient-brand)] px-4 text-white shadow-sm hover:brightness-110"
          >
            {tCommon('open')}
          </Button>
        </section>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent size="xl">
            <DialogHeader>
              <DialogTitle>{t('title')}</DialogTitle>
            </DialogHeader>
            <VerticalOpsPanel />
          </DialogContent>
        </Dialog>
      </>
    )
  }

  const capabilityOptions = activeCapabilities.map((capKey) => ({
    value: capKey,
    label: tCaps(`${capKey}.label`),
  }))

  return (
    <section
      data-extended-panel="vertical-ops"
      data-active-capabilities={activeCapabilities.join(',')}
      className="mt-4 space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-[hsl(var(--fg-primary))]">{t('title')}</h3>
          <p className="text-xs text-[hsl(var(--fg-secondary))]">{t('subtitle')}</p>
        </div>
        <div className="w-full sm:w-72">
          <SelectField
            value={effectiveCapability}
            onChange={(v: string) => {
              setSelectedCapability(v as SpecializedVerticalCapability)
              setFormError(null)
            }}
            options={capabilityOptions}
            placeholder={t('selectCapability')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ExpressCard title={t('createHeading')}>
          <Input
            value={referenceCode}
            onChange={(e) => setReferenceCode(e.target.value)}
            placeholder={t('referencePlaceholder')}
            className="min-h-[44px]"
          />
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('titlePlaceholder')}
            className="min-h-[44px]"
          />
          {spec.tracksAmount ? (
            <Input
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder={
                bookCurrency
                  ? t('amountPlaceholderCurrency', { currency: bookCurrency })
                  : t('amountPlaceholder')
              }
              inputMode="numeric"
              className="min-h-[44px]"
            />
          ) : null}
          {spec.tracksQuantity ? (
            <Input
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              placeholder={t('quantityPlaceholder')}
              inputMode="numeric"
              className="min-h-[44px]"
            />
          ) : null}
          {spec.requiresAccessReason ? (
            <Input
              value={accessReason}
              onChange={(e) => setAccessReason(e.target.value)}
              placeholder={t('accessReasonPlaceholder')}
              className="min-h-[44px]"
            />
          ) : null}
          {effectiveCapability === 'fuel_tank_reconciliation' ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Input
                value={openingDip}
                onChange={(e) => setOpeningDip(e.target.value)}
                placeholder={t('openingDipPlaceholder')}
                inputMode="numeric"
                className="min-h-[44px]"
              />
              <Input
                value={closingDip}
                onChange={(e) => setClosingDip(e.target.value)}
                placeholder={t('closingDipPlaceholder')}
                inputMode="numeric"
                className="min-h-[44px]"
              />
              <Input
                value={meteredSales}
                onChange={(e) => setMeteredSales(e.target.value)}
                placeholder={t('meteredSalesPlaceholder')}
                inputMode="numeric"
                className="min-h-[44px]"
              />
            </div>
          ) : null}

          {formError ? (
            <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
              {formError}
            </p>
          ) : null}

          <Button
            type="button"
            disabled={recordOp.isPending}
            onClick={handleSubmit}
            className="min-h-[44px] w-full rounded-xl bg-[image:var(--gradient-brand)] text-white"
          >
            {t('saveBtn')}
          </Button>
          {recordOp.data ? <ExpressResultBox label={t('saveBtn')} data={recordOp.data} /> : null}
        </ExpressCard>

        <ExpressCard title={t('recordsHeading')}>
          {recordsQuery.isLoading ? (
            <p className="text-xs text-[hsl(var(--fg-secondary))]">{t('loading')}</p>
          ) : recordsQuery.isError ? (
            <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
              {apiErrorMessage(recordsQuery.error, t('loadFailed'))}
            </p>
          ) : (recordsQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-[hsl(var(--fg-secondary))]">{t('empty')}</p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {(recordsQuery.data ?? []).map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col gap-2 rounded-xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-base))] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[hsl(var(--fg-primary))]">
                      {row.referenceCode} — {row.title}
                    </span>
                    <span className="tabular-nums text-[hsl(var(--fg-tertiary))]">
                      {date(row.eventDate)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[hsl(var(--fg-secondary))]">
                      {t(`statuses.${row.status}`)}
                    </span>
                    {spec.allowedStatuses.length > 1 ? (
                      <div className="w-40">
                        <SelectField
                          value={row.status}
                          onChange={(nextStatus: string) =>
                            updateStatus.mutate({
                              id: row.id,
                              status: nextStatus as VerticalOpStatus,
                            })
                          }
                          options={spec.allowedStatuses.map((s) => ({
                            value: s,
                            label: t(`statuses.${s}`),
                          }))}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ExpressCard>
      </div>
    </section>
  )
}
