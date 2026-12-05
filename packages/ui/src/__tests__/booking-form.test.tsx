// The class/session form (owner, 5 Dec 2026): it posts one booking, turns a
// SCHEDULE_OVERLAP refusal into a question, and sends `allowOverlap` only after
// the person chose «keep both». Nothing is reported as saved by the form itself.

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface MutateOptions {
  onSuccess?: () => void
  onError?: (cause: unknown) => void
}
const sent: Array<Record<string, unknown>> = []
let respond: (options: MutateOptions) => void = () => {}
let serviceLength: number | null = null
const sentClasses: Array<Record<string, unknown>> = []
let picks = 0

vi.mock('@hisabche/api', async (orig) => {
  const actual = await orig<typeof import('@hisabche/api')>()
  return {
    ...actual,
    useProduct: (id: string | undefined) => ({
      data: id ? { id, sessionDurationMin: serviceLength } : undefined,
    }),
    useCreateClassSessions: () => ({
      isPending: false,
      mutate: (input: Record<string, unknown>, options: MutateOptions) => {
        sentClasses.push(input)
        options.onSuccess?.()
      },
    }),
    useCreateAppointment: () => ({
      isPending: false,
      mutate: (input: Record<string, unknown>, options: MutateOptions) => {
        sent.push(input)
        respond(options)
      },
    }),
  }
})
vi.mock('../components/ui/customer-picker', () => ({
  CustomerPicker: ({ onChange }: { onChange: (v: unknown) => void }) => (
    <button
      type="button"
      onClick={() =>
        onChange({ id: 'cus-' + String(++picks), name: 'S' + String(picks), phone: '' })
      }
    >
      pick-customer
    </button>
  ),
}))
vi.mock('../components/ui/product-picker', () => ({
  ProductPicker: ({ onChange }: { onChange: (v: unknown) => void }) => (
    <button
      type="button"
      onClick={() => onChange({ id: 'svc-1', name: 'کلاس', sellPrice: 0, unit: 'piece' })}
    >
      pick-service
    </button>
  ),
}))
vi.mock('../components/ui/jalali-datepicker', () => ({
  JalaliDatePicker: ({ value }: { value: string }) => <span>{value}</span>,
}))

import { BookingForm } from '../components/ui/dashboard/booking-form'

const t = (key: string, fallback?: string) => fallback ?? key
const overlapError = {
  isAxiosError: true,
  response: { status: 409, data: { code: 'SCHEDULE_OVERLAP', message: 'overlap' } },
}

beforeEach(() => {
  sent.length = 0
  respond = () => {}
  serviceLength = null
  sentClasses.length = 0
  picks = 0
})
afterEach(cleanup)

function fill() {
  fireEvent.click(screen.getByText('pick-customer'))
  fireEvent.click(screen.getByText('pick-service'))
}

describe('BookingForm', () => {
  it('cannot be sent until a student and a class are chosen', () => {
    render(<BookingForm t={t} day="2026-12-09" onDone={() => {}} onCancel={() => {}} />)
    const save = screen.getByRole('button', { name: 'ثبت نوبت' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fill()
    expect(save.disabled).toBe(false)
  })

  it('an overlap asks first; «keep both» resends with allowOverlap', () => {
    const done = vi.fn()
    render(<BookingForm t={t} day="2026-12-09" onDone={done} onCancel={() => {}} />)
    fill()
    respond = (options) => options.onError?.(overlapError)
    fireEvent.click(screen.getByRole('button', { name: 'ثبت نوبت' }))
    expect(sent[0]).toMatchObject({ customerId: 'cus-1', serviceProductId: 'svc-1' })
    expect(sent[0]?.allowOverlap).toBeUndefined()
    expect(done).not.toHaveBeenCalled()

    respond = (options) => options.onSuccess?.()
    fireEvent.click(screen.getByRole('button', { name: 'هر دو بماند' }))
    expect(sent[1]?.allowOverlap).toBe(true)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('an end before the start is refused before anything is sent', () => {
    render(<BookingForm t={t} day="2026-12-09" onDone={() => {}} onCancel={() => {}} />)
    fill()
    const [, end] = screen.getAllByDisplayValue(/^\d\d:\d\d$/)
    fireEvent.change(end as HTMLInputElement, { target: { value: '09:00' } })
    expect(screen.getByText('پایان باید بعد از شروع باشد.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'ثبت نوبت' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(sent).toHaveLength(0)
  })

  it('a service with a usual length ends the booking at start + length; a typed end wins', () => {
    serviceLength = 90
    render(<BookingForm t={t} day="2026-12-09" onDone={() => {}} onCancel={() => {}} />)
    fill()
    const [start, end] = screen.getAllByDisplayValue(/^[0-9]{2}:[0-9]{2}$/) as HTMLInputElement[]
    expect(start?.value).toBe('10:00')
    expect(end?.value).toBe('11:30')
    expect(screen.getByText(/90/)).toBeTruthy()

    fireEvent.change(end as HTMLInputElement, { target: { value: '12:00' } })
    fireEvent.change(start as HTMLInputElement, { target: { value: '09:00' } })
    expect((screen.getAllByDisplayValue(/^[0-9]{2}:[0-9]{2}$/)[1] as HTMLInputElement).value).toBe(
      '12:00',
    )
  })

  it('a weekly group class with a link goes to the class route with every student', () => {
    const done = vi.fn()
    render(<BookingForm t={t} day="2026-12-09" onDone={done} onCancel={() => {}} />)
    fill()
    fireEvent.click(screen.getByRole('radio', { name: 'گروهی' }))
    fireEvent.click(screen.getAllByText('pick-customer')[1]!)
    fireEvent.change(screen.getByLabelText('لینک کلاس آنلاین (اختیاری)'), {
      target: { value: 'https://meet.example/x' },
    })
    fireEvent.change(screen.getByLabelText('تکرار هفتگی (تعداد هفته)'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'ثبت نوبت' }))
    expect(sent).toHaveLength(0)
    expect(sentClasses[0]).toMatchObject({
      classKind: 'group',
      customerIds: ['cus-1', 'cus-2'],
      repeatWeeks: 4,
      meetingUrl: 'https://meet.example/x',
    })
    expect(done).toHaveBeenCalled()
  })

  it('a non-http link blocks sending', () => {
    render(<BookingForm t={t} day="2026-12-09" onDone={() => {}} onCancel={() => {}} />)
    fill()
    fireEvent.change(screen.getByLabelText('لینک کلاس آنلاین (اختیاری)'), {
      target: { value: 'javascript:alert(1)' },
    })
    expect((screen.getByRole('button', { name: 'ثبت نوبت' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })
})
