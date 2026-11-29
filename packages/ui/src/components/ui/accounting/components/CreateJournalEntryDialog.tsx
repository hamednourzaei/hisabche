// packages/ui/src/components/ui/accounting/components/CreateJournalEntryDialog.tsx
'use client'

import { JalaliDatePicker } from '../../jalali-datepicker'
import { useNumberFormat } from '../../../../hooks/use-number-format'
import { SelectField } from '../../select-field'
import { memo, useState, useCallback, useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../dialog'
import { cn } from '../../../../lib/utils'
import { MoneyInput } from '../../money-input'
import type { Account } from '@hisabche/api'
import { toIsoDay } from '@hisabche/formatting'

interface JournalLineInput {
  accountId: string
  debit: string
  credit: string
}

export interface CreateJournalEntryInput {
  date: string
  description: string
  reference?: string
  lines: { accountId: string; debit: number; credit: number }[]
}

interface CreateJournalEntryDialogProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (input: CreateJournalEntryInput) => void
  isSubmitting: boolean
  accounts: Account[]
}

const emptyLine = (): JournalLineInput => ({ accountId: '', debit: '', credit: '' })

export const CreateJournalEntryDialog = memo(function CreateJournalEntryDialog({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  accounts,
}: CreateJournalEntryDialogProps) {
  const t = useTranslations()
  const fmtNum = useNumberFormat()
  const [date, setDate] = useState(() => toIsoDay(new Date()))
  const [description, setDescription] = useState('')
  const [reference, setReference] = useState('')
  const [lines, setLines] = useState<JournalLineInput[]>([emptyLine(), emptyLine()])

  useEffect(() => {
    if (isOpen) {
      setDate(toIsoDay(new Date()))
      setDescription('')
      setReference('')
      setLines([emptyLine(), emptyLine()])
    }
  }, [isOpen])

  const totals = useMemo(() => {
    const debit = lines.reduce((sum, l) => sum + (parseFloat(l.debit) || 0), 0)
    const credit = lines.reduce((sum, l) => sum + (parseFloat(l.credit) || 0), 0)
    return { debit, credit, isBalanced: debit > 0 && debit === credit }
  }, [lines])

  const handleLineChange = useCallback(
    (index: number, field: keyof JournalLineInput, value: string) => {
      setLines((prev) => {
        const next = [...prev]
        next[index] = { ...next[index], [field]: value } as JournalLineInput
        return next
      })
    },
    [],
  )

  const handleAddLine = useCallback(() => {
    setLines((prev) => [...prev, emptyLine()])
  }, [])

  const handleRemoveLine = useCallback((index: number) => {
    setLines((prev) => (prev.length > 2 ? prev.filter((_, i) => i !== index) : prev))
  }, [])

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (!description.trim() || !totals.isBalanced) return

      const validLines = lines
        .filter((l) => l.accountId && (parseFloat(l.debit) > 0 || parseFloat(l.credit) > 0))
        .map((l) => ({
          accountId: l.accountId,
          debit: parseFloat(l.debit) || 0,
          credit: parseFloat(l.credit) || 0,
        }))

      if (validLines.length < 2) return

      onSubmit({
        date,
        description: description.trim(),
        ...(reference.trim() && { reference: reference.trim() }),
        lines: validLines,
      })
    },
    [date, description, reference, lines, totals.isBalanced, onSubmit],
  )

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent size="lg" aria-labelledby="create-journal-title">
        <DialogHeader className="relative z-10 border-b border-[hsl(var(--border-default)/0.6)] pb-3 pe-10">
          <DialogTitle id="create-journal-title">{t('accounting.journal.createTitle')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="relative z-10 space-y-3 pt-1 md:space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1 md:space-y-1.5">
              <label
                htmlFor="journal-date"
                className="text-xs md:text-sm font-medium text-[hsl(var(--fg-secondary))]"
              >
                {t('accounting.journal.date')}
              </label>
              <JalaliDatePicker value={date} onChange={setDate} />
            </div>
            <div className="space-y-1 md:space-y-1.5">
              <label
                htmlFor="journal-reference"
                className="text-xs md:text-sm font-medium text-[hsl(var(--fg-secondary))]"
              >
                {t('accounting.journal.reference')}
              </label>
              <input
                id="journal-reference"
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full h-10 rounded-lg border border-[hsl(var(--border-default))] bg-transparent px-3 text-xs md:text-sm text-[hsl(var(--fg-primary))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--color-primary))]"
              />
            </div>
          </div>

          <div className="space-y-1 md:space-y-1.5">
            <label
              htmlFor="journal-description"
              className="text-xs md:text-sm font-medium text-[hsl(var(--fg-secondary))]"
            >
              {t('accounting.journal.description')}
            </label>
            <input
              id="journal-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full h-10 rounded-lg border border-[hsl(var(--border-default))] bg-transparent px-3 text-xs md:text-sm text-[hsl(var(--fg-primary))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--color-primary))]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs md:text-sm font-medium text-[hsl(var(--fg-secondary))]">
                {t('accounting.journal.lines')}
              </span>
              <button
                type="button"
                onClick={handleAddLine}
                className="flex items-center gap-1 text-xs font-medium text-[hsl(var(--color-primary))] hover:underline"
              >
                <Plus className="size-3 md:size-3.5" aria-hidden="true" />
                {t('accounting.journal.addLine')}
              </button>
            </div>

            <div className="space-y-2">
              {lines.map((line, index) => (
                <div key={index} className="grid grid-cols-12 items-center gap-1.5 md:gap-2">
                  <div className="col-span-12 min-w-0 sm:col-span-5">
                    <SelectField
                      value={line.accountId}
                      onChange={(value) => handleLineChange(index, 'accountId', value)}
                      options={[
                        { value: '', label: t('accounting.journal.selectAccount') },
                        ...accounts.map((acc) => ({
                          value: acc.id,
                          label: `${acc.code} - ${acc.name}`,
                        })),
                      ]}
                      className={
                        'w-full min-w-0 h-10 rounded-lg border border-[hsl(var(--border-default))] bg-transparent px-2 text-sm text-[hsl(var(--fg-primary))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--color-primary))]'
                      }
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <MoneyInput
                      placeholder={t('accounting.journal.debit')}
                      value={line.debit}
                      onChange={(raw) => handleLineChange(index, 'debit', raw)}
                      className="w-full h-10 rounded-lg border border-[hsl(var(--border-default))] bg-transparent px-2 text-sm text-[hsl(var(--fg-primary))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--color-primary))]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <MoneyInput
                      placeholder={t('accounting.journal.credit')}
                      value={line.credit}
                      onChange={(raw) => handleLineChange(index, 'credit', raw)}
                      className="w-full h-10 rounded-lg border border-[hsl(var(--border-default))] bg-transparent px-2 text-sm text-[hsl(var(--fg-primary))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--color-primary))]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveLine(index)}
                    disabled={lines.length <= 2}
                    className="col-span-2 sm:col-span-1 justify-self-end shrink-0 p-1.5 md:p-2 rounded-lg text-[hsl(var(--fg-tertiary))] hover:bg-[hsl(var(--color-destructive)/0.1)] hover:text-[hsl(var(--color-destructive))] disabled:opacity-30 transition-colors"
                    aria-label={t('action.remove')}
                  >
                    <Trash2 className="size-3.5 md:size-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div
              className={cn(
                'flex items-center justify-between text-xs font-medium px-2 md:px-3 py-1.5 md:py-2 rounded-lg',
                totals.isBalanced
                  ? 'bg-[hsl(var(--color-success)/0.1)] text-[hsl(var(--color-success))]'
                  : 'bg-[hsl(var(--color-warning)/0.1)] text-[hsl(var(--color-warning))]',
              )}
            >
              <span>
                {t('accounting.journal.totalDebit')}: {fmtNum(totals.debit)}
              </span>
              <span>
                {t('accounting.journal.totalCredit')}: {fmtNum(totals.credit)}
              </span>
              <span>
                {totals.isBalanced
                  ? t('accounting.journal.balanced')
                  : t('accounting.journal.unbalanced')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] sm:min-h-[38px] rounded-xl text-xs md:text-sm font-medium border border-[hsl(var(--border-default))] text-[hsl(var(--fg-secondary))] hover:bg-[hsl(var(--surface-muted))] transition-colors"
            >
              {t('action.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !description.trim() || !totals.isBalanced}
              className="flex-1 min-h-[44px] sm:min-h-[38px] rounded-xl text-xs md:text-sm font-medium bg-[image:var(--gradient-brand)] text-white shadow-sm hover:opacity-95 disabled:opacity-40 transition-all flex items-center justify-center gap-2"
            >
              {isSubmitting && (
                <Loader2 className="size-3.5 md:size-4 animate-spin" aria-hidden="true" />
              )}
              {t('action.create')}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
})
