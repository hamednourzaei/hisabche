'use client'

import { WarehouseInsightsPanel } from '../warehouse-insights-panel'
import { WarehouseReceivingPanel } from '../warehouse-receiving-panel'

// ============================================
// packages/ui/src/components/ui/warehouse/containers/warehouse-tabs-container.tsx
//
// G1 — the warehouse screen and the product catalogue, under one destination.
//
// ---------------------------------------------------------------------------
// WHY THEY ARE TWO VIEWS AND NOT ONE LIST
//
// `/product-list` and `/warehouse` were two top-level routes reading the same
// `products` table, which is one destination too many. But they are not the
// same view, and merging them into a single list would lose something real:
//
//   موجودی      what is on hand, per warehouse — quantities, value, reorder
//   کاتالوگ کالا what the business sells — names, SKUs, prices
//
// A shopkeeper checking whether to reorder and a shopkeeper fixing a price are
// doing different jobs. So: two tabs, one route.
//
// ---------------------------------------------------------------------------
// WHY THIS LIVES IN packages/ui AND NOT IN THE WEB APP
//
// The first draft put the tabs in `apps/web/.../warehouse-client.tsx`. That
// gave web a catalogue tab and left desktop without one — the exact divergence
// this package exists to prevent, and the reason desktop shims
// `next/navigation` onto react-router in the first place.
//
// ---------------------------------------------------------------------------
// WHY THE TAB IS IN THE URL
//
// So the choice survives a reload, so it can be linked to, and so the
// deprecated `/product-list` has somewhere exact to redirect:
// `/warehouse?tab=products`.
// ============================================

import { Suspense, lazy, useEffect } from 'react'
import { PageTemplate } from '../../page-template'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  Archive,
  Bookmark,
  FileSearch,
  Handshake,
  Hourglass,
  PackageSearch,
  Warehouse as WarehouseIcon,
  type LucideIcon,
} from 'lucide-react'
import { useMyCapabilities } from '@hisabche/api'
import { isNavLocked } from '@hisabche/ui-contract'

import {
  WarehouseProductsSection,
  WarehouseShelfMapSection,
} from '../shelves/warehouse-products-section'
import { HoldsSection } from '../holds-section'
import { ConsignmentSection } from '../../erp-core/consignment-section'
import { RfqSection } from '../../erp-core/rfq-section'
import { WarehouseContainer } from './Warehouse-container'
import { useLocaleReplace } from '../../../../hooks/use-locale-push'
import { HubTabs, useHubSection, useHubTab } from '../../hub-tabs'
import { usePageLook } from '../../../../lib/page-look'
import { RegisterCustomizer } from '../../register-customizer'
import { hubLookId } from '../../page-hub'
import { SegmentedControl } from '../../segmented-control'
import { TransferRequestsSection } from '../../business-packs/transfer-requests-section'
import { WarehouseDiagnosticsPanel } from '../../extended-ops/warehouse-diagnostics-panel'
import { AgriculturePanel } from '../../extended-ops/agriculture-panel'

// «پیشنهاد سفارش» and «کالای راکد» (were on /operations): the same products.
const OpsSectionContainer = lazy(() =>
  import('../../inventory-ops/containers/inventory-ops-container').then((m) => ({
    default: m.OpsSectionContainer,
  })),
)

const ExpiryContainer = lazy(() =>
  import('../../expiry/containers/expiry-container').then((m) => ({ default: m.ExpiryContainer })),
)

// The floor map (x/y) was removed (owner, 17 Oct 2026: «too much»). Where goods
// sit is the shelves of each warehouse, under «کالاها», and since 18 Oct the
// «نقشه قفسه‌ها» section (`?view=shelfMap`): aisles read from the shelf codes,
// one shelf's products as a table (`&shelf=<id>`). `?view=map` goes there.

//
// «انبار» at one address: `/warehouse`. Two tabs, and only two:
//
//   stock    what we have — «انبارها» (each warehouse, opened from its row) or
//            «کالاها» (every product). One switch, one part on screen at a time.
//   expiry   batches and what is about to expire (was /expiry)
//
// ⚠️ A HUB OVER THE SCREENS THAT ALREADY EXIST. Every part mounts the container
// that owns it; the hub fetches nothing. The bar, the switch and the address
// handling are the shared `HubTabs` / `SegmentedControl` / `useHubTab` /
// `useHubSection`.
//
// ⚠️ «شمارش انبار» (/stock-count) is not here: it stays at its own address
// (see .claude/ux-audit/00-PROPOSAL.md). Since live audit #35 a count is
// started on that page (`StartCountForm`).
//
// ⚠️ /operations is not here either: it is reorder and dead stock mixed with
// till shifts and stale sales opportunities — not one job.

