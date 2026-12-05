import { z } from 'zod'

export const CrmAppointmentInputSchema = z
  .object({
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
