'use client'

// ============================================
// The trade's own home strip, on the dashboard (owner, 5 Dec 2026 — Part A
// phases 3–6, first layer). What it shows comes from industryHomeFor() in
// @hisabche/validation: the trade's main action and the few places its people
// open every day — tiles the trade cannot use are already gone there.
// Links go through localizePath so the language stays in the URL.
// ============================================

import { industryHomeFor, type IndustryKey } from '@hisabche/validation'

import { useLocalePush } from '../../../hooks/use-locale-push'

type Translate = (key: string, fallback?: string) => string

export interface IndustryHomeStripProps {
  t: Translate
  industry: IndustryKey
}

const TILE_FALLBACK: Record<string, string> = {
  newSale: 'فروش جدید',
  invoices: 'فاکتورها',
  customers: 'مشتریان',
  stock: 'کالاها و موجودی',
  reorder: 'سفارش دوباره',
  transfers: 'انتقال بین انبارها',
  calendar: 'تقویم و نوبت‌ها',
  sessions: 'جلسه‌ها و بسته‌ها',
  tables: 'میزها',
  till: 'صندوق',
  production: 'تولید',
  operations: 'کارهای جاری',
  bookingPage: 'صفحهٔ رزرو',
  reports: 'گزارش‌ها',
  team: 'کارکنان',
  jobs: 'کارها و تحویل',
}

export function IndustryHomeStrip({ t, industry }: IndustryHomeStripProps) {
  const push = useLocalePush()
  const home = industryHomeFor(industry)
  return (
    <nav
      data-guide="industry-home"
      aria-label={t('industryHome.title', 'کارهای روزانهٔ شما')}
      className="flex flex-col gap-2 rounded-xl border border-[hsl(var(--border-default))] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
          {t('industryHome.title', 'کارهای روزانهٔ شما')}
        </h2>
        <button
          type="button"
          onClick={() => push(home.primaryRoute)}
          className="min-h-[44px] rounded-md bg-[hsl(var(--color-primary))] px-4 text-sm font-medium text-[hsl(var(--color-primary-fg))]"
        >
          {t('industryHome.mainAction', 'کار اصلی')}
        </button>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {home.tiles.map((tile) => (
          <li key={tile.id}>
            <button
              type="button"
              data-tile={tile.id}
              onClick={() => push(tile.destination)}
              className="flex min-h-[44px] w-full items-center justify-center rounded-md border border-[hsl(var(--border-default))] px-2 text-center text-xs text-[hsl(var(--fg-primary))] hover:bg-[hsl(var(--surface-muted))]"
            >
              {t(tile.labelKey, TILE_FALLBACK[tile.id] ?? tile.id)}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