export const WAREHOUSE_HUB_TABS = ['stock', 'expiry'] as const
export type WarehouseHubTab = (typeof WAREHOUSE_HUB_TABS)[number]

/** The address each tab used to live at — the key of its lock in `NAV_MODULE`. */
export const WAREHOUSE_HUB_SOURCE: Record<WarehouseHubTab, string> = {
  stock: '/warehouse',
  expiry: '/expiry',
}

export const STOCK_SECTIONS = [
  'warehouses',
  'products',
  'shelfMap',
  // Smart Location «Pick Request» (10 Nov 2026): the transfer document, wired.
  'transfers',
  // V58 — stock reservations / ATP: the promises that hold stock back.
  'holds',
  'reorder',
  'deadStock',
  // V61 audit (12 Nov 2026): buying and holding for others — server routes that
  // had no screen. Requests for quotation sit after «reorder» (what to buy).
  'rfqs',
  'consignments',
] as const
export type StockSection = (typeof STOCK_SECTIONS)[number]

/** `?warehouse=` names an open warehouse, `?stockWarehouse=` the shelves tab of «کالاها». */
const STOCK_SECTION_CLEARS = ['warehouse', 'stockWarehouse', 'shelf'] as const

/**
 * The BAR's order, not the data's: the catalogue is the daily errand and comes
 * first, then every other view exactly as `STOCK_SECTIONS` lists it. All nine
 * stay offered — four words on the bar, five under «بیشتر».
 */
export const STOCK_SECTION_BAR_ORDER: readonly StockSection[] = [
  'products',
  ...STOCK_SECTIONS.filter((section) => section !== 'products'),
]

/** The four daily errands; the rest go under «بیشتر» (nothing is removed). */
export const STOCK_SECTION_BAR_COUNT = 4

/** Menu rows only — the bar stays words. */
const STOCK_SECTION_ICON: Partial<Record<StockSection, LucideIcon>> = {
  holds: Bookmark,
  reorder: PackageSearch,
  deadStock: Archive,
  rfqs: FileSearch,
  consignments: Handshake,
}

const TAB_ICON = { stock: WarehouseIcon, expiry: Hourglass } as const

export type WarehouseTab = 'stock' | 'products'

/**
 * ⚠️ A COMPONENT, not an inline call. This crashed production.
 *
 * `WarehouseContainer` was written as a plain function (`warehouseContainer`) that calls a dozen hooks
 * — useTranslations, useRouter, useQueryClient, useState, useEffect, useMemo.
 * Calling it inline, as `warehouseContainer()`, ran those hooks as part of the
 * CALLER's hook list.
 *
 * The first version of this file did exactly that, conditionally:
 *
 *     active === 'products' ? <ProductList /> : warehouseContainer()
 *
 * On the stock tab the parent rendered ~12 hooks; on the products tab it
 * rendered 3. Switching tabs therefore changed the hook count between renders,
 * which is React error #300 — "rendered fewer hooks than during the previous
 * render" — and it took the whole page down through the error boundary.
 *
 * Wrapping it in a component gives those hooks their own instance, so the
 * parent's hook list is the same on every render no matter which tab is up.
 * Declared at module scope, not inside the parent: a component defined during
 * render is a NEW type each time, which remounts the subtree and loses its
 * state on every keystroke.
 */
function WarehouseStockTab() {
  return <WarehouseContainer />
}

/** Anything that is not the catalogue is stock — what «انبار» means by default. */
export function warehouseTabFrom(value: string | null | undefined): WarehouseTab {
  return value === 'products' ? 'products' : 'stock'
}

export function WarehouseTabsContainer() {
  return <WarehouseHub />
}

