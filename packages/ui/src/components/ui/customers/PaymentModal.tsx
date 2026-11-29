'use client'

import { useNumberFormat } from '../../../hooks/use-number-format'
import { SelectField } from '../select-field'
import { TillSelectField } from '../till/till-select-field'
import { useTillChoice } from '../../../hooks/use-till-choice'
import { useCallback, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { z } from 'zod'
// PHASE B — this modal used `useCreateTransaction`, which POSTed a single-sided
// row to `transactions` with `type: "payment"`. Three things were wrong with
// that, and none of them raised an error:
//
//   1. no allocation — the invoice the money was for kept its full outstanding
//      amount, so the customer stayed a debtor for something they had paid;
//   2. no journal entry — the cash never reached the ledger, so the trial
//      balance and the income statement did not know it arrived;
//   3. "payment" means money paid OUT in the party-ledger vocabulary, so taking
//      500 from a debtor increased their recorded debt by 500.
//
// `useRecordPayment` goes through the payments core, which allocates against
// the party's open invoices and books the entry.
import { useRecordPayment } from '@hisabche/api'
import { Button } from '../button'
import { MoneyInput } from '../money-input'
import { SaveIndicator } from '../save-indicator'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../dialog'
import { useSyncStore, useBackupStore } from '@hisabche/store'
import { DollarSign, AlertTriangle, RefreshCw } from 'lucide-react'
import { toIsoDay } from '@hisabche/formatting'
import { useAdjustOnChange } from '../../../hooks/use-adjust-on-change'

export interface InvoiceRecord {
  id: string
  invoiceNumber?: string
  total: number
  paidAmount: number
  date: string
  status: string
  customerId: string
}

interface CustomerWithDebt {
  id: string
  fullName?: string
  name?: string
  phone?: string
}

const toNum = (v: string): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const remaining = (inv: InvoiceRecord): number => Math.max(0, inv.total - inv.paidAmount)

const paymentSchema = z.object({
  amount: z.number().positive(),
  invoiceId: z.string().min(1),
  customerId: z.string().min(1),
})

interface PaymentModalProps {
  open: boolean
  onClose: () => void
  onPaid?: () => void
  customer: CustomerWithDebt | null
  openInvoices: InvoiceRecord[]
}

export function PaymentModal({ open, onClose, onPaid, customer, openInvoices }: PaymentModalProps) {
  const t = useTranslations()
  const fmt = useNumberFormat()
  const recordPayment = useRecordPayment()
  // This form records cash in the books currency: the till it goes into.
  const till = useTillChoice(undefined)
  const { setSaveStatus } = useSyncStore()
  const { addAuditEntry } = useBackupStore()
  const [amount, setAmount] = useState('')
  const [invoiceId, setInvoiceId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showSaved, setShowSaved] = useState(false)

  useAdjustOnChange([open, customer?.id, openInvoices], () => {
    if (!open) return
    setInvoiceId(openInvoices.length === 1 ? (openInvoices[0]?.id ?? '') : '')
    setAmount('')
    setError(null)
    setShowSaved(false)
  })

  const suggested = useMemo(() => {
    const inv = openInvoices.find((i) => i.id === invoiceId)
    if (inv) return remaining(inv)
    // ✅ FIX: spread با Math.min برای لیست‌های بزرگ می‌تواند Call Stack را پر
    // کند و تب مرورگر را کرش کند؛ reduce امن است صرف‌نظر از طول آرایه.
    return openInvoices.length
      ? openInvoices.reduce((min, i) => Math.min(min, remaining(i)), Infinity)
      : 0
  }, [openInvoices, invoiceId])

  const handleClose = useCallback(() => {
    setError(null)
    onClose()
  }, [onClose])

  const submit = useCallback(async () => {
    if (!customer?.id) return

    const payAmount = toNum(amount) || suggested
    const targetInvoice = invoiceId || openInvoices[0]?.id || ''

    const parsed = paymentSchema.safeParse({
      amount: payAmount,
      invoiceId: targetInvoice,
      customerId: customer.id,
    })

    if (!parsed.success) {
      setError(t('customers.form.invalidPayment'))
      return
    }

    setError(null)
    setSaveStatus('saving')

    try {
      await recordPayment.mutateAsync({
        // Money arriving from a customer.
        direction: 'in',
        partyType: 'customer',
        partyId: parsed.data.customerId,
        amount: parsed.data.amount,
        entryDate: toIsoDay(new Date()),
        // The invoice the shopkeeper picked, settled explicitly. Without this
        // the server settles the oldest open invoices first, which is the right
        // default but not what was chosen on screen.
        allocations: [{ invoiceId: parsed.data.invoiceId, amount: parsed.data.amount }],
        ...(till.tillSessionId ? { tillSessionId: till.tillSessionId } : {}),
        reference: parsed.data.invoiceId,
        notes: t('customers.paymentFrom', {
          name: customer.fullName || customer.name || '',
        }),
      })

      addAuditEntry({
        action: 'payment',
        entity: 'transaction',
        entityId: customer.id,
        details: t('customers.paymentDetails'),
      })

      setSaveStatus('saved')
      setShowSaved(true)
      setTimeout(() => {
        setSaveStatus('idle')
        setShowSaved(false)
      }, 2000)

      onPaid?.()
      onClose()
    } catch {
      setSaveStatus('error')
      setError(t('common.saveError'))
      setTimeout(() => setSaveStatus('idle'), 2000)
    }
  }, [
    customer,
    amount,
    suggested,
    invoiceId,
    openInvoices,
    recordPayment,
    till.tillSessionId,
    onPaid,
    onClose,
    t,
    setSaveStatus,
    addAuditEntry,
  ])

  if (!customer) return null

  const name = customer.fullName || customer.name || t('common.noName')
  const canSubmit = (toNum(amount) > 0 || suggested > 0) && (invoiceId || openInvoices.length === 1)

  return (
    <Dialog open={open} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent size="md">
        <SaveIndicator show={showSaved} message={t('common.saved')} />

        <DialogHeader className="relative z-10 border-b border-[hsl(var(--border-default)/0.6)] pb-3 pe-10">
          <DialogTitle>
            {t('customers.recordPayment')} — {name}
          </DialogTitle>
        </DialogHeader>

        <div className="relative z-10 space-y-3 pt-1">
          {openInvoices.length > 1 && (
            <SelectField
              value={invoiceId}
              onChange={(value) => setInvoiceId(value)}
              options={[
                { value: '', label: t('customers.selectInvoice') },
                ...openInvoices.map((inv) => ({
                  value: inv.id,
                  label: `#${inv.invoiceNumber ?? ''} — ${fmt(remaining(inv))} AFN`,
                })),
              ]}
              className={'w-full rounded-xl border border-border bg-background px-4 py-3 text-sm'}
              aria-label={t('customers.selectInvoice')}
            />
          )}

          {openInvoices.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/10">
                <AlertTriangle className="size-7 text-warning" aria-hidden />
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-foreground">{t('customers.noOpenDeals')}</p>
                <p className="text-sm text-muted-fg">{t('customers.noOpenDealsDesc')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={handleClose}>
                {t('common.back')}
              </Button>
            </div>
          )}

          {openInvoices.length > 0 && (
            <>
              <MoneyInput
                value={amount}
                onChange={(raw) => setAmount(raw)}
                placeholder={`${t('customers.form.default')}: ${fmt(suggested)} AFN`}
                label={t('customers.form.paymentAmount')}
                startIcon={<DollarSign className="size-4" aria-hidden />}
                autoFocus
              />

              <TillSelectField
                t={(key) => t(key)}
                choice={till}
                direction="in"
                disabled={recordPayment.isPending}
              />

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden />
                  <p>{error}</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={submit}
                    className="ms-auto shrink-0"
                  >
                    <RefreshCw className="size-3" aria-hidden />
                  </Button>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <Button
                  variant="outline"
                  className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl"
                  onClick={handleClose}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-[image:var(--gradient-brand)] text-white shadow-sm hover:opacity-95"
                  onClick={submit}
                  disabled={!canSubmit || recordPayment.isPending}
                >
                  {t('customers.recordPayment')}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
