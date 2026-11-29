'use client'

// ============================================
// packages/ui/src/components/ui/cycle-count/cycle-count-view.tsx
//
// T11 / L2 — counting the shelves.
//
// ---------------------------------------------------------------------------
// WHY THIS SCREEN EXISTS AT ALL
//
// Stock on hand is a projection of what actually moved, and it cannot be typed
// over. So when the shelf disagrees with the system, the ONLY correct fix is a
// count: it records the difference as an adjustment, with a value, and leaves
// the evidence of what happened.
//
// The service and five routes shipped in phase L2 and had no caller. Without
// this screen there was no way to correct stock at all.
//
// ---------------------------------------------------------------------------
// ⚠️ COMPLETING A COUNT MOVES MONEY, AND THE SCREEN SAYS SO BEFORE IT HAPPENS
//
// A shortage is stock that left the business without being sold — it is
// written off at what it cost. That is a financial event, not a data tidy-up.
// The confirm step shows the variance and its value first, because someone
// clicking «complete» on a mistyped count is writing off real money.
//
// ---------------------------------------------------------------------------
// ⚠️ AN UNCOUNTED LINE IS NOT A ZERO
//
// `counted_qty` is null until somebody has actually looked at that shelf.
// Rendering null as 0 would show a full shortage for every line nobody has
// reached yet, and completing on that reading would write off the whole
// warehouse. Null is shown as «—» and is excluded from the totals.
// ============================================

import * as React from 'react'
import { SearchableTable } from '../data-table'

import { AlertTriangle, ClipboardList } from 'lucide-react'

import type { CycleCount, CycleCountLine } from '@hisabche/api'

import { Badge } from '../badge'
import { Button } from '../button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../dialog'
import { EmptyState } from '../empty-state'
import { Input } from '../input'
import { cn } from '../../../lib/utils'

export interface CycleCountViewProps {
  t: (key: string, fallback?: string) => string
  fmtMoney: (value: number) => string
  fmtDate: (value: string) => string
  /** Resolves a product id to a name — the count endpoint returns ids only. */
  productName: (productId: string) => string
  counts: CycleCount[]
  activeCount: CycleCount | null
  isLoading?: boolean | undefined
  isBusy?: boolean | undefined
  error?: string | null | undefined
  onOpenCount: (countId: string) => void
  onRecord: (productId: string, countedQty: number) => void
  onComplete: () => void
  /** Finish a count that is waiting for its accounts, creating the standard ones (needs account management). */
  onCompleteWithAccounts?: (() => void) | undefined
  onCancel: (reason: string) => void
  /** «شروع شمارش» — the way to open a count (live audit #35). */
  startSlot?: React.ReactNode
}

/** Uses the Badge component's own variants — no parallel tone vocabulary. */
const STATUS_VARIANT: Record<string, 'secondary' | 'warning' | 'success' | 'outline'> = {
  draft: 'secondary',
  counting: 'warning',
  pending_accounts: 'warning',
  completed: 'success',
  cancelled: 'outline',
}

/**
 * Counted minus expected. The server stores `variance_qty` only when the count
 * is completed, so before that it is null — which read as «0 difference» next
 * to a line counted 3 against 0 expected. Derived from the two numbers the line
 * really has; null while the line is not counted.
 */
function varianceOf(line: CycleCountLine): number | null {
  if (line.counted_qty === null) return null
  return line.variance_qty ?? line.counted_qty - line.expected_qty
}

/** Lines somebody has actually counted. Null is «not yet», not zero. */
function countedLines(lines: CycleCountLine[]): CycleCountLine[] {
  return lines.filter((line) => line.counted_qty !== null)
}

