// ============================================
// packages/local-engine/src/routes/appointments.ts
//
// A teacher's or translator's bookings, offline (owner, 5 Dec 2026).
//
// Same rules as the server's AppointmentService, on the device's own table
// (app-bridge v44, `appointments`):
//   · a solo (no staff) booking that shares its hour is a QUESTION —
//     409 SCHEDULE_OVERLAP until the person sends allowOverlap;
//     a staffed clash is a hard 409 APPOINTMENT_CONFLICT
//   · a status change follows APPOINTMENT_TRANSITIONS; a move needs a live booking
//
// ⚠️ ONE QUEUE ROW PER CHANGE. The sync queue keys rows by client_id and
// REPLACES a pending row with the same key — so a create is keyed by the
// booking's id (a retry replaces itself), and every status change or move gets
// its own id. Otherwise «held» would overwrite a create not yet sent and the
// server would never hear of the booking. The device's id travels in the
// create, so the server stores THAT row and the later changes find it.
// ============================================

import { buildEnqueue } from '@hisabche/app-bridge'
import {
  AppointmentRescheduleSchema,
  AppointmentStatusChangeSchema,
  AttendanceChangeSchema,
  CrmAppointmentInputSchema,
  appointmentStatesLeadingTo,
} from '@hisabche/validation'

import { requireCapability } from '../auth'
import { ConflictError, NotFoundError, ValidationError } from '../errors'
import type { LocalDb } from '../db'
import type { Router } from '../router'
import type { RouteHandlerContext } from '../types'
import { newId, nowIso } from './people-common'

export interface LocalAppointmentRow {
  id: string
  workspace_id: string
  customer_id: string | null
  staff_employee_id: string | null
  service_product_id: string
  start_time: string
  end_time: string
  status: string
  notes: string | null
  created_at: string
  updated_at: string
  sync_state: string
}

function mapAppointment(row: LocalAppointmentRow) {
  return {
    id: row.id,
    customerId: row.customer_id,
    staffEmployeeId: row.staff_employee_id,
    serviceProductId: row.service_product_id,
    startTime: row.start_time,
    endTime: row.end_time,
    status: row.status,
    notes: row.notes,
    syncState: row.sync_state,
  }
}

/** [start, end) overlaps a live booking of the same staff (null = the solo owner). */
function hasClash(
  db: LocalDb,
  workspaceId: string,
  staff: string | null,
  startTime: string,
  endTime: string,
  exceptId: string | null,
): boolean {
  const row = db.get<{ id: string }>(
    `SELECT id FROM appointments
      WHERE workspace_id = ? AND status <> 'cancelled'
        AND start_time < ? AND end_time > ?
        AND ${staff === null ? 'staff_employee_id IS NULL' : 'staff_employee_id = ?'}
        ${exceptId !== null ? 'AND id <> ?' : ''}
      LIMIT 1`,
    [
      workspaceId,
      endTime,
      startTime,
      ...(staff === null ? [] : [staff]),
      ...(exceptId !== null ? [exceptId] : []),
    ],
  )
  return row !== undefined && row !== null
}

function refuseClash(
  db: LocalDb,
  workspaceId: string,
  staff: string | null,
  window: { startTime: string; endTime: string },
  exceptId: string | null,
  allowOverlap: boolean,
): void {
  if (staff === null && allowOverlap) return
  if (!hasClash(db, workspaceId, staff, window.startTime, window.endTime, exceptId)) return
  throw new ConflictError(staff === null ? 'SCHEDULE_OVERLAP' : 'APPOINTMENT_CONFLICT')
}

function queue(
  c: RouteHandlerContext,
  clientId: string,
  operation: 'create' | 'update',
  payload: Record<string, unknown>,
): void {
  if (c.headers?.['x-hisabche-queue'] !== '1') return
  const enqueue = buildEnqueue({
    entity: 'appointments',
    operation,
    clientId,
    payload,
    userId: c.headers?.['x-hisabche-user-id'] ?? c.ctx.userId,
    workspaceId: c.ctx.workspaceId,
  })
  c.db.run(enqueue.sql, enqueue.params)
}

function readOne(db: LocalDb, workspaceId: string, id: string): LocalAppointmentRow {
  const row = db.get<LocalAppointmentRow>(
    'SELECT * FROM appointments WHERE workspace_id = ? AND id = ?',
    [workspaceId, id],
  )
  if (!row) throw new NotFoundError('Appointment', id)
  return row
}

