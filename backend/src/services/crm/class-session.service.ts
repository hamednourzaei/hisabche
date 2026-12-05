// ============================================
// backend/src/services/crm/class-session.service.ts
//
// A teacher's class, complete (owner, 5 Dec 2026): private or group, online
// link, weekly series, attendance per student, and an invoice for each student
// who attended.
//
// ⚠️ ONE BOOKING CORE. A class is an appointment; its students live in
// appointment_participants (docs/class-sessions-01-migration.sql). A booking
// made before that migration has no participant rows: its one student is
// appointments.customer_id, and marking attendance creates the row then.
//
// ⚠️ ATTENDED = INVOICED, ONCE. «present» issues one sales invoice for the
// service's price through InvoiceService (ledger, stock, credit rules all
// apply). The idempotency key is the participant id, so a retry or a double
// click replays the same invoice. A refused invoice (credit limit) keeps the
// attendance — it is a fact — and says why no invoice exists.
// ============================================

import type { SupabaseClient } from '@supabase/supabase-js'
import { weeklyWindows, type AttendanceState, type ClassSessionsInput } from '@hisabche/validation'
import { supabase } from '../../db'
import { ConflictError, DatabaseError, NotFoundError } from '../../errors/database.error'
import { ValidationError } from '../../errors/validation.error'
import { BaseError } from '../../errors/base.error'
import { invalidateMoneyCaches } from '../../utils/money-cache'
import { InvoiceService } from '../invoice.service'
import type { TenancyContext } from '../tenancy.service'
import { AppointmentService } from './appointment.service'

const MIGRATION = 'CLASS_SESSIONS_MIGRATION_REQUIRED: run docs/class-sessions-01-migration.sql'

/** The RPC or the participants table is not there yet. */
function isMissingClassSchema(error: { code?: string; message?: string } | null): boolean {
  if (error === null) return false
  const message = error.message ?? ''
  return (
    ['PGRST202', '42883', '42P01', 'PGRST205', '42703', 'PGRST204'].includes(error.code ?? '') &&
    /create_class_sessions|appointment_participants|class_kind|meeting_url|recurrence_group_id|capacity/.test(
      message,
    )
  )
}

const RPC_REFUSALS = [
  'CLASS_NO_SESSIONS',
  'CLASS_TOO_MANY_SESSIONS',
  'CLASS_NO_STUDENTS',
  'CLASS_PRIVATE_ONE_STUDENT',
  'CLASS_OVER_CAPACITY',
  'CLASS_CUSTOMER_NOT_FOUND',
  'CLASS_WINDOW_INVALID',
] as const

export interface ClassParticipant {
  id: string | null
  customerId: string
  customerName: string
  attendance: AttendanceState
  invoiceId: string | null
  markedAt: string | null
  /** The student's invoice for this session: what it asks and what is paid (null = none). */
  invoice: { total: number; paid: number; currency: string | null; status: string | null } | null
}

interface AppointmentRow {
  id: string
  customer_id: string
  service_product_id: string
  status: string
  class_kind?: string | null
  capacity?: number | null
  start_time: string
}

export class ClassSessionService {
  private readonly appointments: AppointmentService

  constructor(
    private readonly db: SupabaseClient = supabase,
    private readonly invoices: Pick<InvoiceService, 'create'> = new InvoiceService(),
  ) {
    this.appointments = new AppointmentService(db)
  }

  /** One session or a weekly series, with its students, written whole. */
  async createSessions(workspaceId: string, input: ClassSessionsInput) {
    const windows = weeklyWindows(input.startTime, input.endTime, input.repeatWeeks)
    const staff = input.staffEmployeeId ?? null
    for (const window of windows) {
      await this.appointments.refuseClash(
        workspaceId,
        staff,
        { startTime: window.start, endTime: window.end },
        null,
        input.allowOverlap === true,
      )
    }

    const { data, error } = await this.db.rpc('create_class_sessions', {
      p_workspace_id: workspaceId,
      p_customer_ids: [...new Set(input.customerIds)],
      p_service_product_id: input.serviceProductId,
      p_staff_employee_id: staff,
      p_class_kind: input.classKind,
      p_meeting_url: input.meetingUrl && input.meetingUrl.length > 0 ? input.meetingUrl : null,
      p_capacity: input.capacity ?? null,
      p_notes: input.notes ?? null,
      p_windows: windows,
    })
    if (error) {
      if (isMissingClassSchema(error)) throw new ConflictError(MIGRATION)
      const refusal = RPC_REFUSALS.find((code) => (error.message ?? '').includes(code))
      if (refusal) throw new ValidationError(refusal)
      if (error.code === '23P01') {
        const clash = new Error('APPOINTMENT_CONFLICT')
        ;(clash as { code?: string }).code = 'APPOINTMENT_CONFLICT'
        throw clash
      }
      throw new DatabaseError('Failed to create the class sessions', error)
    }
    const result = data as { recurrence_group_id: string | null; appointment_ids: string[] }
    return {
      recurrenceGroupId: result.recurrence_group_id,
      appointmentIds: result.appointment_ids,
    }
  }