function WarehouseHub() {
  const t = useTranslations()
  const blocked = useMyCapabilities().data?.blockedModules ?? []

  const allowedTabs = WAREHOUSE_HUB_TABS.filter(
    (tab) => !isNavLocked(WAREHOUSE_HUB_SOURCE[tab], blocked),
  )
  const look = usePageLook('hub:warehouse')

  const offeredStockSections = STOCK_SECTIONS.filter((sec) => look.shows(hubLookId('stock', sec)))
  const offered = allowedTabs.filter((tab) => {
    if (tab === 'expiry') return look.shows(hubLookId('expiry', 'expiry'))
    return offeredStockSections.length > 0
  })

  const [active, select] = useHubTab(offered)
  const [section, selectSection] = useHubSection(offeredStockSections, STOCK_SECTION_CLEARS)

  // The catalogue's old address, `?tab=products`, is a section now.
  const params = useSearchParams()
  const localeReplace = useLocaleReplace()
  const oldCatalogueAddress = params.get('tab') === 'products'
  useEffect(() => {
    if (oldCatalogueAddress) localeReplace('/warehouse?view=products')
  }, [oldCatalogueAddress, localeReplace])
  // «نقشه انبار» (`?view=map`, the old floor map's address) opens the shelf map.
  const oldMapAddress = params.get('view') === 'map'
  const mapWarehouse = params.get('stockWarehouse') ?? params.get('warehouse')
  useEffect(() => {
    if (oldMapAddress)
      localeReplace(
        mapWarehouse
          ? `/warehouse?view=shelfMap&stockWarehouse=${mapWarehouse}`
          : '/warehouse?view=shelfMap',
      )
  }, [oldMapAddress, mapWarehouse, localeReplace])

  return (
    <PageTemplate
      template="hub"
      className="relative gap-3 pb-20 lg:pb-0"
      data-guide="warehouse-page"
    >
      <div className="flex flex-col items-center gap-2 border-b border-[hsl(var(--border-default)/0.6)] pb-2.5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div className="hidden md:block" aria-hidden="true" />
        <div className="flex justify-center">
          <HubTabs
            label={t('warehouseHub.label')}
            items={offered.map((tab) => ({
              id: tab,
              label: t(`warehouseHub.tabs.${tab}`),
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
                title: t('pageLook.hubSections' as never),
                look,
                keepOne: true,
                items: [
                  ...(allowedTabs.includes('expiry')
                    ? [{ id: hubLookId('expiry', 'expiry'), label: t('warehouseHub.tabs.expiry') }]
                    : []),
                  ...(allowedTabs.includes('stock')
                    ? STOCK_SECTIONS.map((sec) => ({
                        id: hubLookId('stock', sec),
                        label: t(`warehouseHub.sections.${sec}`),
                      }))
                    : []),
                ],
              },
            ]}
          />
        </div>
      </div>

      <div role="tabpanel" className="space-y-3">
        {active === 'expiry' ? (
          <Suspense
            fallback={
              <p role="status" className="p-4 text-sm text-[hsl(var(--fg-secondary))]">
                {t('warehouseHub.loading')}
              </p>
            }
          >
            <ExpiryContainer />
          </Suspense>
        ) : (
          <>
            <SegmentedControl
              branch
              label={t('warehouseHub.sectionsLabel')}
              options={STOCK_SECTION_BAR_ORDER.map((value) => ({
                value,
                label: t(`warehouseHub.sections.${value}`),
                icon: STOCK_SECTION_ICON[value],
              }))}
              value={section}
              onChange={selectSection}
              overflowAfter={STOCK_SECTION_BAR_COUNT}
              moreLabel={t('nav.more')}
            />
            {/* Both branches are ELEMENTS. See WarehouseStockTab above for why. */}
            {section === 'reorder' || section === 'deadStock' ? (
              <Suspense
                fallback={
                  <p role="status" className="p-4 text-sm text-[hsl(var(--fg-secondary))]">
                    {t('warehouseHub.loading')}
                  </p>
                }
              >
                <OpsSectionContainer section={section} />
              </Suspense>
            ) : section === 'products' ? (
              <WarehouseProductsSection />
            ) : section === 'shelfMap' ? (
              <WarehouseShelfMapSection />
            ) : section === 'transfers' ? (
              <TransferRequestsSection />
            ) : section === 'holds' ? (
              <HoldsSection />
            ) : section === 'rfqs' ? (
              <RfqSection />
            ) : section === 'consignments' ? (
              <ConsignmentSection />
            ) : (
              <WarehouseStockTab />
            )}
          </>
        )}
      </div>
      {active === 'stock' && (section === 'products' || section === 'warehouses') ? (
        <WarehouseDiagnosticsPanel compactTrigger />
      ) : null}
      {active === 'stock' && section === 'warehouses' ? (
        <AgriculturePanel industryOnly compactTrigger />
      ) : null}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <WarehouseInsightsPanel />
        <WarehouseReceivingPanel />
      </div>
    </PageTemplate>
  )
}
