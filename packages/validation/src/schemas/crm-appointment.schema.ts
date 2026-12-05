import { z } from 'zod'

export const CrmAppointmentInputSchema = z
  .object({
    /**
     * The device's own id for a booking made offline (5 Dec 2026). The server
     * writes THAT row, so a later status change from the same device finds it,
     * and a retried create returns the first booking instead of a second one.
     */
    id: z.string().uuid().optional(),
    customerId: z.string().uuid({ message: 'Invalid customer ID' }),
    // Optional: a solo teacher or translator is the only staff and has no
    // employee row. Null staff conflicts only with other null-staff bookings.
    staffEmployeeId: z.string().uuid({ message: 'Invalid staff employee ID' }).optional(),
    serviceProductId: z.string().uuid({ message: 'Invalid service product ID' }),
    startTime: z.string().datetime({ message: 'Start time must be a valid ISO 8601 datetime' }),
    endTime: z.string().datetime({ message: 'End time must be a valid ISO 8601 datetime' }),
    notes: z.string().max(1000).optional(),
    // A solo booking may knowingly share its hour (a group class: several
    // students, one teacher). Without this flag the overlap is refused with a
    // warning the client can show and confirm. Staffed bookings stay exclusive.
    allowOverlap: z.boolean().optional(),
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'End time must be strictly after start time',
    path: ['endTime'],
  })

export type CrmAppointmentInput = z.infer<typeof CrmAppointmentInputSchema>

/** Where a booking may go from each state. Final states have no way out. */
export const APPOINTMENT_TRANSITIONS = {
  scheduled: ['confirmed', 'completed', 'cancelled', 'no_show'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
} as const satisfies Record<string, readonly string[]>

export type AppointmentLifecycleState = keyof typeof APPOINTMENT_TRANSITIONS

export const AppointmentStatusChangeSchema = z
  .object({
    status: z.enum(['confirmed', 'completed', 'cancelled', 'no_show']),
  })
  .strict()

export type AppointmentStatusChange = z.infer<typeof AppointmentStatusChangeSchema>

/** The states a status change may leave from, for one target. */
export function appointmentStatesLeadingTo(
  target: AppointmentStatusChange['status'],
): AppointmentLifecycleState[] {
  return (Object.keys(APPOINTMENT_TRANSITIONS) as AppointmentLifecycleState[]).filter((from) =>
    (APPOINTMENT_TRANSITIONS[from] as readonly string[]).includes(target),
  )
}

export const AppointmentRescheduleSchema = z
  .object({
    startTime: z.string().datetime({ message: 'Start time must be a valid ISO 8601 datetime' }),
    endTime: z.string().datetime({ message: 'End time must be a valid ISO 8601 datetime' }),
    // A solo booking may knowingly share its hour (a group class: several
    // students, one teacher). Without this flag the overlap is refused with a
    // warning the client can show and confirm. Staffed bookings stay exclusive.
    allowOverlap: z.boolean().optional(),
  })
  .strict()
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'End time must be strictly after start time',
    path: ['endTime'],
  })

export type AppointmentReschedule = z.infer<typeof AppointmentRescheduleSchema>

// ─── Classes (owner, 5 Dec 2026) ─────────────────────────────────────────────
// A teacher's class is a booking with students: private (one) or group (many),
// optionally online (a link) and optionally weekly for N weeks. One series is
// written whole by create_class_sessions (docs/class-sessions-01-migration.sql).

export const CLASS_KINDS = ['private', 'group'] as const
export type ClassKind = (typeof CLASS_KINDS)[number]

/** Most weeks one series may span — a school year. Matches the SQL function. */
export const CLASS_MAX_WEEKS = 52

export const ClassSessionsInputSchema = z
  .object({
    classKind: z.enum(CLASS_KINDS),
    customerIds: z.array(z.string().uuid()).min(1).max(200),
    serviceProductId: z.string().uuid(),
    staffEmployeeId: z.string().uuid().optional(),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    /** 1 = one session; N = the same hour every week for N weeks. */
    repeatWeeks: z.number().int().min(1).max(CLASS_MAX_WEEKS).default(1),
    /** An online class's link. http(s) only — never javascript: or data:. */
    meetingUrl: z
      .string()
      .trim()
      .max(500)
      .regex(/^https?:\/\//i, 'MEETING_URL_HTTP_ONLY')
      .optional(),
    capacity: z.number().int().min(1).max(200).optional(),
    notes: z.string().max(1000).optional(),
    allowOverlap: z.boolean().optional(),
  })
  .strict()
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'End time must be strictly after start time',
    path: ['endTime'],
  })
  .refine((data) => data.classKind !== 'private' || new Set(data.customerIds).size === 1, {
    message: 'CLASS_PRIVATE_ONE_STUDENT',
    path: ['customerIds'],
  })
  .refine(
    (data) => data.capacity === undefined || new Set(data.customerIds).size <= data.capacity,
    { message: 'CLASS_OVER_CAPACITY', path: ['capacity'] },
  )

export type ClassSessionsInput = z.infer<typeof ClassSessionsInputSchema>

/**
 * The windows of a weekly series: the same start and end, 7 days apart, `weeks`
 * times. Plain UTC arithmetic — Iran and Afghanistan keep no daylight saving.
 */
export function weeklyWindows(
  startTime: string,
  endTime: string,
  weeks: number,
): Array<{ start: string; end: string }> {
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()
  const week = 7 * 24 * 60 * 60 * 1000
  const count = Math.max(1, Math.min(CLASS_MAX_WEEKS, Math.floor(weeks)))
  return Array.from({ length: count }, (_, i) => ({
    start: new Date(start + i * week).toISOString(),
    end: new Date(end + i * week).toISOString(),
  }))
}

export const ATTENDANCE_STATES = ['expected', 'present', 'absent', 'excused'] as const
export type AttendanceState = (typeof ATTENDANCE_STATES)[number]

export const AttendanceChangeSchema = z
  .object({ attendance: z.enum(['present', 'absent', 'excused']) })
  .strict()

export const AddParticipantSchema = z.object({ customerId: z.string().uuid() }).strict()

// ─── A whole weekly series (5 Dec 2026) ──────────────────────────────────────
/** Cancel every live session of a series from `from` on (the past stays). */
export const SeriesCancelSchema = z.object({ from: z.string().datetime() }).strict()

/** Move every live session of a series from `from` on by `minutes` (± one week). */
export const SeriesShiftSchema = z
  .object({
    from: z.string().datetime(),
    minutes: z
      .number()
      .int()
      .min(-10080)
      .max(10080)
      .refine((m) => m !== 0, 'CLASS_SHIFT_INVALID'),
    allowOverlap: z.boolean().optional(),
  })
  .strict()
