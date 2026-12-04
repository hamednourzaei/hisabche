// The Owner Command Center's cash-forecast alert used to read `windows[0]`
// (always the 7-day figure) and send a parameter the route ignored. The owner
// now picks 7 / 30 / 90, the request carries that horizon, and the number on
// the card is the window that was asked for — not another horizon's figure
// wearing its label.

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { useCashForecastMock } = vi.hoisted(() => ({ useCashForecastMock: vi.fn() }))

vi.mock('@hisabche/api', () => ({
  useCashForecast: useCashForecastMock,
  useReorderSuggestions: () => ({ data: [] }),
}))

import { OwnerCommandCenterSection } from '../components/ui/dashboard/owner-command-center'

const t = (key: string, fallback?: string) => fallback ?? key
const fmtNumber = (value: number) => String(value)

function renderSection() {
  return render(
    <OwnerCommandCenterSection
      t={t}
      fmtNumber={fmtNumber}
      can={() => true}
      hiddenFigureGroups={[]}
      blockedModules={[]}
      statusOverrides={{ owner_forecast: 'available' }}
      onNavigate={() => {}}
    />,
  )
}

beforeEach(() => {
  useCashForecastMock.mockImplementation((horizon: number) => ({
    data: {
      openingBalance: 0,
      days: [],
      firstShortfallDate: null,
      windows: [
        {
          days: 7,
          status: 'ok',
          expectedInflowMinor: 0,
          openingCashMinor: 0,
          projectedCashMinor: 700,
          invoiceCount: 0,
        },
        {
          days: horizon,
          status: 'ok',
          expectedInflowMinor: 0,
          openingCashMinor: 0,
          projectedCashMinor: horizon * 10_000,
          invoiceCount: 0,
        },
      ],
    },
  }))
})

afterEach(() => {
  cleanup()
  useCashForecastMock.mockReset()
})

describe('Owner Command Center — the cash forecast follows the chosen horizon', () => {
  it('asks the route for 30 days by default and shows that window', () => {
    renderSection()
    expect(useCashForecastMock).toHaveBeenCalledWith(30, { enabled: true })
    // 30 days × 10 000 minor ÷ 100 = 3 000 in major units.
    expect(screen.getByText('3000')).toBeTruthy()
    expect(screen.getByRole('button', { name: '30 روز' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('re-asks for 90 days when the owner picks it and shows the 90-day figure', () => {
    renderSection()
    fireEvent.click(screen.getByRole('button', { name: '90 روز' }))

    expect(useCashForecastMock).toHaveBeenLastCalledWith(90, { enabled: true })
    expect(screen.getByText('9000')).toBeTruthy()
    expect(screen.getByRole('button', { name: '90 روز' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '30 روز' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
  })

  it('offers exactly the three horizons the server accepts', () => {
    renderSection()
    const group = screen.getByRole('group', { name: 'افق پیش‌بینی' })
    const labels = Array.from(group.querySelectorAll('button')).map((b) => b.textContent)
    expect(labels).toEqual(['7 روز', '30 روز', '90 روز'])
  })
})
