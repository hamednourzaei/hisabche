// ============================================
// packages/validation/src/__tests__/operational-calendar.test.ts
//
// Wave C — the ONE place that decides what «this week» means, and what a
// calendar event may be. A second copy of this logic in a component is how two
// screens start disagreeing about the same slot.
// ============================================

import { describe, expect, it } from 'vitest'

import {
  CALENDAR_ITEM_KINDS,
  CreateOperationalEventSchema,
  OPERATIONAL_EVENT_TYPES,
  RescheduleOperationalEventSchema,
  UpdateOperationalEventSchema,
  mergeCalendarItems,
  parseCalendarKinds,
  type CalendarItem,
} from '../index'

const item = (
  over: Omit<Partial<CalendarItem>, 'editable'> & Pick<CalendarItem, 'id' | 'kind'>,
): CalendarItem => ({
  title: over.id,
  startsAt: '2026-12-02T09:00:00.000Z',
  endsAt: '2026-12-02T10:00:00.000Z',
  allDay: false,
  status: 'scheduled',
  branchId: null,
  assigneeUserId: null,
  href: null,
  ...over,
  editable: over.kind === 'event',
})

const WEEK = { from: '2026-12-01T00:00:00.000Z', to: '2026-12-08T00:00:00.000Z' }

describe('mergeCalendarItems', () => {
  it('puts every source on one axis in time order', () => {
    const merged = mergeCalendarItems(
      [
        [item({ id: 'meeting', kind: 'event', startsAt: '2026-12-03T09:00:00.000Z' })],
        [
          item({ id: 'apt', kind: 'appointment', startsAt: '2026-12-02T08:00:00.000Z' }),
          item({
            id: 'trip',
            kind: 'freight_trip',
            startsAt: '2026-12-04T00:00:00.000Z',
            allDay: true,
          }),
        ],
      ],
      WEEK,
    )
    expect(merged.map((entry) => entry.id)).toEqual(['apt', 'meeting', 'trip'])
  })

  it('drops anything outside the window, on the half-open rule', () => {
    const merged = mergeCalendarItems(
      [
        [
          item({ id: 'before', kind: 'event', startsAt: '2026-11-30T23:59:00.000Z' }),
          item({ id: 'first', kind: 'event', startsAt: '2026-12-01T00:00:00.000Z' }),
          item({ id: 'last-day', kind: 'event', startsAt: '2026-12-07T23:59:00.000Z' }),
          item({ id: 'after', kind: 'event', startsAt: '2026-12-08T00:00:00.000Z' }),
        ],
      ],
      WEEK,
    )
    expect(merged.map((entry) => entry.id)).toEqual(['first', 'last-day'])
  })

  it('shows one 09:00 slot once: the same kind and id is de-duplicated', () => {
    const merged = mergeCalendarItems(
      [[item({ id: 'apt', kind: 'appointment' })], [item({ id: 'apt', kind: 'appointment' })]],
      WEEK,
    )
    expect(merged).toHaveLength(1)
  })

  it('an id that exists in two different tables is two different items', () => {
    const shared = '11111111-1111-4111-8111-111111111111'
    const merged = mergeCalendarItems(
      [[item({ id: shared, kind: 'appointment' })], [item({ id: shared, kind: 'event' })]],
      WEEK,
    )
    expect(merged.map((entry) => entry.kind).sort()).toEqual(['appointment', 'event'])
  })

  it('an all-day item is placed by its date, not by the hour its ISO string happens to carry', () => {
    const merged = mergeCalendarItems(
      [
        [
          item({ id: 'note', kind: 'delivery_note', allDay: true, startsAt: '2026-12-02' }),
          item({ id: 'slot', kind: 'appointment', startsAt: '2026-12-02T09:00:00.000Z' }),
        ],
      ],
      WEEK,
    )
    // Same day: the all-day string sorts first, and neither is dropped.
    expect(merged.map((entry) => entry.id)).toEqual(['note', 'slot'])
  })
})

describe('parseCalendarKinds', () => {
  it('with no types= every kind is asked for', () => {
    expect(parseCalendarKinds(undefined)).toEqual([...CALENDAR_ITEM_KINDS])
    expect(parseCalendarKinds('')).toEqual([...CALENDAR_ITEM_KINDS])
  })

  it('keeps only the kinds it knows, in canonical order', () => {
    expect(parseCalendarKinds('freight_trip,event,not_a_kind')).toEqual(['event', 'freight_trip'])
  })
})

describe('the event schemas', () => {
  const valid = {
    eventType: 'stock_count' as const,
    title: '  شمارش انبار  ',
    startsAt: '2026-12-05T09:00:00.000Z',
    endsAt: '2026-12-05T11:00:00.000Z',
  }

  it('accepts every declared type and trims the title', () => {
    for (const type of OPERATIONAL_EVENT_TYPES) {
      const parsed = CreateOperationalEventSchema.parse({ ...valid, eventType: type })
      expect(parsed.eventType).toBe(type)
    }
    expect(CreateOperationalEventSchema.parse(valid).title).toBe('شمارش انبار')
    expect(CreateOperationalEventSchema.parse(valid).allDay).toBe(false)
  })

  it('refuses a window that ends before it starts, an empty title and an unknown type', () => {
    expect(() =>
      CreateOperationalEventSchema.parse({ ...valid, endsAt: '2026-12-05T08:00:00.000Z' }),
    ).toThrow(/CALENDAR_INVALID_WINDOW/)
    expect(() => CreateOperationalEventSchema.parse({ ...valid, title: '   ' })).toThrow()
    expect(() => CreateOperationalEventSchema.parse({ ...valid, eventType: 'party' })).toThrow()
  })

  it('refuses a field it does not know, rather than dropping it silently', () => {
    expect(() => CreateOperationalEventSchema.parse({ ...valid, workspaceId: 'other' })).toThrow()
    expect(() => UpdateOperationalEventSchema.parse({ colour: 'red' })).toThrow()
  })

  it('a reschedule is the same window rule, on its own body', () => {
    expect(
      RescheduleOperationalEventSchema.parse({
        startsAt: '2026-12-06T09:00:00.000Z',
        endsAt: '2026-12-06T10:00:00.000Z',
      }).startsAt,
    ).toBe('2026-12-06T09:00:00.000Z')
    expect(() =>
      RescheduleOperationalEventSchema.parse({
        startsAt: '2026-12-06T10:00:00.000Z',
        endsAt: '2026-12-06T09:00:00.000Z',
      }),
    ).toThrow(/CALENDAR_INVALID_WINDOW/)
  })
})
