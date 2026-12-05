'use client'

// ============================================
// One class's students, in the calendar's booking drawer (owner, 5 Dec 2026).
//
// Each student is marked present / absent / excused on their own. «present»
// makes the server issue that student's invoice once (ClassSessionService); a
// refused invoice (credit limit, no price) is shown — the attendance stands.
// A group class can take another student, within its capacity. An online class
// shows its link to join. Nothing is shown as saved before the server says so.
// ============================================

import { useState } from 'react'
import {
  apiErrorCode,
  apiErrorMessage,
  useAddClassParticipant,
  useClassParticipants,
  useMarkClassAttendance,
  type ClassParticipantRecord,
} from '@hisabche/api'

import { CustomerPicker } from '../customer-picker'
import { cn } from '../../../lib/utils'

type Translate = (key: string, fallback?: string) => string

export interface ClassAttendancePanelProps {
  t: Translate
  appointmentId: string
}

const MARKS = ['present', 'absent', 'excused'] as const

export function ClassAttendancePanel({ t, appointmentId }: ClassAttendancePanelProps) {
  const query = useClassParticipants(appointmentId)
  const mark = useMarkClassAttendance(appointmentId)
  const add = useAddClassParticipant(appointmentId)
  const [notice, setNotice] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)

  if (query.isLoading) {
    return (
      <p className="text-xs text-[hsl(var(--fg-secondary))]">
        {t('classes.loading', 'در حال خواندن شاگردان…')}
      </p>
    )
  }
  if (query.isError || !query.data) {
    const migration = apiErrorCode(query.error) === 'CLASS_SESSIONS_MIGRATION_REQUIRED'
    return (
      <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
        {migration
          ? t('classes.migrationRequired', 'حضور و غیاب هنوز روی پایگاه داده فعال نشده است.')
          : t('classes.loadFailed', 'فهرست شاگردان خوانده نشد.')}
      </p>
    )
  }

  const { participants, session } = query.data

  const onMark = (participant: ClassParticipantRecord, attendance: (typeof MARKS)[number]) => {
    setNotice(null)
    mark.mutate(
      { customerId: participant.customerId, attendance },
      {
        onSuccess: (result) => {
          if (result.invoiceRefusal) {
            setNotice({
              tone: 'error',
              text:
                result.invoiceRefusal === 'CLASS_SERVICE_HAS_NO_PRICE'
                  ? t('classes.noPrice', 'حضور ثبت شد؛ این خدمت قیمت ندارد، پس فاکتوری صادر نشد.')
                  : t('classes.invoiceRefused', 'حضور ثبت شد، ولی فاکتور صادر نشد: ') +
                    result.invoiceRefusal,
            })
            return
          }
          setNotice({
            tone: 'ok',
            text: result.invoiceId
              ? t('classes.markedInvoiced', 'حضور ثبت شد و فاکتور صادر شد.')
              : t('classes.marked', 'ثبت شد.'),
          })
        },
        onError: (cause) =>
          setNotice({
            tone: 'error',
            text: apiErrorMessage(cause, t('classes.markFailed', 'حضور و غیاب ثبت نشد.')),
          }),
      },
    )
  }

  return (
    <section
      data-guide="class-attendance"
      aria-label={t('classes.title', 'شاگردان و حضور و غیاب')}
      className="flex flex-col gap-2 rounded-md border border-[hsl(var(--border-default))] p-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-[hsl(var(--fg-primary))]">
          {t('classes.title', 'شاگردان و حضور و غیاب')}
          {session.classKind === 'group'
            ? ` · ${t('booking.classGroup', 'گروهی')}`
            : session.classKind === 'private'
              ? ` · ${t('booking.classPrivate', 'خصوصی')}`
              : ''}
        </h4>
        {session.meetingUrl ? (
          <a
            href={session.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] inline-flex items-center rounded-md bg-[hsl(var(--color-primary))] px-3 text-xs font-medium text-[hsl(var(--color-primary-fg))]"
          >
            {t('classes.join', 'ورود به کلاس آنلاین')}
          </a>
        ) : null}
      </div>

      <ul className="flex flex-col gap-1">
        {participants.map((participant) => (
          <li
            key={participant.customerId}
            className="flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="min-w-0 truncate text-[hsl(var(--fg-primary))]">
              {participant.customerName || t('classes.unnamed', 'بدون نام')}
              {participant.invoiceId ? (
                <span className="ms-2 text-[hsl(var(--color-success))]">
                  {t('classes.invoiced', 'فاکتور شد')}
                </span>
              ) : null}
            </span>
            <div className="flex gap-1" role="group" aria-label={participant.customerName}>
              {MARKS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={participant.attendance === value}
                  disabled={mark.isPending}
                  onClick={() => onMark(participant, value)}
                  className={cn(
                    'min-h-[36px] rounded-md border px-2 disabled:opacity-50',
                    participant.attendance === value
                      ? 'border-[hsl(var(--color-primary))] bg-[hsl(var(--color-primary)/0.12)] text-[hsl(var(--fg-primary))]'
                      : 'border-[hsl(var(--border-default))] text-[hsl(var(--fg-secondary))]',
                  )}
                >
                  {value === 'present'
                    ? t('classes.present', 'حاضر')
                    : value === 'absent'
                      ? t('classes.absent', 'غایب')
                      : t('classes.excused', 'موجه')}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {session.classKind === 'group' ? (
        <div className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
          <span>
            {t('classes.addStudent', 'افزودن شاگرد')}
            {session.capacity !== null ? ` (${participants.length}/${session.capacity})` : ''}
          </span>
          <CustomerPicker
            value={null}
            disabled={add.isPending}
            onChange={(picked) => {
              if (!picked) return
              setNotice(null)
              add.mutate(picked.id, {
                onError: (cause) =>
                  setNotice({
                    tone: 'error',
                    text: apiErrorMessage(cause, t('classes.addFailed', 'شاگرد اضافه نشد.')),
                  }),
              })
            }}
          />
        </div>
      ) : null}

      {notice ? (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'text-xs',
            notice.tone === 'error'
              ? 'text-[hsl(var(--color-destructive))]'
              : 'text-[hsl(var(--color-success))]',
          )}
        >
          {notice.text}
        </p>
      ) : null}
    </section>
  )
}
