// packages/ui/src/components/ui/dashboard/operational-calendar-panel.tsx
'use client'

// ============================================
// Wave C — the operational calendar, as a VIEW of the dashboard.
//
// ⚠️ NO NEW SURFACE. It is the third option of the switch that already sits in
// the sales-chart card (chart | funnel | schedule), so it inherits the page
// header, the date range and the permission of the dashboard.
//
// ⚠️ IT DOES NOT FETCH. `items` arrive merged from one endpoint: the server
// already put the appointments and deliveries on the same axis. A second fetch
// here would let the panel show a calendar the API did not produce.
//
// ⚠️ EMPTY IS A SENTENCE, NOT A GRID OF ZEROS. An empty month says there is
// nothing scheduled; a failed read says it could not be read. They never look
// alike.
// ============================================

import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'

import {
  OPERATIONAL_EVENT_TYPES,
  type CalendarItem,
  type OperationalEventType,
  type RescheduleOperationalEventInput,
  type UpdateOperationalEventInput,
} from '@hisabche/validation'
import { toIsoDay } from '@hisabche/formatting'

import { SegmentedControl } from '../segmented-control'
import { cn } from '../../../lib/utils'

export type CalendarPanelView = 'month' | 'week' | 'agenda'

export interface NewCalendarEventInput {
  eventType: OperationalEventType
  title: string
  startsAt: string
  endsAt: string
  allDay: boolean
}

export interface OperationalCalendarPanelProps {
  t: (key: string, fallback?: string) => string
  items: CalendarItem[]
  isLoading: boolean
  isError: boolean
  truncated: boolean
  canManage: boolean
  /** The window the items were read for. Navigation stops at its edges. */
  range?: { from: string; to: string } | undefined
  isCreating?: boolean | undefined
  onCreateEvent?: ((input: NewCalendarEventInput) => void) | undefined
  onUpdateEvent?: ((input: { id: string } & UpdateOperationalEventInput) => void) | undefined
  onRescheduleEvent?:
    ((input: { id: string } & RescheduleOperationalEventInput) => void) | undefined
  onCancelEvent?: ((id: string) => void) | undefined
  onArchiveEvent?: ((id: string) => void) | undefined
  onSelect?: ((item: CalendarItem) => void) | undefined
}

const KIND_KEY: Record<CalendarItem['kind'], string> = {
  event: 'opsCalendar.kind.event',
  appointment: 'opsCalendar.kind.appointment',
  delivery_note: 'opsCalendar.kind.deliveryNote',
  courier_delivery: 'opsCalendar.kind.courierDelivery',
  freight_trip: 'opsCalendar.kind.freightTrip',
}

function dayKeyOf(item: CalendarItem): string {
  return item.startsAt.slice(0, 10)
}

function startOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

function isoDay(date: Date): string {
  return toIsoDay(date)
}

/** Monday-first week, because the product's week starts on Saturday in Dari. */
function startOfWeek(date: Date): Date {
  const copy = startOfDay(date)
  // 6 = Saturday: the Afghan week begins there.
  const offset = (copy.getDay() + 1) % 7
  return addDays(copy, -offset)
}

