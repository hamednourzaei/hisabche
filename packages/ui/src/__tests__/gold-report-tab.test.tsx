// The gold desk's «report» tab: the screen a jeweller opens to read what moved
// through the shop by karat. It must show a currency per row (never a total
// across two), say «—» where a weight or a profit was never recorded, and say
// «not ready» when the gold tables are missing — not «you have no gold».

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../components/ui/toast-provider'
import { GoldRateBoardPanel } from '../components/ui/promotions/gold-rate-board-panel'

import type { GoldReportGroup } from '@hisabche/api'

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
  useLocale: () => 'en',
}))

const reportState: {
  data: { ready: boolean; baseCurrency: string; groups: GoldReportGroup[] } | undefined
  isLoading: boolean
  isError: boolean
} = { data: undefined, isLoading: false, isError: false }

vi.mock('@hisabche/store', () => ({
  useAuthStore: (select: (state: { user: null }) => unknown) => select({ user: null }),
}))

vi.mock('@hisabche/api', () => ({
  apiErrorMessage: () => 'error',
  registerTokenGetter: () => {},
  setRefreshSession: () => {},
  useActiveWorkspaceId: () => null,
  useBaseCurrency: () => 'AFN',
  useWorkspaceProfile: () => ({ data: undefined, isLoading: false, isError: false }),
  useFxSettings: () => ({ data: null }),
  useLatestMetalRate: () => ({ data: { rate24kMinorPerGram: 3_300_000 } }),
  useMetalRateHistory: () => ({ data: [] }),
  useRecordMetalRate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGoldOperations: () => ({ data: [] }),
  useGoldReport: () => reportState,
  useRecordSecondHandGoldPurchase: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRecordGoldMeltScrap: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGoldReconciliations: () => ({ data: [] }),
  useReconcileGoldLocation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMyCapabilities: () => ({ can: () => false }),
}))

const KARAT_ROW = {
  grossWeightMg: null,
  netWeightMg: 10_650,
  revenueMinor: 100,
  costMinor: null,
  makingChargeProfitMinor: 800,
  profitMinor: null,
  secondHandTotalMinor: 0,
  operationCount: 2,
}

function openReportTab() {
  render(
    <ToastProvider>
      <GoldRateBoardPanel />
    </ToastProvider>,
  )
  fireEvent.click(screen.getByRole('radio', { name: 'gold.reportTitle' }))
}

function dataRows() {
  const table = screen.getByRole('table')
  const [, ...rows] = within(table).getAllByRole('row')
  return rows
}

beforeEach(() => {
  reportState.data = {
    ready: true,
    baseCurrency: 'AFN',
    groups: [{ currency: 'AFN', rows: [{ karat: 21, ...KARAT_ROW }] }],
  }
  reportState.isLoading = false
  reportState.isError = false
})

afterEach(cleanup)

describe('gold weight/value report tab', () => {
  it('states an unknown gross weight and an unknown profit as «—», not as zero', () => {
    openReportTab()
    const [row] = dataRows()
    const cells = within(row!).getAllByRole('cell')
    // Karat and currency are real; gross and profit were never recorded.
    expect(row!.textContent).toContain('21K')
    expect(row!.textContent).toContain('AFN')
    expect(cells.at(-1)!.textContent).toBe('—')
  })

  it('keeps two currencies on two rows and never adds them together', () => {
    reportState.data = {
      ready: true,
      baseCurrency: 'AFN',
      groups: [
        { currency: 'AFN', rows: [{ karat: 21, ...KARAT_ROW }] },
        {
          currency: 'USD',
          rows: [
            {
              ...KARAT_ROW,
              karat: 18,
              netWeightMg: 2_000,
              revenueMinor: 5_000,
              secondHandTotalMinor: 0,
            },
          ],
        },
      ],
    }
    openReportTab()
    const rows = dataRows()
    expect(rows).toHaveLength(2)
    expect(rows[0]!.textContent).toContain('AFN')
    expect(rows[1]!.textContent).toContain('USD')
    expect(rows[1]!.textContent).toContain('18K')
  })

  it('says the gold tables are not ready instead of «no operations»', () => {
    reportState.data = { ready: false, baseCurrency: 'AFN', groups: [] }
    openReportTab()
    expect(screen.getByText('gold.reportNotReady')).toBeTruthy()
    expect(screen.queryByText('gold.reportEmpty')).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('says «no operations yet» only when the report is ready and empty', () => {
    reportState.data = { ready: true, baseCurrency: 'AFN', groups: [] }
    openReportTab()
    expect(screen.getByText('gold.reportEmpty')).toBeTruthy()
    expect(screen.queryByText('gold.reportNotReady')).toBeNull()
  })
})
