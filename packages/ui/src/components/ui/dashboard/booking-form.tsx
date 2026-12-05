// packages/ui/src/components/ui/dashboard/booking-form.tsx
'use client'

// ============================================
// Register a class / session from the calendar (owner, 5 Dec 2026).
//
// ⚠️ ONE BOOKING CORE. A class (teacher) and a session (translator) are
// appointments: customer = student/client, service = the class/session type.
// This form posts to the same /appointments route as every booking surface.
//
// ⚠️ AN OVERLAP IS A QUESTION, NOT A WALL. The server answers a solo clash with
// 409 SCHEDULE_OVERLAP. The person sees it and may keep both knowingly (a
// group class); only then is `allowOverlap` sent. Nothing is shown as saved
// before the server says so.
// ============================================

import { useState } from 'react'
import { apiErrorCode, apiErrorMessage, useCreateAppointment } from '@hisabche/api'

import { CustomerPicker } from '../customer-picker'
import { ProductPicker } from '../product-picker'
import { JalaliDatePicker } from '../jalali-datepicker'
import { cn } from '../../../lib/utils'

type Translate = (key: string, fallback?: string) => string

export interface BookingFormProps {
  t: Translate
  /** ISO day (YYYY-MM-DD) the form opens on — the day the person picked. */
  day: string
  onDone: () => void
  onCancel: () => void
}

const FIELD =
  'min-h-[40px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-sm text-[hsl(var(--fg-primary))]'

export function BookingForm({ t, day: initialDay, onDone, onCancel }: BookingFormProps) {
  const create = useCreateAppointment()
  const [customer, setCustomer] = useState<{ id: string; name: string; phone: string } | null>(null)
  const [service, setService] = useState<{
    id: string
    name: string
    sellPrice: number
    unit: string
  } | null>(null)
  const [day, setDay] = useState(initialDay)
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('11:00')
  const [notes, setNotes] = useState('')
  const [overlap, setOverlap] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const startsAt = new Date(`${day}T${startTime}:00`)
  const endsAt = new Date(`${day}T${endTime}:00`)
  const windowValid = endsAt.getTime() > startsAt.getTime()
  const ready = customer !== null && service !== null && windowValid && !create.isPending

  const submit = (allowOverlap: boolean) => {
    if (!customer || !service || !windowValid) return
    setError(null)
    create.mutate(
      {
        customerId: customer.id,
        serviceProductId: service.id,
        startTime: startsAt.toISOString(),
        endTime: endsAt.toISOString(),
        notes: notes.trim().length > 0 ? notes.trim() : undefined,
        allowOverlap: allowOverlap ? true : undefined,
      },
      {
        onSuccess: () => {
          setOverlap(false)
          onDone()
        },
        onError: (cause) => {
          if (apiErrorCode(cause) === 'SCHEDULE_OVERLAP') {
            setOverlap(true)
            return
          }
          setOverlap(false)
          setError(apiErrorMessage(cause, t('booking.saveFailed', 'نوبت ثبت نشد')))
        },
      },
    )
  }

  return (
    <form
      data-guide="calendar-booking-form"
      aria-label={t('booking.title', 'ثبت کلاس یا جلسه')}
      onSubmit={(event) => {
        event.preventDefault()
        submit(false)
      }}
      className="flex flex-col gap-2 rounded-lg border border-[hsl(var(--color-primary)/0.45)] bg-[hsl(var(--color-primary)/0.04)] p-3"
    >
      <h3 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
        {t('booking.title', 'ثبت کلاس یا جلسه')}
      </h3>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
          {t('booking.customer', 'شاگرد / مشتری')}
          <CustomerPicker value={customer} onChange={setCustomer} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
          {t('booking.service', 'کلاس / خدمت')}
          <ProductPicker value={service} onChange={setService} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
          {t('opsCalendar.fieldDate', 'تاریخ')}
          <JalaliDatePicker value={day} onChange={setDay} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
            {t('opsCalendar.startsAt', 'شروع')}
            <input
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              className={FIELD}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
            {t('opsCalendar.endsAt', 'پایان')}
            <input
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              aria-invalid={!windowValid}
              className={cn(FIELD, !windowValid && 'border-[hsl(var(--color-destructive))]')}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))] sm:col-span-2">
          {t('booking.notes', 'یادداشت')}
          <input
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={1000}
            className={FIELD}
          />
        </label>
      </div>

      {!windowValid ? (
        <p className="text-xs text-[hsl(var(--color-destructive))]">
          {t('booking.endAfterStart', 'پایان باید بعد از شروع باشد.')}
        </p>
      ) : null}

      {overlap ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-md border border-[hsl(var(--color-warning)/0.6)] bg-[hsl(var(--color-warning)/0.08)] p-2 text-xs text-[hsl(var(--fg-primary))]"
        >
          <p>
            {t(
              'booking.overlapWarning',
              'در این ساعت نوبت دیگری دارید. اگر کلاس گروهی است، هر دو را نگه دارید؛ وگرنه ساعت را عوض کنید.',
            )}
          </p>
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={create.isPending}
            className="min-h-[40px] self-start rounded-md border border-[hsl(var(--color-warning)/0.6)] px-3 font-medium text-[hsl(var(--color-warning))] disabled:opacity-50"
          >
            {t('booking.keepBoth', 'هر دو بماند')}
          </button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={!ready}
          className="min-h-[40px] rounded-md bg-[hsl(var(--color-primary))] px-4 text-sm font-medium text-[hsl(var(--color-primary-fg))] disabled:opacity-50"
        >
          {create.isPending ? t('booking.saving', 'در حال ثبت…') : t('booking.save', 'ثبت نوبت')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[40px] rounded-md border border-[hsl(var(--border-default))] px-4 text-sm text-[hsl(var(--fg-primary))]"
        >
          {t('booking.cancel', 'انصراف')}
        </button>
      </div>
    </form>
  )
}
