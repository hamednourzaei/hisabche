// @vitest-environment jsdom
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  INDUSTRY_KEYS,
  PROFILES,
  SPECIALIZED_VERTICAL_CAPABILITIES,
  isUsableCapability,
  type IndustryKey,
} from '@hisabche/validation'

let activeIndustry: IndustryKey | null = 'mechanic'
let activeDnaArchetype: string | undefined = undefined
let activeSearchParams = new URLSearchParams()

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
  useLocale: () => 'fa',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/fa/dashboard',
  useSearchParams: () => activeSearchParams,
  useParams: () => ({ lang: 'fa' }),
}))

vi.mock('@hisabche/api', async (orig) => {
  const actual = await orig<typeof import('@hisabche/api')>()
  return {
    ...actual,
    useWorkspaceProfile: () => ({
      data: activeIndustry
        ? {
            declared: true,
            configurable: true,
            businessTypes: [activeIndustry],
            capabilities: [...PROFILES[activeIndustry].capabilities],
            partialCapabilities: [...PROFILES[activeIndustry].capabilities],
            unknownTypes: [],
            legacyTypes: [],
          }
        : undefined,
    }),
    useOperationalProfile: () => ({
      data: activeDnaArchetype
        ? {
            dna: {
              version: 1,
              offering: ['TIME_SERVICE'],
              intake: ['APPOINTMENT_BOOKING'],
              inventory: ['NONE'],
              settlement: ['DIRECT_CASH'],
              workforce: ['SOLO_OWNER'],
              customer: ['STANDARD_PARTY'],
              topology: ['SINGLE_LOCATION'],
              archetypeHint: activeDnaArchetype,
            },
            version: 1,
          }
        : undefined,
    }),
    useMyCapabilities: () => ({
      data: {
        blockedModules: [],
        hiddenModules: [],
        capabilities: ['invoice.read', 'invoice.create', 'payroll.read'],
      },
      can: () => true,
    }),
    useBaseCurrency: () => ({ data: { currency: 'AFN' } }),
    useCurrentSession: () => ({ data: { session: { id: 'sess-1' } } }),
    useOpenSessions: () => ({ data: [] }),
    useCashFlow: () => ({ data: null }),
    useTillLabels: () => ({ data: {} }),
    useCustomers: () => ({ data: { customers: [], total: 0 } }),
  }
})

import { TillContainer } from '../components/ui/till/containers/till-container'
import { CustomersHubContainer } from '../components/ui/customers/containers/customers-hub-container'
import { ManufacturingContainer } from '../components/ui/manufacturing/containers/manufacturing-container'
import {
  AgriculturePanel,
  FinanceCompliancePanel,
  OrdersExpressPanel,
  VerticalOpsPanel,
  WarehouseDiagnosticsPanel,
} from '../components/ui/extended-ops'

function renderHtml(node: React.ReactElement): string {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>)
  return view.container.innerHTML
}

afterEach(() => {
  cleanup()
})

