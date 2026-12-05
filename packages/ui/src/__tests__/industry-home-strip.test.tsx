// The trade's home strip (5 Dec 2026): a teacher's first tile is the calendar,
// a grocer's is a new sale; each tile goes to its page in the person's language.

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const pushed: string[] = []
vi.mock('../hooks/use-locale-push', () => ({
  useLocalePush: () => (route: string) => pushed.push(route),
}))

import { IndustryHomeStrip } from '../components/ui/dashboard/industry-home-strip'

const t = (key: string, fallback?: string) => fallback ?? key
afterEach(() => {
  cleanup()
  pushed.length = 0
})

describe('IndustryHomeStrip', () => {
  it('a teacher leads with the calendar; a tile goes to its page', () => {
    const { container } = render(<IndustryHomeStrip t={t} industry="education" />)
    const first = container.querySelector('[data-tile]')
    expect(first?.getAttribute('data-tile')).toBe('calendar')
    fireEvent.click(first as Element)
    expect(pushed).toEqual(['/dashboard?view=schedule'])
  })

  it('a grocer leads with a new sale and has no calendar tile; the main action goes to the invoice', () => {
    const { container } = render(<IndustryHomeStrip t={t} industry="grocery" />)
    const ids = [...container.querySelectorAll('[data-tile]')].map((el) =>
      el.getAttribute('data-tile'),
    )
    expect(ids[0]).toBe('newSale')
    expect(ids).not.toContain('calendar')
    fireEvent.click(screen.getByRole('button', { name: 'کار اصلی' }))
    expect(pushed[0]?.startsWith('/invoices')).toBe(true)
  })
})
