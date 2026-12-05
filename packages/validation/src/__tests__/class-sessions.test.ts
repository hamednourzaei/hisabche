import { describe, expect, it } from 'vitest'
import { ClassSessionsInputSchema, weeklyWindows } from '../schemas/crm-appointment.schema'

const base = {
  classKind: 'group' as const,
  customerIds: ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'],
  serviceProductId: '33333333-3333-4333-8333-333333333333',
  startTime: '2027-01-04T10:00:00.000Z',
  endTime: '2027-01-04T11:00:00.000Z',
}

describe('class sessions input', () => {
  it('accepts a group class and defaults to one session', () => {
    const parsed = ClassSessionsInputSchema.parse(base)
    expect(parsed.repeatWeeks).toBe(1)
  })

  it('refuses a private class with two students, a group over capacity, and a non-http link', () => {
    expect(ClassSessionsInputSchema.safeParse({ ...base, classKind: 'private' }).success).toBe(
      false,
    )
    expect(ClassSessionsInputSchema.safeParse({ ...base, capacity: 1 }).success).toBe(false)
    expect(
      ClassSessionsInputSchema.safeParse({ ...base, meetingUrl: 'javascript:alert(1)' }).success,
    ).toBe(false)
    expect(
      ClassSessionsInputSchema.safeParse({ ...base, meetingUrl: 'https://meet.example/x' }).success,
    ).toBe(true)
    expect(ClassSessionsInputSchema.safeParse({ ...base, repeatWeeks: 53 }).success).toBe(false)
  })

  it('weekly windows are 7 days apart and keep the hour', () => {
    const windows = weeklyWindows(base.startTime, base.endTime, 3)
    expect(windows).toEqual([
      { start: '2027-01-04T10:00:00.000Z', end: '2027-01-04T11:00:00.000Z' },
      { start: '2027-01-11T10:00:00.000Z', end: '2027-01-11T11:00:00.000Z' },
      { start: '2027-01-18T10:00:00.000Z', end: '2027-01-18T11:00:00.000Z' },
    ])
  })
})
