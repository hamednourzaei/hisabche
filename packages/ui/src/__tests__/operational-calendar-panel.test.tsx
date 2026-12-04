// ============================================
// The operational calendar panel: three states that must never look alike —
// loading, «nothing is scheduled» and «the calendar could not be read» — plus
// the create button that only a manager holds.
// ============================================

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { OperationalCalendarPanel } from '../components/ui/dashboard/operational-calendar-panel'
import type { CalendarItem } from '@hisabche/validation'

afterEach(cleanup)

const t = (key: string, fallback?: string) => fallback ?? key

const base = {
  t,
  isLoading: false,
  isError: false,
  truncated: false,
  canManage: false,
} as const

const meeting: CalendarItem = {
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'event',
  title: 'جلسه تیم',
  startsAt: '2026-12-02T09:00:00.000Z',
  endsAt: '2026-12-02T10:00:00.000Z',
  allDay: false,
  status: 'scheduled',
  branchId: null,
  assigneeUserId: null,
  editable: true,
  href: null,
}

describe('OperationalCalendarPanel', () => {
  it('a failed read says so, and does not say «nothing is scheduled»', () => {
    render(<OperationalCalendarPanel {...base} items={[]} isError />)
    expect(screen.getByRole('alert').textContent).toContain('خوانده نشد')
    expect(screen.queryByText('در این بازه چیزی برنامه‌ریزی نشده است.')).toBeNull()
  })

  it('an empty range is a sentence, not a grid of zeros', () => {
    render(<OperationalCalendarPanel {...base} items={[]} />)
    expect(screen.getByText('در این بازه چیزی برنامه‌ریزی نشده است.')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows the event on the axis', () => {
    render(<OperationalCalendarPanel {...base} items={[meeting]} />)
    expect(screen.getByText('جلسه تیم')).toBeTruthy()
    expect(screen.queryByText('در این بازه چیزی برنامه‌ریزی نشده است.')).toBeNull()
  })

  it('offers «new event» only to someone who may manage the calendar', () => {
    const { rerender } = render(
      <OperationalCalendarPanel {...base} items={[]} canManage onCreateEvent={() => {}} />,
    )
    expect(screen.getByRole('button', { name: /رویداد جدید/ })).toBeTruthy()

    rerender(<OperationalCalendarPanel {...base} items={[]} />)
    expect(screen.queryByRole('button', { name: /رویداد جدید/ })).toBeNull()
  })

  it('says when the range was too large to show in full', () => {
    render(<OperationalCalendarPanel {...base} items={[meeting]} truncated />)
    expect(screen.getByText('بازه بزرگ‌تر از آن است که کامل نمایش داده شود.')).toBeTruthy()
  })
})
