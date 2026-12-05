// The visitor's month (owner, 5 Dec 2026): open and full days at a glance, in
// the visitor's calendar, and no way to pick a full or past day.

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PublicAvailabilityMonth } from '../components/ui/public-experience/public-availability-month'

afterEach(cleanup)

const labels = {
  full: 'پر',
  free: (count: string) => `${count} وقت آزاد`,
  previous: 'ماه قبل',
  next: 'ماه بعد',
}

function renderDey(onSelect = vi.fn(), onMonth = vi.fn()) {
  // Dey 1405 runs 2026-12-22 … 2027-01-20; «today» is 1 Jan.
  const free = new Map<string, number>([
    ['2027-01-09', 3], // 19 Dey — open
    ['2027-01-10', 0], // 20 Dey — full
  ])
  const view = render(
    <PublicAvailabilityMonth
      lang="fa"
      monthOf="2027-01-09"
      today="2027-01-01"
      freeByDay={free}
      loading={false}
      selected="2027-01-09"
      onSelect={onSelect}
      onMonth={onMonth}
      labels={labels}
    />,
  )
  return { ...view, onSelect, onMonth }
}

describe('PublicAvailabilityMonth', () => {
  it('draws Dey with 19 Dey open and selectable', () => {
    const { container, onSelect } = renderDey()
    const day19 = container.querySelector<HTMLButtonElement>('[data-day="2027-01-09"]')
    expect(day19?.disabled).toBe(false)
    expect(day19?.getAttribute('aria-pressed')).toBe('true')
    // Persian digits: «۱۹» and a count of «۳».
    expect(day19?.textContent).toContain('۱۹')
    expect(day19?.textContent).toContain('۳')
    fireEvent.click(day19 as HTMLButtonElement)
    expect(onSelect).toHaveBeenCalledWith('2027-01-09')
  })

  it('a full day and a past day cannot be chosen; a full day says so', () => {
    const { container } = renderDey()
    const full = container.querySelector<HTMLButtonElement>('[data-day="2027-01-10"]')
    expect(full?.disabled).toBe(true)
    expect(full?.textContent).toContain('پر')
    const past = container.querySelector<HTMLButtonElement>('[data-day="2026-12-25"]')
    expect(past?.disabled).toBe(true)
  })

  it('days outside Dey are not drawn as days; the next month is the next solar month', () => {
    const { container, onMonth } = renderDey()
    expect(container.querySelector('[data-day="2027-01-21"]')).toBeNull() // 1 Bahman
    fireEvent.click(screen.getByRole('button', { name: 'ماه بعد' }))
    expect(onMonth).toHaveBeenCalledWith('2027-01-21')
  })

  it('cannot go back to a month that is wholly in the past', () => {
    render(
      <PublicAvailabilityMonth
        lang="fa"
        monthOf="2027-01-09"
        today="2027-01-05"
        freeByDay={new Map()}
        loading={false}
        selected="2027-01-09"
        onSelect={() => {}}
        onMonth={() => {}}
        labels={labels}
      />,
    )
    expect((screen.getByRole('button', { name: 'ماه قبل' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })
})