export function registerAppointmentsRoutes(router: Router): void {
  router.get('/appointments', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.read')
    const rows = c.db.all<LocalAppointmentRow>(
      'SELECT * FROM appointments WHERE workspace_id = ? ORDER BY start_time ASC',
      [c.ctx.workspaceId],
    )
    return { data: rows.map(mapAppointment) }
  })

  router.post('/appointments', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.create')
    const parsed = CrmAppointmentInputSchema.safeParse(c.body ?? {})
    if (!parsed.success) throw new ValidationError('VALIDATION_ERROR', parsed.error.issues)
    const input = parsed.data
    const workspaceId = c.ctx.workspaceId
    const id = input.id ?? newId()
    const staff = input.staffEmployeeId ?? null

    return c.db.transaction(() => {
      const existing = c.db.get<LocalAppointmentRow>(
        'SELECT * FROM appointments WHERE workspace_id = ? AND id = ?',
        [workspaceId, id],
      )
      if (existing) return { data: mapAppointment(existing) }
      refuseClash(
        c.db,
        workspaceId,
        staff,
        { startTime: input.startTime, endTime: input.endTime },
        null,
        input.allowOverlap === true,
      )
      const now = nowIso()
      c.db.run(
        `INSERT INTO appointments (id, workspace_id, customer_id, staff_employee_id, service_product_id,
           start_time, end_time, status, notes, created_at, updated_at, origin, sync_state)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, 'local', 'local_only')`,
        [
          id,
          workspaceId,
          input.customerId,
          staff,
          input.serviceProductId,
          input.startTime,
          input.endTime,
          input.notes ?? null,
          now,
          now,
        ],
      )
      queue(c, id, 'create', {
        id,
        customerId: input.customerId,
        ...(staff ? { staffEmployeeId: staff } : {}),
        serviceProductId: input.serviceProductId,
        startTime: input.startTime,
        endTime: input.endTime,
        ...(input.notes ? { notes: input.notes } : {}),
        ...(input.allowOverlap ? { allowOverlap: true } : {}),
      })
      return { data: mapAppointment(readOne(c.db, workspaceId, id)) }
    })
  })

  router.patch('/appointments/:id/status', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.create')
    const parsed = AppointmentStatusChangeSchema.safeParse(c.body ?? {})
    if (!parsed.success) throw new ValidationError('VALIDATION_ERROR', parsed.error.issues)
    const { status } = parsed.data
    const workspaceId = c.ctx.workspaceId
    const id = c.params.id ?? ''

    return c.db.transaction(() => {
      const from = appointmentStatesLeadingTo(status)
      const result = c.db.run(
        `UPDATE appointments SET status = ?, updated_at = ?
          WHERE workspace_id = ? AND id = ? AND status IN (${from.map(() => '?').join(', ')})`,
        [status, nowIso(), workspaceId, id, ...from],
      )
      if (!result || result.changes === 0) throw new ConflictError('APPOINTMENT_TRANSITION_REFUSED')
      queue(c, newId(), 'update', { id, action: 'status', status })
      return { data: mapAppointment(readOne(c.db, workspaceId, id)) }
    })
  })

  router.patch('/appointments/:id/reschedule', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.create')
    const parsed = AppointmentRescheduleSchema.safeParse(c.body ?? {})
    if (!parsed.success) throw new ValidationError('VALIDATION_ERROR', parsed.error.issues)
    const window = parsed.data
    const workspaceId = c.ctx.workspaceId
    const id = c.params.id ?? ''

    return c.db.transaction(() => {
      const current = readOne(c.db, workspaceId, id)
      if (current.status !== 'scheduled' && current.status !== 'confirmed') {
        throw new ConflictError('APPOINTMENT_TRANSITION_REFUSED')
      }
      refuseClash(
        c.db,
        workspaceId,
        current.staff_employee_id,
        window,
        id,
        window.allowOverlap === true,
      )
      c.db.run(
        'UPDATE appointments SET start_time = ?, end_time = ?, updated_at = ? WHERE workspace_id = ? AND id = ?',
        [window.startTime, window.endTime, nowIso(), workspaceId, id],
      )
      queue(c, newId(), 'update', {
        id,
        action: 'reschedule',
        startTime: window.startTime,
        endTime: window.endTime,
        ...(window.allowOverlap ? { allowOverlap: true } : {}),
      })
      return { data: mapAppointment(readOne(c.db, workspaceId, id)) }
    })
  })

  // ─── A group class's students, offline (app-bridge v45) ───────────────────
  // Pulled from the server (docs/appointments-sync-02); a mark made here is
  // queued to PUT …/attendance, and the server issues the invoice at sync —
  // so «present» here answers PENDING_SYNC instead of an invoice it cannot make.
  router.get('/appointments/:id/participants', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.read')
    const workspaceId = c.ctx.workspaceId
    const appointment = c.db.get<
      LocalAppointmentRow & {
        class_kind?: string | null
        meeting_url?: string | null
        recurrence_group_id?: string | null
      }
    >('SELECT * FROM appointments WHERE workspace_id = ? AND id = ?', [
      workspaceId,
      c.params.id ?? '',
    ])
    if (!appointment) throw new NotFoundError('Appointment', c.params.id ?? '')
    const rows = c.db.all<ParticipantRow>(
      'SELECT * FROM appointment_participants WHERE workspace_id = ? AND appointment_id = ? ORDER BY created_at',
      [workspaceId, appointment.id],
    )
    const list =
      rows.length > 0
        ? rows
        : appointment.customer_id
          ? [
              {
                id: null,
                customer_id: appointment.customer_id,
                attendance: 'expected',
                invoice_id: null,
                marked_at: null,
              },
            ]
          : []
    const names = new Map(
      c.db
        .all<{ id: string; full_name: string }>(
          `SELECT id, full_name FROM customer WHERE workspace_id = ? AND id IN (${list.map(() => '?').join(', ') || "''"})`,
          [workspaceId, ...list.map((row) => row.customer_id)],
        )
        .map((row) => [row.id, row.full_name]),
    )
    return {
      data: list.map((row) => ({
        id: row.id,
        customerId: row.customer_id,
        customerName: names.get(row.customer_id) ?? '',
        attendance: row.attendance,
        invoiceId: row.invoice_id,
        markedAt: row.marked_at,
        invoice: null,
      })),
      session: {
        classKind: appointment.class_kind ?? null,
        meetingUrl: appointment.meeting_url ?? null,
        capacity: null,
        recurrenceGroupId: appointment.recurrence_group_id ?? null,
        startTime: appointment.start_time,
      },
    }
  })

  router.put('/appointments/:id/participants/:customerId/attendance', (c: RouteHandlerContext) => {
    requireCapability(c.ctx, 'invoice.create')
    const parsed = AttendanceChangeSchema.safeParse(c.body ?? {})
    if (!parsed.success) throw new ValidationError('VALIDATION_ERROR', parsed.error.issues)
    const { attendance } = parsed.data
    const workspaceId = c.ctx.workspaceId
    const appointmentId = c.params.id ?? ''
    const customerId = c.params.customerId ?? ''

    return c.db.transaction(() => {
      const appointment = readOne(c.db, workspaceId, appointmentId)
      if (appointment.status === 'cancelled') throw new ValidationError('CLASS_CANCELLED')
      const rows = c.db.all<ParticipantRow>(
        'SELECT * FROM appointment_participants WHERE workspace_id = ? AND appointment_id = ?',
        [workspaceId, appointmentId],
      )
      const isStudent =
        rows.some((row) => row.customer_id === customerId) ||
        (rows.length === 0 && appointment.customer_id === customerId)
      if (!isStudent) throw new ValidationError('CLASS_STUDENT_NOT_IN')
      const now = nowIso()
      const existing = rows.find((row) => row.customer_id === customerId)
      if (existing) {
        c.db.run('UPDATE appointment_participants SET attendance = ?, marked_at = ? WHERE id = ?', [
          attendance,
          now,
          existing.id,
        ])
      } else {
        c.db.run(
          `INSERT INTO appointment_participants (id, workspace_id, appointment_id, customer_id, attendance, marked_at, created_at, origin, sync_state)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'local', 'local_only')`,
          [newId(), workspaceId, appointmentId, customerId, attendance, now, now],
        )
      }
      if (c.headers?.['x-hisabche-queue'] === '1') {
        const enqueue = buildEnqueue({
          entity: 'appointment_participants',
          operation: 'update',
          clientId: newId(),
          payload: { appointmentId, customerId, attendance },
          userId: c.headers?.['x-hisabche-user-id'] ?? c.ctx.userId,
          workspaceId,
        })
        c.db.run(enqueue.sql, enqueue.params)
      }
      const invoiceId = existing?.invoice_id ?? null
      return {
        data: {
          participant: { customerId, attendance, invoiceId, markedAt: now },
          invoiceId,
          invoiceRefusal: attendance === 'present' && !invoiceId ? 'PENDING_SYNC' : null,
        },
      }
    })
  })
}

interface ParticipantRow {
  id: string | null
  customer_id: string
  attendance: string
  invoice_id: string | null
  marked_at: string | null
}
