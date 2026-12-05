// ============================================
// The operational calendar panel: three states that must never look alike —
// loading, «nothing is scheduled» and «the calendar could not be read» — plus
// the create button that only a manager holds.
// ============================================

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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

  it('a tapped day lists its items with their time; an empty day says it is free', () => {
    const { container } = render(<OperationalCalendarPanel {...base} items={[meeting]} />)
    const busy = container.querySelector<HTMLButtonElement>('[data-day="2026-12-02"]')
    expect(busy).not.toBeNull()
    fireEvent.click(busy as HTMLButtonElement)
    const summary = container.querySelector('#ops-calendar-day-summary')
    expect(summary?.textContent).toContain('جلسه تیم')
    expect(busy?.getAttribute('aria-pressed')).toBe('true')

    const free = container.querySelector<HTMLButtonElement>('[data-day="2026-12-03"]')
    fireEvent.click(free as HTMLButtonElement)
    expect(container.querySelector('#ops-calendar-day-summary')?.textContent).toContain(
      'این روز خالی است.',
    )
  })

  it('hovering a day previews it without pinning', () => {
    const { container } = render(<OperationalCalendarPanel {...base} items={[meeting]} />)
    const cell = container.querySelector('[data-day="2026-12-02"]')?.parentElement
    fireEvent.mouseEnter(cell as HTMLElement)
    expect(container.querySelector('#ops-calendar-day-summary')?.textContent).toContain('جلسه تیم')
    fireEvent.mouseLeave(cell as HTMLElement)
    expect(container.querySelector('#ops-calendar-day-summary')).toBeNull()
  })

  it('a live booking opens held / absent / cancel / reschedule; a finished one opens nothing', () => {
    const lesson: CalendarItem = {
      ...meeting,
      id: '22222222-2222-4222-8222-222222222222',
      kind: 'appointment',
      title: 'کلاس خصوصی انگلیسی — امین',
      status: 'scheduled',
      editable: false,
    }
    const calls: string[] = []
    const { rerender } = render(
      <OperationalCalendarPanel
        {...base}
        canManage
        items={[lesson]}
        onAppointmentStatus={(input) => calls.push(`status:${input.status}`)}
        onRescheduleAppointment={(input) => calls.push(`move:${input.id}`)}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /کلاس خصوصی انگلیسی — امین/ }))
    fireEvent.click(screen.getByRole('button', { name: 'غایب' }))
    expect(calls).toEqual(['status:no_show'])

    fireEvent.click(screen.getByRole('button', { name: /کلاس خصوصی انگلیسی — امین/ }))
    fireEvent.click(screen.getByRole('button', { name: 'زمان‌بندی دوباره' }))
    expect(calls).toEqual(['status:no_show', `move:${lesson.id}`])
    // Event-only actions never appear on a booking.
    fireEvent.click(screen.getByRole('button', { name: /کلاس خصوصی انگلیسی — امین/ }))
    expect(screen.queryByRole('button', { name: 'بایگانی' })).toBeNull()

    rerender(
      <OperationalCalendarPanel
        {...base}
        canManage
        items={[{ ...lesson, status: 'completed' }]}
        onAppointmentStatus={(input) => calls.push(`status:${input.status}`)}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }))
    fireEvent.click(screen.getByRole('button', { name: /کلاس خصوصی انگلیسی — امین/ }))
    expect(screen.queryByRole('button', { name: 'برگزار شد' })).toBeNull()
  })

  it('a trade that books offers «book on this day» for the day in view; one that does not, never', () => {
    const days: string[] = []
    const { container, rerender } = render(
      <OperationalCalendarPanel {...base} items={[]} onNewBooking={(day) => days.push(day)} />,
    )
    // The empty range shows its sentence; switch to a filled range to get the grid.
    rerender(
      <OperationalCalendarPanel
        {...base}
        items={[meeting]}
        onNewBooking={(day) => days.push(day)}
      />,
    )
    fireEvent.click(container.querySelector('[data-day="2026-12-03"]') as HTMLElement)
    fireEvent.click(screen.getByRole('button', { name: 'ثبت کلاس یا جلسه در این روز' }))
    expect(days).toEqual(['2026-12-03'])

    rerender(<OperationalCalendarPanel {...base} items={[meeting]} />)
    expect(screen.queryByRole('button', { name: 'ثبت کلاس یا جلسه در این روز' })).toBeNull()
  })

  it('a Persian/Dari month shows solar day numbers; English shows Gregorian ones', () => {
    // 2 Dec 2026 is 11 Azar 1405.
    const { container, rerender } = render(<OperationalCalendarPanel {...base} items={[meeting]} />)
    const solar = container.querySelector('[data-day="2026-12-02"]')
    expect(solar?.textContent?.startsWith('11')).toBe(true)
    rerender(<OperationalCalendarPanel {...base} lang="en" items={[meeting]} />)
    const gregorian = container.querySelector('[data-day="2026-12-02"]')
    expect(gregorian?.textContent?.startsWith('2')).toBe(true)
  })

  it('at a glance: today, the next booking, and the missed ones — from what is on screen', () => {
    const inAnHour = new Date(Date.now() + 60 * 60 * 1000)
    const later = new Date(Date.now() + 2 * 60 * 60 * 1000)
    const next: CalendarItem = {
      ...meeting,
      id: '33333333-3333-4333-8333-333333333333',
      kind: 'appointment',
      title: 'کلاس امین',
      startsAt: inAnHour.toISOString(),
      endsAt: later.toISOString(),
    }
    const missed: CalendarItem = {
      ...next,
      id: '44444444-4444-4444-8444-444444444444',
      status: 'no_show',
    }
    const { container } = render(<OperationalCalendarPanel {...base} items={[next, missed]} />)
    const strip = container.querySelector('[data-guide="calendar-glance"]')
    expect(strip?.textContent).toContain('کلاس امین')
    const values = [...(strip?.querySelectorAll('dd') ?? [])].map((dd) => dd.textContent)
    // A booking an hour from now may fall on tomorrow near midnight; «missed» never moves.
    expect(values[3]).toBe('1')
  })

  it('an overridable refusal offers «keep both»', () => {
    const retry = vi.fn()
    render(
      <OperationalCalendarPanel
        {...base}
        items={[meeting]}
        actionError="overlap"
        onActionRetry={retry}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'هر دو بماند' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('a refused change is shown, not swallowed', () => {
    render(
      <OperationalCalendarPanel
        {...base}
        items={[meeting]}
        actionError="Another booking already takes this time window."
      />,
    )
    expect(screen.getByRole('alert').textContent).toContain('Another booking')
  })

  it('says when the range was too large to show in full', () => {
    render(<OperationalCalendarPanel {...base} items={[meeting]} truncated />)
    expect(screen.getByText('بازه بزرگ‌تر از آن است که کامل نمایش داده شود.')).toBeTruthy()
  })
})