function monthGrid(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const start = startOfWeek(first)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

const WEEKDAY_KEYS = [
  'opsCalendar.weekday.sat',
  'opsCalendar.weekday.sun',
  'opsCalendar.weekday.mon',
  'opsCalendar.weekday.tue',
  'opsCalendar.weekday.wed',
  'opsCalendar.weekday.thu',
  'opsCalendar.weekday.fri',
]

const TYPE_KEY: Record<OperationalEventType, string> = {
  team_meeting: 'opsCalendar.type.teamMeeting',
  stock_count: 'opsCalendar.type.stockCount',
  audit: 'opsCalendar.type.audit',
  closure: 'opsCalendar.type.closure',
  maintenance: 'opsCalendar.type.maintenance',
  training: 'opsCalendar.type.training',
  handover: 'opsCalendar.type.handover',
  other: 'opsCalendar.type.other',
}

export function OperationalCalendarPanel({
  t,
  items,
  isLoading,
  isError,
  truncated,
  canManage,
  range,
  isCreating = false,
  onCreateEvent,
  onUpdateEvent,
  onRescheduleEvent,
  onCancelEvent,
  onArchiveEvent,
  onSelect,
}: OperationalCalendarPanelProps) {
  const [view, setView] = useState<CalendarPanelView>('month')
  const [anchor, setAnchor] = useState<Date>(() => startOfDay(new Date()))
  const [formOpen, setFormOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [eventType, setEventType] = useState<OperationalEventType>('team_meeting')
  const [day, setDay] = useState(() => isoDay(new Date()))
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [allDay, setAllDay] = useState(false)
  const [editing, setEditing] = useState<{
    id: string
    title: string
    day: string
    startTime: string
    endTime: string
    allDay: boolean
  } | null>(null)

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const item of items) {
      const key = dayKeyOf(item)
      const list = map.get(key)
      if (list) list.push(item)
      else map.set(key, [item])
    }
    return map
  }, [items])

  const days = useMemo(() => {
    if (view === 'week') {
      const start = startOfWeek(anchor)
      return Array.from({ length: 7 }, (_, index) => addDays(start, index))
    }
    return monthGrid(anchor)
  }, [anchor, view])

  const step = view === 'week' ? 7 : 30
  // The arrows stop at the window the items were actually read for. Showing an
  // empty month that was never fetched would be the same lie as «no data».
  const edgeBack = range ? range.from.slice(0, 10) : ''
  const edgeForward = range ? range.to.slice(0, 10) : ''
  const canMoveBack = edgeBack === '' || isoDay(days[0]!) > edgeBack
  const canMoveForward = edgeForward === '' || isoDay(days[days.length - 1]!) < edgeForward
  const move = (direction: -1 | 1) => {
    if (direction < 0 && !canMoveBack) return
    if (direction > 0 && !canMoveForward) return
    setAnchor((current) => addDays(current, direction * step))
  }

  const agenda = useMemo(() => {
    const keys = [...byDay.keys()].sort()
    return keys.map((key) => ({ key, items: byDay.get(key) ?? [] }))
  }, [byDay])

  const submit = () => {
    if (!onCreateEvent) return
    const trimmed = title.trim()
    if (trimmed.length === 0) return
    const startsAt = allDay
      ? new Date(`${day}T00:00:00`).toISOString()
      : new Date(`${day}T${startTime}:00`).toISOString()
    const endsAt = allDay
      ? new Date(`${day}T23:59:00`).toISOString()
      : new Date(`${day}T${endTime}:00`).toISOString()
    onCreateEvent({ eventType, title: trimmed, startsAt, endsAt, allDay })
    setTitle('')
    setFormOpen(false)
  }

  const openActions = (item: CalendarItem) => {
    onSelect?.(item)
    if (!item.editable || !canManage) return
    setEditing({
      id: item.id,
      title: item.title,
      day: item.allDay ? item.startsAt.slice(0, 10) : toIsoDay(new Date(item.startsAt)),
      startTime: item.allDay ? '09:00' : new Date(item.startsAt).toTimeString().slice(0, 5),
      endTime:
        item.endsAt && !item.allDay
          ? new Date(item.endsAt).toTimeString().slice(0, 5)
          : item.allDay
            ? '10:00'
            : new Date(item.startsAt).toTimeString().slice(0, 5),
      allDay: item.allDay,
    })
  }

  const isoFrom = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString()

  const renderItem = (item: CalendarItem) => (
    <button
      key={`${item.kind}:${item.id}`}
      type="button"
      onClick={() => openActions(item)}
      className={cn(
        'w-full rounded-md px-1.5 py-1 text-start text-[11px] leading-tight',
        'border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))]',
        'hover:border-[hsl(var(--color-primary)/0.5)] focus-visible:outline-none',
        'focus-visible:ring-2 focus-visible:ring-[hsl(var(--color-primary)/0.4)]',
        item.status === 'cancelled' && 'line-through opacity-60',
      )}
      title={item.title}
    >
      <span className="flex items-center gap-1">
        {item.allDay ? (
          <CalendarDays className="size-3 shrink-0" aria-hidden="true" />
        ) : (
          <Clock className="size-3 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">
          {item.kind === 'event' ? item.title : t(KIND_KEY[item.kind], item.kind)}
        </span>
      </span>
    </button>
  )

  return (
    <div className="flex min-h-[175px] flex-col gap-2" data-guide="dashboard-calendar">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl<CalendarPanelView>
          label={t('opsCalendar.viewSwitch', 'نمای تقویم')}
          value={view}
          onChange={setView}
          options={[
            { value: 'month', label: t('opsCalendar.viewMonth', 'ماه') },
            { value: 'week', label: t('opsCalendar.viewWeek', 'هفته') },
            { value: 'agenda', label: t('opsCalendar.viewAgenda', 'فهرست') },
          ]}
        />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => move(-1)}
            disabled={!canMoveBack}
            aria-label={t('opsCalendar.previous', 'قبلی')}
            className="inline-flex size-8 items-center justify-center rounded-md border border-[hsl(var(--border-default))] text-[hsl(var(--fg-secondary))] hover:text-[hsl(var(--fg-primary))] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </button>
          <span className="min-w-[92px] text-center text-xs font-medium text-[hsl(var(--fg-primary))]">
            {anchor.toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}
          </span>
          <button
            type="button"
            onClick={() => move(1)}
            disabled={!canMoveForward}
            aria-label={t('opsCalendar.next', 'بعدی')}
            className="inline-flex size-8 items-center justify-center rounded-md border border-[hsl(var(--border-default))] text-[hsl(var(--fg-secondary))] hover:text-[hsl(var(--fg-primary))] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          </button>
          {canManage && onCreateEvent ? (
            <button
              type="button"
              onClick={() => setFormOpen((open) => !open)}
              aria-expanded={formOpen}
              className="ms-1 inline-flex min-h-[32px] items-center gap-1 rounded-md bg-[hsl(var(--color-primary))] px-2 text-xs font-medium text-[hsl(var(--color-primary-fg))]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {t('opsCalendar.newEvent', 'رویداد جدید')}
            </button>
          ) : null}
        </div>
      </div>

      {formOpen ? (
        <div className="rounded-lg border border-[hsl(var(--border-default))] p-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
              {t('opsCalendar.fieldTitle', 'عنوان')}
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs text-[hsl(var(--fg-primary))]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
              {t('opsCalendar.fieldDate', 'تاریخ')}
              <input
                type="date"
                value={day}
                onChange={(event) => setDay(event.target.value)}
                className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs text-[hsl(var(--fg-primary))]"
              />
            </label>
          </div>

          <div
            className="mt-2 flex flex-wrap gap-1"
            role="group"
            aria-label={t('opsCalendar.fieldType', 'نوع')}
          >
            {OPERATIONAL_EVENT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={eventType === type}
                onClick={() => setEventType(type)}
                className={cn(
                  'rounded-md border px-2 py-1 text-[11px]',
                  eventType === type
                    ? 'border-[hsl(var(--color-primary))] bg-[hsl(var(--color-primary)/0.12)] text-[hsl(var(--color-primary))]'
                    : 'border-[hsl(var(--border-default))] text-[hsl(var(--fg-secondary))]',
                )}
              >
                {t(TYPE_KEY[type], type)}
              </button>
            ))}
          </div>

          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="flex items-center gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(event) => setAllDay(event.target.checked)}
              />
              {t('opsCalendar.allDay', 'تمام روز')}
            </label>
            {allDay ? null : (
              <>
                <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
                  {t('opsCalendar.startsAt', 'شروع')}
                  <input
                    type="time"
                    value={startTime}
                    onChange={(event) => setStartTime(event.target.value)}
                    className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
                  {t('opsCalendar.endsAt', 'پایان')}
                  <input
                    type="time"
                    value={endTime}
                    onChange={(event) => setEndTime(event.target.value)}
                    className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs"
                  />
                </label>
              </>
            )}
            <button
              type="button"
              onClick={submit}
              disabled={isCreating || title.trim().length === 0}
              className="min-h-[36px] rounded-md bg-[hsl(var(--color-primary))] px-3 text-xs font-medium text-[hsl(var(--color-primary-fg))] disabled:opacity-50"
            >
              {t('opsCalendar.save', 'ذخیره')}
            </button>
          </div>
        </div>
      ) : null}

      {editing ? (
        <div
          data-guide="calendar-event-actions"
          className="rounded-lg border border-[hsl(var(--color-primary)/0.45)] bg-[hsl(var(--color-primary)/0.06)] p-2"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[hsl(var(--fg-primary))]">
              {t('opsCalendar.eventActions', 'اقدام‌های رویداد')}
            </span>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label={t('opsCalendar.closeActions', 'بستن')}
              className="inline-flex size-7 items-center justify-center rounded-md border border-[hsl(var(--border-default))] text-xs text-[hsl(var(--fg-secondary))]"
            >
              ×
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
              {t('opsCalendar.fieldTitle', 'عنوان')}
              <input
                value={editing.title}
                onChange={(event) =>
                  setEditing((current) =>
                    current ? { ...current, title: event.target.value } : current,
                  )
                }
                maxLength={200}
                className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs text-[hsl(var(--fg-primary))]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
              {t('opsCalendar.fieldDate', 'تاریخ')}
              <input
                type="date"
                value={editing.day}
                onChange={(event) =>
                  setEditing((current) =>
                    current ? { ...current, day: event.target.value } : current,
                  )
                }
                className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs text-[hsl(var(--fg-primary))]"
              />
            </label>
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            {editing.allDay ? null : (
              <>
                <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
                  {t('opsCalendar.startsAt', 'شروع')}
                  <input
                    type="time"
                    value={editing.startTime}
                    onChange={(event) =>
                      setEditing((current) =>
                        current ? { ...current, startTime: event.target.value } : current,
                      )
                    }
                    className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-[hsl(var(--fg-secondary))]">
                  {t('opsCalendar.endsAt', 'پایان')}
                  <input
                    type="time"
                    value={editing.endTime}
                    onChange={(event) =>
                      setEditing((current) =>
                        current ? { ...current, endTime: event.target.value } : current,
                      )
                    }
                    className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-xs"
                  />
                </label>
              </>
            )}
            {onUpdateEvent ? (
              <button
                type="button"
                onClick={() => {
                  const nextTitle = editing.title.trim()
                  if (nextTitle.length === 0) return
                  onUpdateEvent({ id: editing.id, title: nextTitle })
                  setEditing(null)
                }}
                className="min-h-[36px] rounded-md bg-[hsl(var(--color-primary))] px-3 text-xs font-medium text-[hsl(var(--color-primary-fg))] disabled:opacity-50"
                disabled={editing.title.trim().length === 0}
              >
                {t('opsCalendar.save', 'ذخیره')}
              </button>
            ) : null}
            {onRescheduleEvent ? (
              <button
                type="button"
                onClick={() => {
                  onRescheduleEvent({
                    id: editing.id,
                    startsAt: editing.allDay
                      ? `${editing.day}T00:00:00`
                      : isoFrom(editing.day, editing.startTime),
                    endsAt: editing.allDay
                      ? `${editing.day}T23:59:00`
                      : isoFrom(editing.day, editing.endTime),
                  })
                  setEditing(null)
                }}
                className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] px-3 text-xs font-medium text-[hsl(var(--fg-primary))]"
              >
                {t('opsCalendar.reschedule', 'زمان‌بندی دوباره')}
              </button>
            ) : null}
            {onCancelEvent ? (
              <button
                type="button"
                onClick={() => {
                  onCancelEvent(editing.id)
                  setEditing(null)
                }}
                className="min-h-[36px] rounded-md border border-[hsl(var(--color-warning)/0.6)] px-3 text-xs font-medium text-[hsl(var(--color-warning))]"
              >
                {t('opsCalendar.cancelEvent', 'لغو رویداد')}
              </button>
            ) : null}
            {onArchiveEvent ? (
              <button
                type="button"
                onClick={() => {
                  onArchiveEvent(editing.id)
                  setEditing(null)
                }}
                className="min-h-[36px] rounded-md border border-[hsl(var(--color-destructive)/0.6)] px-3 text-xs font-medium text-[hsl(var(--color-destructive))]"
              >
                {t('opsCalendar.archiveEvent', 'بایگانی')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {isError ? (
        <p
          role="alert"
          className="rounded-lg border border-[hsl(var(--color-destructive)/0.4)] px-3 py-2 text-xs text-[hsl(var(--color-destructive))]"
        >
          {t('opsCalendar.loadFailed', 'تقویم خوانده نشد. این یعنی «هیچ رویدادی نیست» نیست.')}
        </p>
      ) : isLoading ? (
        <div className="grid flex-1 grid-cols-7 gap-1" aria-busy="true">
          {Array.from({ length: 14 }, (_, index) => (
            <div
              key={index}
              className="h-10 animate-pulse rounded-md bg-[hsl(var(--surface-muted))] motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[hsl(var(--border-default))] px-3 py-6 text-center text-xs text-[hsl(var(--fg-secondary))]">
          {t('opsCalendar.empty', 'در این بازه چیزی برنامه‌ریزی نشده است.')}
        </p>
      ) : view === 'agenda' ? (
        <ol className="flex flex-1 flex-col gap-2 overflow-auto">
          {agenda.map((group) => (
            <li key={group.key}>
              <p className="mb-1 text-[11px] font-semibold text-[hsl(var(--fg-secondary))]">
                {group.key}
              </p>
              <div className="flex flex-col gap-1">{group.items.map(renderItem)}</div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="flex-1 overflow-x-auto">
          <div className="grid min-w-[420px] grid-cols-7 gap-1">
            {WEEKDAY_KEYS.map((key) => (
              <p
                key={key}
                className="pb-1 text-center text-[10px] font-medium text-[hsl(var(--fg-tertiary))]"
              >
                {t(key, key)}
              </p>
            ))}
            {days.map((cell) => {
              const key = isoDay(cell)
              const list = byDay.get(key) ?? []
              const inMonth = view === 'week' || cell.getMonth() === anchor.getMonth()
              return (
                <div
                  key={key}
                  className={cn(
                    'flex min-h-[64px] flex-col gap-1 rounded-md border border-[hsl(var(--border-default)/0.6)] p-1',
                    !inMonth && 'opacity-45',
                    key === isoDay(startOfDay(new Date())) &&
                      'border-[hsl(var(--color-primary)/0.6)]',
                  )}
                >
                  <span className="text-[10px] text-[hsl(var(--fg-tertiary))]">
                    {cell.getDate()}
                  </span>
                  {list.slice(0, 2).map(renderItem)}
                  {list.length > 2 ? (
                    <span className="text-[10px] text-[hsl(var(--fg-secondary))]">
                      {t('opsCalendar.moreItems', '+{count}').replace(
                        '{count}',
                        String(list.length - 2),
                      )}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {truncated ? (
        <p className="text-[11px] text-[hsl(var(--color-warning))]">
          {t('opsCalendar.truncated', 'بازه بزرگ‌تر از آن است که کامل نمایش داده شود.')}
        </p>
      ) : null}
    </div>
  )
}
