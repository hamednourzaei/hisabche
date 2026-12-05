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
import {
  apiErrorCode,
  apiErrorMessage,
  useCreateAppointment,
  useCreateClassSessions,
  useProduct,
} from '@hisabche/api'
import { CLASS_MAX_WEEKS, type ClassKind } from '@hisabche/validation'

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

/** HH:MM + minutes on the same day; null when it would pass midnight (then the person sets the end). */
function addMinutes(time: string, minutes: number): string | null {
  const [hours, mins] = time.split(':').map(Number)
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null
  const total = (hours as number) * 60 + (mins as number) + minutes
  if (total >= 24 * 60) return null
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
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
  // The service's usual length (5 Dec 2026) sets the end — until the person
  // types an end of their own, which then wins.
  const [endTouched, setEndTouched] = useState(false)
  const serviceDetail = useProduct(service?.id)
  const usualLength =
    typeof (serviceDetail.data as { sessionDurationMin?: unknown } | undefined)
      ?.sessionDurationMin === 'number'
      ? (serviceDetail.data as { sessionDurationMin: number }).sessionDurationMin
      : null
  const derivedEnd = !endTouched && usualLength !== null ? addMinutes(startTime, usualLength) : null
  const effectiveEnd = derivedEnd ?? endTime
  const [notes, setNotes] = useState('')
  const [overlap, setOverlap] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A class (owner, 5 Dec 2026): private or group, online link, weekly series.
  const createClass = useCreateClassSessions()
  const [classKind, setClassKind] = useState<ClassKind>('private')
  const [others, setOthers] = useState<Array<{ id: string; name: string }>>([])
  const [meetingUrl, setMeetingUrl] = useState('')
  const [repeatWeeks, setRepeatWeeks] = useState('1')

  const startsAt = new Date(`${day}T${startTime}:00`)
  const endsAt = new Date(`${day}T${effectiveEnd}:00`)
  const windowValid = endsAt.getTime() > startsAt.getTime()
  const trimmedUrl = meetingUrl.trim()
  const urlValid = trimmedUrl.length === 0 || /^https?:\/\/\S+$/i.test(trimmedUrl)
  const weeks = Number(repeatWeeks)
  const weeksValid = Number.isInteger(weeks) && weeks >= 1 && weeks <= CLASS_MAX_WEEKS
  const pending = create.isPending || createClass.isPending
  const ready =
    customer !== null && service !== null && windowValid && urlValid && weeksValid && !pending
  // The plain booking route stays the path for a one-off private session, so
  // that works before docs/class-sessions-01-migration.sql has run.
  const asClass = classKind === 'group' || weeks > 1 || trimmedUrl.length > 0

  const onFailure = (cause: unknown) => {
    if (apiErrorCode(cause) === 'SCHEDULE_OVERLAP') {
      setOverlap(true)
      return
    }
    setOverlap(false)
    setError(apiErrorMessage(cause, t('booking.saveFailed', 'نوبت ثبت نشد')))
  }

  const submit = (allowOverlap: boolean) => {
    if (!customer || !service || !windowValid || !urlValid || !weeksValid) return
    setError(null)
    if (asClass) {
      createClass.mutate(
        {
          classKind,
          customerIds: [customer.id, ...(classKind === 'group' ? others.map((o) => o.id) : [])],
          serviceProductId: service.id,
          startTime: startsAt.toISOString(),
          endTime: endsAt.toISOString(),
          repeatWeeks: weeks,
          meetingUrl: trimmedUrl.length > 0 ? trimmedUrl : undefined,
          notes: notes.trim().length > 0 ? notes.trim() : undefined,
          allowOverlap: allowOverlap ? true : undefined,
        },
        {
          onSuccess: () => {
            setOverlap(false)
            onDone()
          },
          onError: onFailure,
        },
      )
      return
    }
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
        onError: onFailure,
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
              value={effectiveEnd}
              onChange={(event) => {
                setEndTouched(true)
                setEndTime(event.target.value)
              }}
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
        <fieldset className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))] sm:col-span-2">
          <legend>{t('booking.classKind', 'نوع کلاس')}</legend>
          <div className="flex gap-2" role="radiogroup">
            {(['private', 'group'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={classKind === kind}
                onClick={() => setClassKind(kind)}
                className={cn(
                  'min-h-[40px] rounded-md border px-3 text-sm',
                  classKind === kind
                    ? 'border-[hsl(var(--color-primary))] bg-[hsl(var(--color-primary)/0.1)] text-[hsl(var(--fg-primary))]'
                    : 'border-[hsl(var(--border-default))] text-[hsl(var(--fg-secondary))]',
                )}
              >
                {kind === 'private'
                  ? t('booking.classPrivate', 'خصوصی')
                  : t('booking.classGroup', 'گروهی')}
              </button>
            ))}
          </div>
        </fieldset>
        {classKind === 'group' ? (
          <div className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))] sm:col-span-2">
            <span>{t('booking.otherStudents', 'شاگردان دیگر این کلاس')}</span>
            <CustomerPicker
              value={null}
              onChange={(picked) => {
                if (!picked || picked.id === customer?.id) return
                setOthers((list) =>
                  list.some((o) => o.id === picked.id)
                    ? list
                    : [...list, { id: picked.id, name: picked.name }],
                )
              }}
            />
            {others.length > 0 ? (
              <ul className="flex flex-wrap gap-1">
                {others.map((other) => (
                  <li key={other.id}>
                    <button
                      type="button"
                      onClick={() => setOthers((list) => list.filter((o) => o.id !== other.id))}
                      aria-label={t('booking.removeStudent', 'حذف از کلاس') + ' ' + other.name}
                      className="min-h-[32px] rounded-full border border-[hsl(var(--border-default))] px-3 text-xs text-[hsl(var(--fg-primary))]"
                    >
                      {other.name} ×
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
          {t('booking.meetingUrl', 'لینک کلاس آنلاین (اختیاری)')}
          <input
            value={meetingUrl}
            onChange={(event) => setMeetingUrl(event.target.value)}
            inputMode="url"
            dir="ltr"
            placeholder="https://"
            maxLength={500}
            aria-invalid={!urlValid}
            className={cn(FIELD, !urlValid && 'border-[hsl(var(--color-destructive))]')}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
          {t('booking.repeatWeeks', 'تکرار هفتگی (تعداد هفته)')}
          <input
            type="number"
            min={1}
            max={CLASS_MAX_WEEKS}
            value={repeatWeeks}
            onChange={(event) => setRepeatWeeks(event.target.value)}
            aria-invalid={!weeksValid}
            className={cn(FIELD, !weeksValid && 'border-[hsl(var(--color-destructive))]')}
          />
        </label>
      </div>
      {!urlValid ? (
        <p className="text-xs text-[hsl(var(--color-destructive))]">
          {t('booking.meetingUrlInvalid', 'لینک باید با https:// یا http:// شروع شود.')}
        </p>
      ) : null}

      {usualLength !== null ? (
        <p className="text-xs text-[hsl(var(--fg-secondary))]">
          {t('booking.usualLength', 'مدت معمول این خدمت: {minutes} دقیقه').replace(
            '{minutes}',
            String(usualLength),
          )}
        </p>
      ) : null}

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
            disabled={pending}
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
          {pending ? t('booking.saving', 'در حال ثبت…') : t('booking.save', 'ثبت نوبت')}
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