  private async appointmentOf(workspaceId: string, appointmentId: string): Promise<AppointmentRow> {
    const { data, error } = await this.db
      .from('appointments')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('id', appointmentId)
      .maybeSingle()
    if (error) throw new DatabaseError('Failed to read the booking', error)
    if (!data) throw new NotFoundError('Appointment')
    return data as AppointmentRow
  }

  private async participantRows(workspaceId: string, appointmentId: string) {
    const { data, error } = await this.db
      .from('appointment_participants')
      .select('id, customer_id, attendance, invoice_id, marked_at')
      .eq('workspace_id', workspaceId)
      .eq('appointment_id', appointmentId)
      .order('created_at', { ascending: true })
    if (error) {
      if (isMissingClassSchema(error)) throw new ConflictError(MIGRATION)
      throw new DatabaseError('Failed to read the students', error)
    }
    return (data ?? []) as Array<{
      id: string
      customer_id: string
      attendance: AttendanceState
      invoice_id: string | null
      marked_at: string | null
    }>
  }

  /**
   * One session as a class: its kind, online link, capacity and series, beside
   * its students. Before the migration the class fields read null.
   */
  async readClass(workspaceId: string, appointmentId: string) {
    const appointment = await this.appointmentOf(workspaceId, appointmentId)
    const participants = await this.listParticipants(workspaceId, appointmentId)
    const row = appointment as AppointmentRow & {
      meeting_url?: string | null
      recurrence_group_id?: string | null
    }
    return {
      session: {
        classKind: row.class_kind ?? null,
        meetingUrl: row.meeting_url ?? null,
        capacity: row.capacity ?? null,
        recurrenceGroupId: row.recurrence_group_id ?? null,
        startTime: row.start_time,
      },
      participants,
    }
  }

