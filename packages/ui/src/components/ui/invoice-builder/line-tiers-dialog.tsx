'use client'

// ============================================
// The quantity ladder negotiated on ONE invoice line: «10+ at 2300, 50+ at
// 2100». A wholesaler agrees a price for a volume, and the line must follow the
// quantity typed into it — not stay at the price picked for one unit.
//
// Three rules this dialog exists to keep:
//
//   1. The ladder is stored in the BOOKS currency, exactly like a product's own
//      price, and shown here in the invoice's currency at the invoice's rate.
//      A currency or rate change therefore converts it with the same rule every
//      other app-filled price uses — never a second conversion of its own.
//   2. A ladder that is invalid prices NOTHING. The same `quantityBreakIssues`
//      the quote route refuses with marks the offending row here, so the screen
//      and the server never disagree about what a valid tier is.
//   3. Only the BASE unit price is replaced. Floor, promotions and drift stay
//      with the one pricing engine, and a price a person typed is never touched.
// ============================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import {
  MAX_QUANTITY_BREAKS,
  parseCellNumber,
  quantityBreakIssues,
  tierUnitPrice,
  type QuantityBreak,
} from '@hisabche/validation'

import { cn } from '../../../lib/utils'
import {
  inBooksAtRate,
  needsExchangeRate,
  priceForInvoice,
} from '../../../lib/invoices/exchange-rate'
import { Button } from '../button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../dialog'
import { Input } from '../input'

type Translate = (key: string, fallback?: string) => string

/** One tier as typed: raw strings, so a half-typed «12.» is never a NaN. */
interface TierDraftRow {
  minQty: string
  unitPrice: string
}

export interface LineTiersDialogProps {
  t: Translate
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The ladder already on this line, in the BOOKS currency. Empty = none. */
  breaks: readonly QuantityBreak[]
  /** The quantity typed on the line, so the earned tier can be named. */
  quantity: number
  invoiceCurrency: string | undefined
  bookCurrency: string | undefined
  /** Units of the books currency per one unit of the invoice currency. */
  rate: number | null
  /** Called with the ladder in the BOOKS currency; an empty array clears it. */
  onSave: (breaks: QuantityBreak[]) => void
}

