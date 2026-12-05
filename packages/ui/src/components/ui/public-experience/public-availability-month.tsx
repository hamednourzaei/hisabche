'use client'

// ============================================
// The visitor's month (owner, 5 Dec 2026): open the link, see at a glance which
// days still have free time and which are full, in the visitor's own calendar.
//
// ⚠️ FREE TIME ONLY. The page shows how many slots are open on a day — never who
// else booked. A student must not learn another student's name from a link.
//
// ⚠️ NOTHING IS FETCHED HERE. The month's slots arrive from the one slots query
// the booking view already makes; this only arranges them.
// ============================================

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { addIsoDays, calendarForLanguage, monthGridDays } from '@hisabche/validation'
import { formatDate, formatNumber } from '@hisabche/formatting'

import { cn } from '../../../lib/utils'

export interface PublicAvailabilityMonthProps {
  lang: string
  /** Any ISO day inside the month on screen. */
  monthOf: string
  /** Today as an ISO day: earlier days cannot be chosen. */
  today: string
  /** ISO day → free slot count, for the month on screen. */
  freeByDay: ReadonlyMap<string, number>
  /** Free slots are being read; counts are not shown as zero meanwhile. */
  loading: boolean
  selected: string
  onSelect: (isoDay: string) => void
  onMonth: (isoDayInMonth: string) => void
  labels: {
    full: string
    free: (count: string) => string
    previous: string
    next: string
  }
}

export function PublicAvailabilityMonth({
  lang,
  monthOf,
  today,
  freeByDay,
  loading,
  selected,
  onSelect,
  onMonth,
  labels,
}: PublicAvailabilityMonthProps) {
  const calendar = calendarForLanguage(lang)
  const grid = useMemo(() => monthGridDays(monthOf, calendar), [monthOf, calendar])
  const canGoBack = grid.from > today

  // The neighbouring month of THIS calendar: one day past either edge.
  const step = (direction: -1 | 1) =>
    onMonth(addIsoDays(direction < 0 ? grid.from : grid.to, direction))

  return (
    <div className="space-y-2" data-guide="public-availability-month">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={!canGoBack}
          aria-label={labels.previous}
          className="inline-flex size-10 items-center justify-center rounded-lg border border-[hsl(var(--border-default))] disabled:opacity-40"
        >
          <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
        </button>
        <p className="text-sm font-semibold" aria-live="polite">
          {formatDate(`${grid.from}T12:00:00Z`, lang, { year: 'numeric', month: 'long' })}
        </p>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label={labels.next}
          className="inline-flex size-10 items-center justify-center rounded-lg border border-[hsl(var(--border-default))]"
        >
          <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1" role="grid">
        {grid.cells.slice(0, 7).map((cell) => (
          <p
            key={`head-${cell.iso}`}
            className="pb-1 text-center text-[11px] font-medium text-[hsl(var(--fg-tertiary))]"
          >
            {/* Named from the grid's own first row: the header cannot drift from the days. */}
            {formatDate(`${cell.iso}T12:00:00Z`, lang, { weekday: 'narrow' })}
          </p>
        ))}
        {grid.cells.map((cell) => {
          if (!cell.inMonth) return <span key={cell.iso} aria-hidden="true" />
          const past = cell.iso < today
          const free = freeByDay.get(cell.iso) ?? 0
          const open = !past && free > 0
          const isSelected = cell.iso === selected
          const state = past
            ? ''
            : loading
              ? '…'
              : open
                ? labels.free(formatNumber(free, lang))
                : labels.full
          return (
            <button
              key={cell.iso}
              type="button"
              data-day={cell.iso}
              disabled={!open}
              aria-pressed={isSelected}
              aria-label={`${formatDate(`${cell.iso}T12:00:00Z`, lang, { day: 'numeric', month: 'long' })} — ${state}`}
              title={state}
              onClick={() => onSelect(cell.iso)}
              className={cn(
                'flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg border text-sm tabular-nums',
                'border-[hsl(var(--border-default))]',
                open && 'hover:border-[hsl(var(--color-primary))]',
                !open && 'bg-[hsl(var(--surface-muted))] text-[hsl(var(--fg-tertiary))]',
                isSelected &&
                  'border-[hsl(var(--color-primary))] bg-[hsl(var(--color-primary)/0.1)] font-semibold',
              )}
            >
              <span>{formatNumber(cell.day, lang)}</span>
              {past ? null : (
                <span
                  className={cn(
                    'text-[10px] leading-none',
                    open ? 'text-[hsl(var(--color-primary))]' : 'text-[hsl(var(--fg-tertiary))]',
                  )}
                >
                  {loading ? '…' : open ? formatNumber(free, lang) : labels.full}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