  /** The students of one session, with attendance and invoice. */
  async listParticipants(workspaceId: string, appointmentId: string): Promise<ClassParticipant[]> {
    const appointment = await this.appointmentOf(workspaceId, appointmentId)
    const rows = await this.participantRows(workspaceId, appointmentId)
    // A booking from before the migration: its one student, not yet marked.
    const list =
      rows.length > 0
        ? rows
        : [
            {
              id: null,
              customer_id: appointment.customer_id,
              attendance: 'expected' as const,
              invoice_id: null,
              marked_at: null,
            },
          ]
    const names = await this.customerNames(
      workspaceId,
      list.map((row) => row.customer_id),
    )
    const invoices = await this.invoiceStates(
      workspaceId,
      list.map((row) => row.invoice_id).filter((id): id is string => typeof id === 'string'),
    )
    return list.map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      customerName: names.get(row.customer_id) ?? '',
      attendance: row.attendance,
      invoiceId: row.invoice_id,
      markedAt: row.marked_at,
      invoice: row.invoice_id ? (invoices.get(row.invoice_id) ?? null) : null,
    }))
  }

  /** What each invoice asks and what is paid — so the screen can offer «receive». */
  private async invoiceStates(workspaceId: string, ids: string[]) {
    const states = new Map<string, NonNullable<ClassParticipant['invoice']>>()
    if (ids.length === 0) return states
    const { data, error } = await this.db
      .from('invoices')
      .select('id, total, paid_amount, currency, status')
      .eq('workspace_id', workspaceId)
      .in('id', ids)
    if (error) throw new DatabaseError('Failed to read the class invoices', error)
    for (const row of (data ?? []) as Array<Record<string, unknown>>) {
      states.set(String(row.id), {
        total: Number(row.total ?? 0),
        paid: Number(row.paid_amount ?? 0),
        currency: (row.currency as string | null) ?? null,
        status: (row.status as string | null) ?? null,
      })
    }
    return states
  }

  private async customerNames(workspaceId: string, ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map()
    const { data, error } = await this.db
      .from('customers')
      .select('id, full_name')
      .eq('workspace_id', workspaceId)
      .in('id', ids)
    if (error) throw new DatabaseError('Failed to read the students', error)
    return new Map(
      ((data ?? []) as Array<{ id: string; full_name: string | null }>).map((row) => [
        row.id,
        row.full_name ?? '',
      ]),
    )
  }

  /** Cancel every live session of a series from `from` on; the past stays. */
  async cancelSeries(workspaceId: string, groupId: string, from: string): Promise<number> {
    const { data, error } = await this.db
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('workspace_id', workspaceId)
      .eq('recurrence_group_id', groupId)
      .in('status', ['scheduled', 'confirmed'])
      .gte('start_time', from)
      .select('id')
    if (error) {
      if (isMissingClassSchema(error)) throw new ConflictError(MIGRATION)
      throw new DatabaseError('Failed to cancel the series', error)
    }
    return (data ?? []).length
  }

  /** Move every live session of a series from `from` on, all or none (shift_class_series). */
  async shiftSeries(
    workspaceId: string,
    groupId: string,
    input: { from: string; minutes: number; allowOverlap?: boolean | undefined },
  ): Promise<number> {
    const { data, error } = await this.db.rpc('shift_class_series', {
      p_workspace_id: workspaceId,
      p_recurrence_group_id: groupId,
      p_from: input.from,
      p_minutes: input.minutes,
      p_allow_overlap: input.allowOverlap === true,
    })
    if (error) {
      const message = error.message ?? ''
      if (
        ['PGRST202', '42883'].includes(error.code ?? '') &&
        message.includes('shift_class_series')
      ) {
        throw new ConflictError(
          'CLASS_SERIES_MIGRATION_REQUIRED: run docs/class-sessions-02-migration.sql',
        )
      }
      if (message.includes('SCHEDULE_OVERLAP')) {
        const clash = new Error('SCHEDULE_OVERLAP')
        ;(clash as { code?: string }).code = 'SCHEDULE_OVERLAP'
        throw clash
      }
      if (error.code === '23P01') {
        const clash = new Error('APPOINTMENT_CONFLICT')
        ;(clash as { code?: string }).code = 'APPOINTMENT_CONFLICT'
        throw clash
      }
      if (message.includes('CLASS_SHIFT_INVALID')) throw new ValidationError('CLASS_SHIFT_INVALID')
      throw new DatabaseError('Failed to move the series', error)
    }
    return Number(data ?? 0)
  }

  /** Add a student to a group session, within its capacity. */
  async addParticipant(workspaceId: string, appointmentId: string, customerId: string) {
    const appointment = await this.appointmentOf(workspaceId, appointmentId)
    if (appointment.class_kind !== 'group') throw new ValidationError('CLASS_NOT_GROUP')
    if (appointment.status === 'cancelled') throw new ValidationError('CLASS_CANCELLED')
    const { data: customer, error: customerError } = await this.db
      .from('customers')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('id', customerId)
      .maybeSingle()
    if (customerError) throw new DatabaseError('Failed to read the student', customerError)
    if (!customer) throw new ValidationError('CLASS_CUSTOMER_NOT_FOUND')

    const rows = await this.participantRows(workspaceId, appointmentId)
    if (rows.some((row) => row.customer_id === customerId)) {
      throw new ConflictError('CLASS_STUDENT_ALREADY_IN')
    }
    if (typeof appointment.capacity === 'number' && rows.length >= appointment.capacity) {
      throw new ConflictError('CLASS_OVER_CAPACITY')
    }
    const { error } = await this.db.from('appointment_participants').insert({
      workspace_id: workspaceId,
      appointment_id: appointmentId,
      customer_id: customerId,
    })
    if ((error as { code?: string } | null)?.code === '23505') {
      throw new ConflictError('CLASS_STUDENT_ALREADY_IN')
    }
    if (error) throw new DatabaseError('Failed to add the student', error)
    return this.listParticipants(workspaceId, appointmentId)
  }

  /**
   * Record one student's attendance. «present» issues the session's invoice for
   * that student once (see the header).
   */
  async markAttendance(
    ctx: TenancyContext,
    appointmentId: string,
    customerId: string,
    attendance: Exclude<AttendanceState, 'expected'>,
  ): Promise<{
    participant: ClassParticipant
    invoiceId: string | null
    invoiceRefusal: string | null
  }> {
    const { workspaceId } = ctx
    const appointment = await this.appointmentOf(workspaceId, appointmentId)
    if (appointment.status === 'cancelled') throw new ValidationError('CLASS_CANCELLED')
    const rows = await this.participantRows(workspaceId, appointmentId)
    const isStudent =
      rows.some((row) => row.customer_id === customerId) ||
      (rows.length === 0 && appointment.customer_id === customerId)
    if (!isStudent) throw new ValidationError('CLASS_STUDENT_NOT_IN')

    const { data: saved, error } = await this.db
      .from('appointment_participants')
      .upsert(
        {
          workspace_id: workspaceId,
          appointment_id: appointmentId,
          customer_id: customerId,
          attendance,
          marked_at: new Date().toISOString(),
        },
        { onConflict: 'appointment_id,customer_id' },
      )
      .select('id, customer_id, attendance, invoice_id, marked_at')
      .single()
    if (error) {
      if (isMissingClassSchema(error)) throw new ConflictError(MIGRATION)
      throw new DatabaseError('Failed to record attendance', error)
    }
    const row = saved as {
      id: string
      customer_id: string
      attendance: AttendanceState
      invoice_id: string | null
      marked_at: string | null
    }

    let invoiceId = row.invoice_id
    let invoiceRefusal: string | null = null
    if (attendance === 'present' && invoiceId === null) {
      const issued = await this.issueInvoice(ctx, appointment, customerId, row.id)
      invoiceId = issued.invoiceId
      invoiceRefusal = issued.refusal
    }

    const names = await this.customerNames(workspaceId, [customerId])
    return {
      participant: {
        id: row.id,
        customerId,
        customerName: names.get(customerId) ?? '',
        attendance: row.attendance,
        invoiceId,
        markedAt: row.marked_at,
        invoice: invoiceId
          ? ((await this.invoiceStates(workspaceId, [invoiceId])).get(invoiceId) ?? null)
          : null,
      },
      invoiceId,
      invoiceRefusal,
    }
  }

  private async issueInvoice(
    ctx: TenancyContext,
    appointment: AppointmentRow,
    customerId: string,
    participantId: string,
  ): Promise<{ invoiceId: string | null; refusal: string | null }> {
    const { data: product, error: productError } = await this.db
      .from('products')
      .select('id, name, sell_price')
      .eq('workspace_id', ctx.workspaceId)
      .eq('id', appointment.service_product_id)
      .maybeSingle()
    if (productError) throw new DatabaseError('Failed to read the class price', productError)
    const price = Number((product as { sell_price?: unknown } | null)?.sell_price ?? 0)
    // No price on the service: nothing to charge — never an invoice of zero.
    if (!product || !(price > 0)) return { invoiceId: null, refusal: 'CLASS_SERVICE_HAS_NO_PRICE' }

    let invoiceId: string
    try {
      const created = await this.invoices.create(
        ctx,
        {
          type: 'sale',
          date: appointment.start_time.slice(0, 10),
          customerId,
          paymentMethod: 'credit',
          paidAmount: 0,
          items: [
            {
              productId: String((product as { id: string }).id),
              productName: String((product as { name: string }).name),
              quantity: 1,
              unitPrice: price,
            },
          ],
        } as Parameters<InvoiceService['create']>[1],
        null,
        { clientRequestId: `class-attendance-${participantId}`, isSystemGenerated: true },
      )
      invoiceId = String((created as { id: string }).id)
    } catch (err) {
      // A rule refused the sale (credit limit, closed period): the attendance
      // stands; the screen says why there is no invoice.
      if (err instanceof BaseError && err.statusCode < 500) {
        return { invoiceId: null, refusal: /^[A-Z][A-Z_]{6,}/.exec(err.message)?.[0] ?? err.name }
      }
      throw err
    }

    const { error: linkError } = await this.db
      .from('appointment_participants')
      .update({ invoice_id: invoiceId })
      .eq('workspace_id', ctx.workspaceId)
      .eq('id', participantId)
    // The invoice exists; a retry replays it by the same key and links it then.
    if (linkError) throw new DatabaseError('Failed to link the invoice', linkError)
    await invalidateMoneyCaches(ctx.workspaceId)
    return { invoiceId, refusal: null }
  }
}
