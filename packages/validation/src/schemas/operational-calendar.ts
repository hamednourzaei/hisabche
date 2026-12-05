// ============================================
// packages/validation/src/schemas/operational-calendar.ts
//
// Wave C — the operational calendar (cross-cutting core C5).
//
// ONE time axis, MANY owners. The calendar does not own a booking: `appointments`
// does. It does not own a delivery: `delivery_notes` / `courier_deliveries` /
// `freight_trips` do. It owns only what has no other home — a meeting, a stock
// count, an audit, a closure, maintenance, training, a handover — and it
// PROJECTS the rest into one list, read-only, with the source's own id.
//
// The merge is a pure function so the same rule is used by the backend and can
// be tested without a database. Sorting, window filtering and de-duplication
// live here and nowhere else; a second copy of this logic in a component is how
// two screens start disagreeing about what is «this week».
// ============================================

import { z } from 'zod'

export const OPERATIONAL_EVENT_TYPES = [
  'team_meeting',
  'stock_count',
  'audit',
  'closure',
  'maintenance',
  'training',
  'handover',
  'other',
] as const

export type OperationalEventType = (typeof OPERATIONAL_EVENT_TYPES)[number]

export const OPERATIONAL_EVENT_STATUSES = ['scheduled', 'done', 'cancelled'] as const
export type OperationalEventStatus = (typeof OPERATIONAL_EVENT_STATUSES)[number]

/** Where a calendar item came from. Only `event` is editable in the calendar. */
export const CALENDAR_ITEM_KINDS = [
  'event',
  'appointment',
  'delivery_note',
  'courier_delivery',
  'freight_trip',
  /** A project's due day (end_date) — a translation's deadline (5 Dec 2026). */
  'project_deadline',
] as const

export type CalendarItemKind = (typeof CALENDAR_ITEM_KINDS)[number]

export interface CalendarItem {
  /** The source record's own id. Never a new id invented by the calendar. */
  id: string
  kind: CalendarItemKind
  title: string
  /** ISO timestamp, or `YYYY-MM-DD` when `allDay` is true. */
  startsAt: string
  /** ISO timestamp, or `YYYY-MM-DD` when `allDay` is true. Null = no end. */
  endsAt: string | null
  allDay: boolean
  status: string
  branchId: string | null
  assigneeUserId: string | null
  /** True only for `kind === 'event'`: the calendar owns those rows. */
  editable: boolean
  /** Where the full record lives, when there is a screen for it. */
  href: string | null
}

const isoDateTime = z.string().min(10)

export const CreateOperationalEventSchema = z
  .object({
    eventType: z.enum(OPERATIONAL_EVENT_TYPES),
    title: z.string().trim().min(1).max(200),
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    allDay: z.boolean().default(false),
    branchId: z.string().uuid().nullable().default(null),
    assigneeUserId: z.string().uuid().nullable().default(null),
    location: z.string().trim().max(200).nullable().default(null),
    notes: z.string().trim().max(4000).nullable().default(null),
    /** Client-made id so an offline retry cannot create the event twice. */
    id: z.string().uuid().optional(),
  })
  .strict()
  .refine((value) => Date.parse(value.endsAt) >= Date.parse(value.startsAt), {
    message: 'CALENDAR_INVALID_WINDOW',
    path: ['endsAt'],
  })

export type CreateOperationalEventInput = z.infer<typeof CreateOperationalEventSchema>

export const UpdateOperationalEventSchema = z
  .object({
    eventType: z.enum(OPERATIONAL_EVENT_TYPES).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    allDay: z.boolean().optional(),
    branchId: z.string().uuid().nullable().optional(),
    assigneeUserId: z.string().uuid().nullable().optional(),
    location: z.string().trim().max(200).nullable().optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
    status: z.enum(OPERATIONAL_EVENT_STATUSES).optional(),
  })
  .strict()

export type UpdateOperationalEventInput = z.infer<typeof UpdateOperationalEventSchema>

export const RescheduleOperationalEventSchema = z
  .object({
    startsAt: isoDateTime,
    endsAt: isoDateTime,
  })
  .strict()
  .refine((value) => Date.parse(value.endsAt) >= Date.parse(value.startsAt), {
    message: 'CALENDAR_INVALID_WINDOW',
    path: ['endsAt'],
  })

export type RescheduleOperationalEventInput = z.infer<typeof RescheduleOperationalEventSchema>

export const CalendarQuerySchema = z
  .object({
    from: isoDateTime,
    to: isoDateTime,
    types: z.string().optional(),
    branchId: z.string().uuid().optional(),
  })
  .strict()

export type CalendarQueryInput = z.infer<typeof CalendarQuerySchema>

/** `YYYY-MM-DD` sorts lexicographically, which is why the all-day path is safe. */
function dayOf(value: string): string {
  return value.slice(0, 10)
}

function withinWindow(item: CalendarItem, from: string, to: string): boolean {
  const start = item.allDay ? dayOf(item.startsAt) : item.startsAt
  const fromDay = dayOf(from)
  const toDay = dayOf(to)
  if (item.allDay) return start >= fromDay && start < toDay
  return Date.parse(start) < Date.parse(to) && Date.parse(start) >= Date.parse(from)
}

/**
 * Merge the sources into one sorted, de-duplicated list.
 *
 * ⚠️ A SOURCE IS NEVER COPIED. If a booking appears twice it is because the same
 * id was passed twice, and `kind:id` keeps one of them — the calendar must not
 * be able to show one 09:00 slot twice.
 */
export function mergeCalendarItems(
  sources: readonly CalendarItem[][],
  window: { from: string; to: string },
): CalendarItem[] {
  const seen = new Set<string>()
  const merged: CalendarItem[] = []
  for (const list of sources) {
    for (const item of list) {
      const key = `${item.kind}:${item.id}`
      if (seen.has(key)) continue
      if (!withinWindow(item, window.from, window.to)) continue
      seen.add(key)
      merged.push(item)
    }
  }
  return merged.sort((a, b) => {
    const at = a.allDay ? dayOf(a.startsAt) : a.startsAt
    const bt = b.allDay ? dayOf(b.startsAt) : b.startsAt
    if (at === bt) return a.title.localeCompare(b.title)
    return at < bt ? -1 : 1
  })
}

/** The list a `types=` query param names, or every kind when it is absent. */
export function parseCalendarKinds(raw: string | undefined): CalendarItemKind[] {
  if (!raw) return [...CALENDAR_ITEM_KINDS]
  const wanted = new Set(
    raw
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  )
  return CALENDAR_ITEM_KINDS.filter((kind) => wanted.has(kind))
}