export function LineTiersDialog({
  t,
  open,
  onOpenChange,
  breaks,
  quantity,
  invoiceCurrency,
  bookCurrency,
  rate,
  onSave,
}: LineTiersDialogProps) {
  const foreign = needsExchangeRate(invoiceCurrency, bookCurrency)
  // Without a rate a foreign price cannot be written down at all — the builder
  // leaves such a line empty rather than guessing, and so does this editor.
  const blocked = foreign && !rate

  const toShown = useCallback(
    (books: number): string =>
      foreign ? priceForInvoice(String(books), invoiceCurrency, bookCurrency, rate) : String(books),
    [foreign, invoiceCurrency, bookCurrency, rate],
  )

  const toBooks = useCallback(
    (shown: string): number | null => {
      const value = parseCellNumber(shown)
      if (!(value > 0)) return null
      if (!foreign) return value
      return inBooksAtRate(value, rate, bookCurrency, invoiceCurrency)
    },
    [foreign, rate, bookCurrency, invoiceCurrency],
  )

  const [rows, setRows] = useState<TierDraftRow[]>([])

  // Re-read the line's ladder every time the dialog opens: it may have been
  // changed by a currency switch, or by another visit to this same dialog.
  useEffect(() => {
    if (!open) return
    setRows(breaks.map((b) => ({ minQty: String(b.minQty), unitPrice: toShown(b.unitPrice) })))
    // `breaks` is deliberately read at open time only — re-running on every
    // store write would throw away what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const ladder = useMemo<QuantityBreak[]>(
    () =>
      rows.map((row) => ({
        minQty: parseCellNumber(row.minQty),
        unitPrice: toBooks(row.unitPrice) ?? 0,
      })),
    [rows, toBooks],
  )

  const issue = rows.length > 0 ? quantityBreakIssues(ladder) : null
  const earned = !issue && rows.length > 0 ? tierUnitPrice(quantity, ladder) : null

  const setCell = useCallback((index: number, key: keyof TierDraftRow, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [key]: value } : row)))
  }, [])

  const addRow = useCallback(() => {
    setRows((prev) => {
      if (prev.length >= MAX_QUANTITY_BREAKS) return prev
      // The next tier starts above the last one, so the common case — adding a
      // bigger volume — needs no retyping of the boundary.
      const last = prev[prev.length - 1]
      const lastQty = last ? parseCellNumber(last.minQty) : 0
      const nextQty = lastQty > 0 ? lastQty * 2 : 10
      return [...prev, { minQty: String(nextQty), unitPrice: '' }]
    })
  }, [])

  const removeRow = useCallback((index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const handleSave = useCallback(() => {
    if (blocked || issue) return
    onSave(ladder)
    onOpenChange(false)
  }, [blocked, issue, ladder, onSave, onOpenChange])

  const handleClear = useCallback(() => {
    onSave([])
    onOpenChange(false)
  }, [onSave, onOpenChange])

  const issueText = issue ? t(`invoiceBuilder.tiers.errors.${issue}`, issue) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('invoiceBuilder.tiers.title', 'پلکان قیمت مقدار')}</DialogTitle>
          <DialogDescription>
            {t(
              'invoiceBuilder.tiers.description',
              'از این مقدار به بالا، قیمت واحد این ردیف عوض می‌شود.',
            )}
          </DialogDescription>
        </DialogHeader>

        {blocked ? (
          <p className="text-sm text-[hsl(var(--color-warning))]">
            {t('invoiceBuilder.tiers.noRate', 'اول نرخ تبدیل این فاکتور را وارد کنید.')}
          </p>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_2rem] gap-2 text-[11px] font-semibold text-[hsl(var(--fg-secondary))]">
              <span>{t('invoiceBuilder.tiers.minQty', 'از مقدار')}</span>
              <span>{t('invoiceBuilder.tiers.unitPrice', 'قیمت واحد')}</span>
              <span />
            </div>

            {rows.length === 0 ? (
              <p className="text-sm text-[hsl(var(--fg-tertiary))]">
                {t('invoiceBuilder.tiers.empty', 'هنوز پلکانی ثبت نشده است.')}
              </p>
            ) : null}

            {rows.map((row, index) => (
              <div
                key={index}
                className="grid grid-cols-[1fr_1fr_2rem] items-center gap-2"
                data-tier-row={index}
              >
                <Input
                  value={row.minQty}
                  onChange={(event) => setCell(index, 'minQty', event.target.value)}
                  inputMode="decimal"
                  dir="ltr"
                  aria-label={t('invoiceBuilder.tiers.minQty', 'از مقدار')}
                  className={cn(
                    issue === 'BREAK_NOT_ASCENDING' && 'border-[hsl(var(--color-destructive))]',
                  )}
                />
                <Input
                  value={row.unitPrice}
                  onChange={(event) => setCell(index, 'unitPrice', event.target.value)}
                  inputMode="decimal"
                  dir="ltr"
                  aria-label={t('invoiceBuilder.tiers.unitPrice', 'قیمت واحد')}
                  className={cn(
                    issue === 'BREAK_PRICE_INVALID' && 'border-[hsl(var(--color-destructive))]',
                  )}
                />
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  aria-label={t('invoiceBuilder.tiers.remove', 'حذف پله')}
                  className="rounded p-1 text-[hsl(var(--fg-tertiary))] hover:bg-[hsl(var(--color-destructive)/0.1)] hover:text-[hsl(var(--color-destructive))]"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addRow}
              disabled={rows.length >= MAX_QUANTITY_BREAKS}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {t('invoiceBuilder.tiers.add', 'افزودن پله')}
            </Button>

            {issueText ? (
              <p role="alert" className="text-sm text-[hsl(var(--color-destructive))]">
                {issueText}
              </p>
            ) : rows.length > 0 ? (
              <p className="text-sm text-[hsl(var(--fg-secondary))]" data-tier-earned>
                {earned
                  ? t('invoiceBuilder.tiers.earned', 'این ردیف پلهٔ {qty}+ را می‌گیرد.').replace(
                      '{qty}',
                      String(earned.minQty),
                    )
                  : t(
                      'invoiceBuilder.tiers.noneEarned',
                      'مقدار کمتر از اولین پله است — قیمت خود کالا اعمال می‌شود.',
                    )}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter>
          {breaks.length > 0 ? (
            <Button type="button" variant="outline" onClick={handleClear}>
              {t('invoiceBuilder.tiers.clear', 'حذف پلکان')}
            </Button>
          ) : null}
          <Button type="button" onClick={handleSave} disabled={blocked || issue !== null}>
            {t('invoiceBuilder.tiers.save', 'ثبت')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
