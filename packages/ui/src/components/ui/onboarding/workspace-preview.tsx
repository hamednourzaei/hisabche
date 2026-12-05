'use client'

// ============================================
// «Your workspace will look like this» — in onboarding, before the person
// finishes (owner, 5 Dec 2026 — Part B: industry-aware preview).
//
// The SAME data the dashboard's home strip uses (industryHomeFor): the trade
// group's picture, its main action and the tiles its home will open with. A
// preview that showed anything else would promise a screen that does not exist.
// Text only through t() — onboarding code carries no literal copy.
// ============================================

import {
  Briefcase,
  CalendarDays,
  Factory,
  Gem,
  Package,
  ScanBarcode,
  Stethoscope,
  Store,
  Truck,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { industryHomeFor, type IndustryKey, type OperatorKey } from '@hisabche/validation'

/** One picture per kind of work — the 11 operators cover all 68 trades. */
export const OPERATOR_ICON: Readonly<Record<OperatorKey, LucideIcon>> = {
  everyday_sales: Store,
  wholesale_measurement: Package,
  sku_serial: ScanBarcode,
  value_trade: Gem,
  food_recipe: UtensilsCrossed,
  health: Stethoscope,
  booking_services: CalendarDays,
  repair_ticket: Wrench,
  production_project_land: Factory,
  transport_travel: Truck,
  generic: Briefcase,
}

export interface WorkspacePreviewProps {
  industry: IndustryKey | undefined
  t: (key: string) => string
}

export function WorkspacePreview({ industry, t }: WorkspacePreviewProps) {
  if (!industry) return null
  const home = industryHomeFor(industry)
  const Icon = OPERATOR_ICON[home.operator]
  return (
    <section
      data-guide="onboarding-workspace-preview"
      aria-label={t('onboarding.preview.title')}
      className="mt-4 flex flex-col gap-3 rounded-xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-4"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--color-primary)/0.12)] text-[hsl(var(--color-primary))]"
        >
          <Icon className="size-6" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
            {t('onboarding.preview.title')}
          </h3>
          <p className="text-xs text-[hsl(var(--fg-secondary))]">{t('onboarding.preview.hint')}</p>
        </div>
      </div>
      <ol className="flex flex-wrap gap-2" aria-label={t('industryHome.title')}>
        {home.tiles.map((tile, index) => (
          <li
            key={tile.id}
            data-tile={tile.id}
            className="rounded-md border border-[hsl(var(--border-default))] px-2 py-1 text-xs text-[hsl(var(--fg-primary))]"
          >
            <span className="me-1 tabular-nums text-[hsl(var(--fg-secondary))]">{index + 1}.</span>
            {t(tile.labelKey)}
          </li>
        ))}
      </ol>
      {home.jobsPanel !== 'none' ? (
        <p className="text-xs text-[hsl(var(--fg-secondary))]">
          {t(
            home.jobsPanel === 'translation_jobs'
              ? 'translationJobs.title'
              : 'translationJobs.titleGeneric',
          )}
        </p>
      ) : null}
    </section>
  )
}
