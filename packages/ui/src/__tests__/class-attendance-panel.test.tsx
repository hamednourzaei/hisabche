// A class's students in the booking drawer (owner, 5 Dec 2026): each is marked
// on their own, the server's invoice outcome is shown, the online link opens
// safely, and the migration-missing state is said plainly.

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface MarkOptions {
  onSuccess?: (result: { invoiceId: string | null; invoiceRefusal: string | null }) => void
}
const marks: Array<Record<string, unknown>> = []
const payments: Array<Record<string, unknown>> = []
const seriesCalls: Array<Record<string, unknown>> = []
let markResult: { invoiceId: string | null; invoiceRefusal: string | null } = {
  invoiceId: 'inv-1',
  invoiceRefusal: null,
}
let state: {
  isLoading: boolean
  isError: boolean
  error?: unknown
  data?: unknown
  refetch?: () => Promise<unknown>
} = {
  isLoading: false,
  isError: false,
}

vi.mock('@hisabche/api', async (orig) => {
  const actual = await orig<typeof import('@hisabche/api')>()
  return {
    ...actual,
    useClassParticipants: () => state,
    useAddClassParticipant: () => ({ isPending: false, mutate: vi.fn() }),
    useRecordPayment: () => ({
      isPending: false,
      mutate: (input: Record<string, unknown>, options: { onSuccess?: () => void }) => {
        payments.push(input)
        options.onSuccess?.()
      },
    }),
    useCancelClassSeries: () => ({
      isPending: false,
      mutate: (
        input: Record<string, unknown>,
        options: { onSuccess?: (r: { cancelled: number }) => void },
      ) => {
        seriesCalls.push(input)
        options.onSuccess?.({ cancelled: 3 })
      },
    }),
    useShiftClassSeries: () => ({ isPending: false, mutate: vi.fn() }),
    useMarkClassAttendance: () => ({
      isPending: false,
      mutate: (input: Record<string, unknown>, options: MarkOptions) => {
        marks.push(input)
        options.onSuccess?.(markResult)
      },
    }),
  }
})
vi.mock('../components/ui/customer-picker', () => ({
  CustomerPicker: () => <span>picker</span>,
}))

import { ClassAttendancePanel } from '../components/ui/dashboard/class-attendance-panel'

const t = (key: string, fallback?: string) => fallback ?? key
const participant = (customerId: string, name: string) => ({
  id: 'p-' + customerId,
  customerId,
  customerName: name,
  attendance: 'expected',
  invoiceId: null,
  markedAt: null,
})

beforeEach(() => {
  marks.length = 0
  payments.length = 0
  seriesCalls.length = 0
  markResult = { invoiceId: 'inv-1', invoiceRefusal: null }
  state = {
    isLoading: false,
    isError: false,
    refetch: async () => undefined,
    data: {
      participants: [participant('c1', 'امین'), participant('c2', 'سارا')],
      session: {
        classKind: 'group',
        meetingUrl: 'https://meet.example/x',
        capacity: 5,
        recurrenceGroupId: null,
      },
    },
  }
})
afterEach(cleanup)

describe('ClassAttendancePanel', () => {
  it('marks one student present and says the invoice was issued', () => {
    render(<ClassAttendancePanel t={t} appointmentId="a1" />)
    fireEvent.click(screen.getAllByRole('button', { name: 'حاضر' })[0]!)
    expect(marks).toEqual([{ customerId: 'c1', attendance: 'present' }])
    expect(screen.getByRole('status').textContent).toContain('فاکتور صادر شد')
  })

  it('a refused invoice is said, not hidden', () => {
    markResult = { invoiceId: null, invoiceRefusal: 'CREDIT_LIMIT_EXCEEDED' }
    render(<ClassAttendancePanel t={t} appointmentId="a1" />)
    fireEvent.click(screen.getAllByRole('button', { name: 'حاضر' })[1]!)
    expect(screen.getByRole('alert').textContent).toContain('CREDIT_LIMIT_EXCEEDED')
  })

  it('the online link opens in a new tab without an opener; capacity is shown', () => {
    render(<ClassAttendancePanel t={t} appointmentId="a1" />)
    const link = screen.getByRole('link', { name: 'ورود به کلاس آنلاین' })
    expect(link.getAttribute('href')).toBe('https://meet.example/x')
    expect(link.getAttribute('rel')).toContain('noopener')
    expect(screen.getByText(/2\/5/)).toBeTruthy()
  })

  it('before the migration it says so', () => {
    state = {
      isLoading: false,
      isError: true,
      error: {
        isAxiosError: true,
        response: { status: 409, data: { code: 'CLASS_SESSIONS_MIGRATION_REQUIRED' } },
      },
    }
    render(<ClassAttendancePanel t={t} appointmentId="a1" />)
    expect(screen.getByRole('alert').textContent).toContain('فعال نشده')
  })

  it('a student with an unpaid invoice gets «receive», which pays exactly what is due against that invoice', () => {
    const data = state.data as { participants: Array<Record<string, unknown>> }
    data.participants[0] = {
      ...data.participants[0],
      attendance: 'present',
      invoiceId: 'inv-9',
      invoice: { total: 500, paid: 200, currency: 'AFN', status: 'partial' },
    }
    render(<ClassAttendancePanel t={t} appointmentId="a1" />)
    fireEvent.click(screen.getByRole('button', { name: 'دریافت پول' }))
    expect(payments[0]).toMatchObject({
      direction: 'in',
      partyId: 'c1',
      amount: 300,
      allocations: [{ invoiceId: 'inv-9', amount: 300 }],
    })
  })

  it('a session of a weekly series can cancel itself and the rest from its own start', () => {
    const data = state.data as { session: Record<string, unknown> }
    data.session = {
      ...data.session,
      recurrenceGroupId: 'g-1',
      startTime: '2027-01-11T10:00:00.000Z',
    }
    render(<ClassAttendancePanel t={t} appointmentId="a1" />)
    fireEvent.click(screen.getByRole('button', { name: 'لغو همه' }))
    expect(seriesCalls[0]).toEqual({ groupId: 'g-1', from: '2027-01-11T10:00:00.000Z' })
    expect(screen.getByRole('status').textContent).toContain('3')
  })
})
