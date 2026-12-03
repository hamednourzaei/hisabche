'use client'

import { SalesDraftsPanel } from '../sales-drafts-panel'
import { InvoiceRevisionsPanel } from '../invoice-revisions-panel'

// ============================================
// «فروش و خرید» — selling and buying at one address: `/invoices`.
//
// Two tabs, and only two:
//
//   invoices   ONE table of every invoice — sale and purchase. «همه / فروش /
//              خرید» and the status filter change what the table holds, never
//              which table it is.
//   advances   پیش‌فروش / پیش‌خرید (advances-02): money before the invoice,
//              on the one deposit engine; applied later to the invoice.
//   pricing    promotions and price lists (was /promotions)
//
// ⚠️ THERE IS NO «PURCHASE ORDERS» TAB, ON PURPOSE. A purchase is a purchase
// invoice, made with «فاکتور جدید» like a sale. The old /purchasing page listed
// a separate table that nothing in the product could add to — two parallel
// lines for one thing. It is gone; its address redirects here with «خرید» on.
//
// ⚠️ A HUB OVER THE SCREENS THAT ALREADY EXIST. Each tab mounts the container
// that owns that screen; the hub fetches nothing itself. The bar and the
// `?tab=` handling are the shared `HubTabs` / `useHubTab` — every hub uses them.
//
// ⚠️ A tab whose module is locked for this person is not offered — the same
// lock the menu applied to the page it came from (`isNavLocked`).
// ============================================

import { Suspense, lazy } from 'react'
import { useTranslations } from 'next-intl'
import { ReceiptText, Tags } from 'lucide-react'
import { useMyCapabilities } from '@hisabche/api'
import { isNavLocked } from '@hisabche/ui-contract'

import { HubTabs, useHubTab } from '../../hub-tabs'
import { usePageLook } from '../../../../lib/page-look'
import { RegisterCustomizer } from '../../register-customizer'
import { hubLookId } from '../../page-hub'
import { InvoicesContainer } from './invoices-container'

const PromotionsContainer = lazy(() =>
  import('../../promotions/promotions-container').then((m) => ({ default: m.PromotionsContainer })),
)

export const SALES_HUB_TABS = ['invoices', 'pricing'] as const
export type SalesHubTab = (typeof SALES_HUB_TABS)[number]

/**
 * The address each tab used to live at — which is also the key of its
 * permission module in `NAV_MODULE`.
 */
export const SALES_HUB_SOURCE: Record<SalesHubTab, string> = {
  invoices: '/invoices',
  pricing: '/promotions',
}

const TAB_ICON = { invoices: ReceiptText, pricing: Tags } as const

export function SalesHubContainer() {
  return <SalesHub />
}

function SalesHub() {
  const t = useTranslations('salesHub')
  const tGlobal = useTranslations()
  const blocked = useMyCapabilities().data?.blockedModules ?? []
  const offered = SALES_HUB_TABS.filter((tab) => !isNavLocked(SALES_HUB_SOURCE[tab], blocked))
  const look = usePageLook('hub:invoices')
  const [active, select] = useHubTab(offered)

  return (
    <div className="relative space-y-2.5 sm:space-y-3 pb-20 lg:pb-0" data-guide="sales-hub">
      <div className="flex flex-col items-center gap-2 border-b border-[hsl(var(--border-default)/0.6)] pb-2.5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div className="hidden md:block" aria-hidden="true" />
        <div className="flex justify-center">
          <HubTabs
            label={t('label')}
            items={offered.map((tab) => ({
              id: tab,
              label: t(`tabs.${tab}`),
              icon: TAB_ICON[tab],
            }))}
            active={active}
            onSelect={select}
          />
        </div>
        <div className="flex justify-center md:justify-end">
          <RegisterCustomizer
            groups={[
              {
                title: tGlobal('pageLook.hubSections' as Parameters<typeof tGlobal>[0]),
                look,
                keepOne: true,
                items: SALES_HUB_TABS.map((tab) => ({
                  id: hubLookId(tab, tab),
                  label: t(`tabs.${tab}` as Parameters<typeof t>[0]),
                })),
              },
            ]}
          />
        </div>
      </div>

      <div role="tabpanel">
        {active === 'pricing' ? (
          <Suspense
            fallback={
              <p role="status" className="p-4 text-sm text-[hsl(var(--fg-secondary))]">
                {t('loading')}
              </p>
            }
          >
            <PromotionsContainer />
          </Suspense>
        ) : (
          <InvoicesContainer />
        )}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SalesDraftsPanel />
          <InvoiceRevisionsPanel />
        </div>
      </div>
    </div>
  )
}