export function CycleCountView({
  t,
  fmtMoney,
  fmtDate,
  productName,
  counts,
  activeCount,
  isLoading,
  isBusy,
  error,
  onOpenCount,
  onRecord,
  onComplete,
  onCompleteWithAccounts,
  onCancel,
  startSlot,
}: CycleCountViewProps) {
  const [confirming, setConfirming] = React.useState(false)
  const [cancelOpen, setCancelOpen] = React.useState(false)
  const [cancelReason, setCancelReason] = React.useState('')

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-[hsl(var(--surface-muted))]" />
  }

  const lines = activeCount?.lines ?? []
  const done = countedLines(lines)
  const remaining = lines.length - done.length

  return (
    <div className="space-y-4 pb-20 lg:pb-0">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-[hsl(var(--color-destructive)/0.4)] bg-[hsl(var(--color-destructive)/0.08)] p-3 text-sm text-[hsl(var(--color-destructive))]"
        >
          {error}
        </p>
      ) : null}

      {/* ── The counts ─────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[hsl(var(--fg-primary))]">
          <ClipboardList className="size-4 text-[hsl(var(--color-primary))]" aria-hidden="true" />
          {t('cycleCount.title', 'شمارش انبار')}
        </h2>
        {startSlot ? <div className="mb-3">{startSlot}</div> : null}

        {/* The shared table; a row opens that count below. */}
        <SearchableTable<CycleCount>
          tableId="cycle-counts"
          rows={counts}
          rowKey={(count) => count.id}
          onRowClick={(count) => onOpenCount(count.id)}
          words={(count) => [
            count.count_number ?? '',
            t(`cycleCount.status_${count.status}`, count.status),
          ]}
          empty={
            <EmptyState
              title={t('cycleCount.empty', 'هنوز شمارشی باز نشده')}
              description={t(
                'cycleCount.emptyHint',
                'وقتی موجودی با قفسه نمی‌خواند، شمارش راه درست اصلاح است.',
              )}
            />
          }
          columns={[
            {
              id: 'number',
              labelKey: 'cycleCount.number',
              labelFallback: 'شماره',
              locked: true,
              sortValue: (count) => count.count_number ?? '',
              render: (count) => count.count_number ?? '—',
            },
            {
              id: 'status',
              labelKey: 'cycleCount.status',
              labelFallback: 'وضعیت',
              sortValue: (count) => count.status,
              render: (count) => (
                <Badge variant={STATUS_VARIANT[count.status] ?? 'secondary'}>
                  {t(`cycleCount.status_${count.status}`, count.status)}
                </Badge>
              ),
            },
            {
              id: 'started',
              labelKey: 'cycleCount.started',
              labelFallback: 'شروع',
              sortValue: (count) => count.started_at ?? null,
              render: (count) => (count.started_at ? fmtDate(count.started_at) : '—'),
            },
            {
              id: 'netLoss',
              labelKey: 'cycleCount.netLoss',
              labelFallback: 'خالص زیان',
              align: 'end',
              sortValue: (count) => count.net_loss,
              // Null means «not priced yet» — the count is still open. Showing 0
              // would read as «no loss found».
              render: (count) => (
                <span className="tabular-nums">
                  {count.net_loss === null ? '—' : fmtMoney(count.net_loss)}
                </span>
              ),
            },
          ]}
        />
      </section>

      {/* ── The open count ─────────────────────────────────────────── */}
      {activeCount ? (
        <section className="rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
              {activeCount.count_number ?? t('cycleCount.title', 'شمارش انبار')}
            </h2>
            <span className="text-xs text-[hsl(var(--fg-tertiary))]">
              {t('cycleCount.progress', 'شمرده‌شده')}: {done.length} / {lines.length}
            </span>
          </div>

          <SearchableTable<CycleCountLine>
            tableId="cycle-count-lines"
            rows={lines}
            rowKey={(line) => line.id}
            words={(line) => [productName(line.product_id)]}
            empty={t('cycleCount.noLines', 'کالایی با این جست‌وجو نیست')}
            columns={[
              {
                id: 'product',
                labelKey: 'cycleCount.product',
                labelFallback: 'کالا',
                locked: true,
                sortValue: (line) => productName(line.product_id),
                render: (line) => (
                  <span className="font-medium">{productName(line.product_id)}</span>
                ),
              },
              {
                id: 'expected',
                labelKey: 'cycleCount.expected',
                labelFallback: 'انتظار',
                align: 'end',
                sortValue: (line) => line.expected_qty,
                render: (line) => <span className="tabular-nums">{line.expected_qty}</span>,
              },
              {
                id: 'counted',
                labelKey: 'cycleCount.counted',
                labelFallback: 'شمرده‌شده',
                locked: true,
                sortValue: (line) => line.counted_qty,
                render: (line) => (
                  <CountedInput
                    // A line recorded elsewhere shows its new figure.
                    key={`${line.id}-${line.counted_qty ?? 'none'}`}
                    t={t}
                    line={line}
                    disabled={Boolean(isBusy) || activeCount.status === 'completed'}
                    onRecord={onRecord}
                  />
                ),
              },
              {
                id: 'variance',
                labelKey: 'cycleCount.variance',
                labelFallback: 'اختلاف',
                align: 'end',
                sortValue: (line) => varianceOf(line),
                render: (line) => (
                  <span
                    className={cn(
                      'tabular-nums',
                      varianceOf(line)
                        ? 'font-semibold text-[hsl(var(--color-destructive))]'
                        : 'text-[hsl(var(--fg-tertiary))]',
                    )}
                  >
                    {varianceOf(line) ?? '—'}
                  </span>
                ),
              },
            ]}
          />

          {activeCount.status !== 'completed' && activeCount.status !== 'cancelled' ? (
            <div className="mt-4 space-y-3">
              {activeCount.status === 'pending_accounts' ? (
                // The count is kept, but NOTHING was adjusted or posted: the two accounts it needs do not
                // exist, and the system never invents one on its own.
                <div className="rounded-xl border border-[hsl(var(--color-warning)/0.4)] bg-[hsl(var(--color-warning)/0.08)] p-3">
                  <p className="flex items-start gap-1.5 text-xs text-[hsl(var(--fg-primary))]">
                    <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                    {t(
                      'cycleCount.pendingAccountsHint',
                      'شمارش ثبت شده، اما حساب‌های «کسری موجودی» و «اضافه موجودی» هنوز تعریف نشده‌اند. تا آن موقع موجودی تعدیل نمی‌شود و سندی ثبت نمی‌شود.',
                    )}
                  </p>
                  {onCompleteWithAccounts ? (
                    <Button
                      size="sm"
                      className="mt-3"
                      variant="outline"
                      onClick={onCompleteWithAccounts}
                      disabled={Boolean(isBusy)}
                    >
                      {t('cycleCount.completeWithAccounts', 'ساخت حساب‌های استاندارد و بستن شمارش')}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {remaining > 0 ? (
                // ⚠️ Not a blocker — a partial count is legitimate. But the
                // person must know that uncounted lines are excluded, not
                // treated as zero.
                <p className="flex items-start gap-1.5 text-xs text-[hsl(var(--color-warning))]">
                  <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  {t(
                    'cycleCount.remainingHint',
                    'ردیف‌های شمرده‌نشده در اصلاح حساب نمی‌شوند — صفر در نظر گرفته نمی‌شوند.',
                  )}
                </p>
              ) : null}

              {confirming ? (
                <div className="rounded-xl border border-[hsl(var(--color-warning)/0.4)] bg-[hsl(var(--color-warning)/0.08)] p-3">
                  {/* ⚠️ The whole reason for a confirm step: completing writes
                      ADJUSTMENT movements and values a shortage as a
                      write-off. That is money leaving the books. */}
                  <p className="text-xs text-[hsl(var(--fg-primary))]">
                    {t(
                      'cycleCount.completeWarning',
                      'با تکمیل، اختلاف‌ها به‌عنوان اصلاح انبار ثبت می‌شوند و کسری به قیمت تمام‌شده از دفاتر خارج می‌شود. این کار برگشت‌پذیر نیست.',
                    )}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      onClick={onComplete}
                      disabled={Boolean(isBusy)}
                      className="min-h-[44px] sm:min-h-[36px] rounded-xl"
                    >
                      {t('cycleCount.confirmComplete', 'بله، تکمیل کن')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirming(false)}
                      className="min-h-[44px] sm:min-h-[36px] rounded-xl"
                    >
                      {t('common.cancel', 'انصراف')}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => setConfirming(true)}
                    disabled={Boolean(isBusy) || done.length === 0}
                    className="min-h-[44px] sm:min-h-[36px] rounded-xl"
                  >
                    {t('cycleCount.complete', 'تکمیل شمارش')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={Boolean(isBusy)}
                    className="min-h-[44px] sm:min-h-[36px] rounded-xl"
                    onClick={() => {
                      // The server requires a reason and refuses without one.
                      setCancelReason('')
                      setCancelOpen(true)
                    }}
                  >
                    {t('cycleCount.cancel', 'لغو شمارش')}
                  </Button>
                </div>
              )}
            </div>
          ) : null}

          {activeCount.status === 'completed' ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Figure
                t={t}
                labelKey="cycleCount.shortage"
                fallback="کسری"
                value={activeCount.shortage_value}
                fmtMoney={fmtMoney}
                tone="bad"
              />
              <Figure
                t={t}
                labelKey="cycleCount.surplus"
                fallback="اضافی"
                value={activeCount.surplus_value}
                fmtMoney={fmtMoney}
                tone="good"
              />
              <Figure
                t={t}
                labelKey="cycleCount.netLoss"
                fallback="خالص زیان"
                value={activeCount.net_loss}
                fmtMoney={fmtMoney}
                tone="bad"
              />
            </div>
          ) : null}
        </section>
      ) : null}

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('cycleCount.cancel', 'لغو شمارش')}</DialogTitle>
            <DialogDescription>
              {t('cycleCount.cancelReason', 'دلیل لغو این شمارش؟')}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              const trimmed = cancelReason.trim()
              if (!trimmed) return
              onCancel(trimmed)
              setCancelOpen(false)
              setCancelReason('')
            }}
          >
            <Input
              autoFocus
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder={t('cycleCount.cancelReason', 'دلیل لغو این شمارش؟')}
              aria-label={t('cycleCount.cancelReason', 'دلیل لغو این شمارش؟')}
            />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setCancelOpen(false)}>
                {t('common.cancel', 'انصراف')}
              </Button>
              <Button type="submit" disabled={!cancelReason.trim() || Boolean(isBusy)}>
                {t('cycleCount.cancel', 'لغو شمارش')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Figure({
  t,
  labelKey,
  fallback,
  value,
  fmtMoney,
  tone,
}: {
  t: CycleCountViewProps['t']
  labelKey: string
  fallback: string
  value: number | null
  fmtMoney: (value: number) => string
  tone: 'good' | 'bad'
}) {
  return (
    <div className="rounded-xl border border-[hsl(var(--border-default))] p-3">
      <span className="text-xs text-[hsl(var(--fg-secondary))]">{t(labelKey, fallback)}</span>
      <p
        className={cn(
          'mt-1 text-lg font-bold tabular-nums',
          value && tone === 'bad'
            ? 'text-[hsl(var(--color-destructive))]'
            : 'text-[hsl(var(--fg-primary))]',
        )}
      >
        {value === null ? '—' : fmtMoney(value)}
      </p>
    </div>
  )
}

/** The «شمرده‌شده» cell: typed here, committed when the field is left. */
function CountedInput({
  t,
  line,
  disabled,
  onRecord,
}: {
  t: CycleCountViewProps['t']
  line: CycleCountLine
  disabled: boolean
  onRecord: (productId: string, countedQty: number) => void
}) {
  // Local so typing does not fire a request per keystroke; committed on blur.
  const [draft, setDraft] = React.useState(
    line.counted_qty === null ? '' : String(line.counted_qty),
  )

  const commit = () => {
    const trimmed = draft.trim()
    // ⚠️ Blank is «not counted», NOT zero. Sending 0 here would record a full
    // shortage for a shelf nobody has looked at.
    if (trimmed === '') return
    const value = Number(trimmed)
    if (!Number.isFinite(value) || value < 0) return
    if (value === line.counted_qty) return
    onRecord(line.product_id, value)
  }

  return (
    <Input
      type="number"
      inputMode="decimal"
      min={0}
      step="any"
      value={draft}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      placeholder={t('cycleCount.notCounted', 'شمرده نشده')}
      className="h-9 w-28"
    />
  )
}

export default CycleCountView