describe('67-Industry UI Cross-Industry Isolation & Negative Presence Tests', () => {
  beforeEach(() => {
    activeIndustry = 'mechanic'
    activeDnaArchetype = undefined
    activeSearchParams = new URLSearchParams()
  })

  it('mechanic workspace: shows repair tickets, hides exchange tab, salon sections, contracts, manufacturing, and foreign vertical ops', () => {
    activeIndustry = 'mechanic'

    // Even direct ?tab=exchange URL MUST NOT render exchange tabs in mechanic
    activeSearchParams = new URLSearchParams('tab=exchange')
    const tillHtml = renderHtml(<TillContainer />)
    expect(tillHtml).toContain('data-guide-tab="till"')
    expect(tillHtml).not.toContain('tillHub.tabs.exchange')
    expect(tillHtml).not.toContain('data-guide-tab="exchange"')

    // With ?tab=sessions, mechanic sees repairs, never salonSetup or commission or contracts
    activeSearchParams = new URLSearchParams('tab=sessions')
    const custHtml = renderHtml(<CustomersHubContainer />)
    expect(custHtml).toContain('customersHub.tabs.sessions')
    expect(custHtml).toContain('customersHub.sessionSections.repairs')
    expect(custHtml).not.toContain('customersHub.sessionSections.salonSetup')
    expect(custHtml).not.toContain('customersHub.sessionSections.commission')
    expect(custHtml).not.toContain('customersHub.sections.contracts')
    activeSearchParams = new URLSearchParams()

    const mfgHtml = renderHtml(<ManufacturingContainer />)
    expect(mfgHtml).toContain('data-no-access=""')

    const vertHtml = renderHtml(<VerticalOpsPanel />)
    expect(vertHtml).toBe('')

    const whDiagHtml = renderHtml(<WarehouseDiagnosticsPanel />)
    expect(whDiagHtml).toContain('warehouse.vinInput')
    expect(whDiagHtml).not.toContain('warehouse.fleetTitle')
    expect(whDiagHtml).not.toContain('warehouse.qualityTitle')

    const finHtml = renderHtml(<FinanceCompliancePanel />)
    expect(finHtml).not.toContain('finance.fxKycTitle')
    expect(finHtml).not.toContain('finance.waitlistTitle')
    expect(finHtml).not.toContain('finance.contractEsignTitle')

    const ordHtml = renderHtml(<OrdersExpressPanel />)
    expect(ordHtml).toContain('orders.tradeInTitle')
    expect(ordHtml).not.toContain('orders.tableBillTitle')

    const agriHtml = renderHtml(<AgriculturePanel />)
    expect(agriHtml).toBe('')
  })

  it('currencyExchange workspace: shows exchange tab & FX KYC, hides repairs, sessions, salon, manufacturing, VIN/IMEI, and table bill', () => {
    activeIndustry = 'currencyExchange'

    const tillHtml = renderHtml(<TillContainer />)
    expect(tillHtml).toContain('tillHub.tabs.exchange')

    // Even direct ?tab=sessions falls back away from service sessions in FX desk
    activeSearchParams = new URLSearchParams('tab=sessions')
    const custHtml = renderHtml(<CustomersHubContainer />)
    expect(custHtml).not.toContain('customersHub.tabs.sessions')
    expect(custHtml).not.toContain('customersHub.sessionSections.repairs')
    expect(custHtml).not.toContain('customersHub.sessionSections.salonSetup')
    expect(custHtml).not.toContain('customersHub.sections.contracts')
    activeSearchParams = new URLSearchParams()

    const mfgHtml = renderHtml(<ManufacturingContainer />)
    expect(mfgHtml).toContain('data-no-access=""')

    expect(renderHtml(<VerticalOpsPanel />)).toBe('')
    expect(renderHtml(<WarehouseDiagnosticsPanel />)).toBe('')
    expect(renderHtml(<OrdersExpressPanel />)).toBe('')
    expect(renderHtml(<AgriculturePanel />)).toBe('')

    const finHtml = renderHtml(<FinanceCompliancePanel />)
    expect(finHtml).toContain('finance.fxKycTitle')
    expect(finHtml).not.toContain('finance.waitlistTitle')
    expect(finHtml).not.toContain('finance.contractEsignTitle')
  })

  it('clinic workspace: exposes clinical_record + health_data_access, hides repairs and fuel tank', () => {
    activeIndustry = 'clinic'

    activeSearchParams = new URLSearchParams('tab=sessions')
    const custHtml = renderHtml(<CustomersHubContainer />)
    expect(custHtml).toContain('customersHub.tabs.sessions')
    expect(custHtml).not.toContain('customersHub.sessionSections.repairs')

    const vertHtml = renderHtml(<VerticalOpsPanel />)
    expect(vertHtml).toContain('clinical_record')
    expect(vertHtml).toContain('health_data_access')
    expect(vertHtml).not.toContain('room_nights')
    expect(vertHtml).not.toContain('fuel_tank_reconciliation')
  })

  it.each(INDUSTRY_KEYS)(
    'industry=%s UI panels never render foreign exchange tab, repairs, contracts, or foreign vertical-ops capabilities',
    (key: IndustryKey) => {
      activeIndustry = key
      const caps = new Set([
        ...PROFILES[key].capabilities,
        ...PROFILES[key].requestedCapabilities.filter((c) => isUsableCapability(c)),
      ])

      const tillHtml = renderHtml(<TillContainer />)
      if (caps.has('currency_exchange')) {
        expect(tillHtml).toContain('tillHub.tabs.exchange')
      } else {
        expect(tillHtml).not.toContain('tillHub.tabs.exchange')
      }

      const vertHtml = renderHtml(<VerticalOpsPanel />)
      const ownVerts = SPECIALIZED_VERTICAL_CAPABILITIES.filter((v) => caps.has(v))
      if (ownVerts.length === 0) {
        expect(vertHtml).toBe('')
      } else {
        const attrMatch = /data-active-capabilities="([^"]*)"/.exec(vertHtml)
        const renderedCaps = (attrMatch?.[1] ?? '').split(',').filter(Boolean)
        for (const v of SPECIALIZED_VERTICAL_CAPABILITIES) {
          if (caps.has(v)) {
            expect(renderedCaps).toContain(v)
          } else {
            expect(renderedCaps).not.toContain(v)
          }
        }
      }
    },
  )
})
