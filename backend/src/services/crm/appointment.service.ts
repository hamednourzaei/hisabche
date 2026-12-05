// ============================================
// backend/src/services/crm/appointment.service.ts
//
// Appointment Service (Option 26 / Service Businesses & Appointments)
// Lands in: Buyers -> Outreach (CRM)
// Checks for resource scheduling conflicts.
// Enforces workspace_id tenancy boundary on every query.
// ============================================

import { createHash, createHmac, randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../../db'
import { AuditService } from '../audit.service'
import { NotificationService } from '../notification.service'
import { appointmentStatesLeadingTo, type AppointmentStatusChange } from '@hisabche/validation'

function getPublicTokenHmacSecret(): string {
  return (
    process.env.PUBLIC_TOKEN_HMAC_SECRET ||
    process.env.SUPABASE_JWT_SECRET ||
    process.env.JWT_SECRET ||
    'hisabche-local-public-booking-hmac'
  )
}

export function hashPublicToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

export function generatePublicToken(): { rawToken: string; tokenHash: string } {
  const rawToken = randomBytes(24).toString('base64url')
  return { rawToken, tokenHash: hashPublicToken(rawToken) }
}

export function deriveIdempotentPublicToken(
  workspaceId: string,
  idempotencyKey: string,
  purpose: 'hold' | 'booking' = 'booking',
): { rawToken: string; tokenHash: string } {
  const rawToken = createHmac('sha256', getPublicTokenHmacSecret())
    .update(`pub:${purpose}:${workspaceId}:${idempotencyKey}`)
    .digest('base64url')
  return { rawToken, tokenHash: hashPublicToken(rawToken) }
}

export class AppointmentService {
  private readonly auditService = new AuditService()
  private readonly notificationService = new NotificationService()

  constructor(private readonly db: SupabaseClient = supabase) {}

  async getAppointments(workspaceId: string) {
    const { data, error } = await this.db
      .from('appointments')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('start_time', { ascending: true })

    if (error) throw error
    return data ?? []
  }

  async createAppointment(
    workspaceId: string,
    input: {
      id?: string | undefined
      customerId: string
      staffEmployeeId?: string | undefined
      serviceProductId: string
      startTime: string
      endTime: string
      notes?: string | undefined
      allowOverlap?: boolean | undefined
    },
  ) {
    // A device's retried create (offline queue): the first booking answers.
    if (input.id) {
      const { data: existing, error: existingError } = await this.db
        .from('appointments')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('id', input.id)
        .maybeSingle()
      if (existingError) throw existingError
      if (existing) return existing
    }
    const staffEmployeeId = input.staffEmployeeId ?? null
    await this.refuseClash(
      workspaceId,
      staffEmployeeId,
      { startTime: input.startTime, endTime: input.endTime },
      null,
      input.allowOverlap === true,
    )

    const { data, error } = await this.db
      .from('appointments')
      .insert({
        ...(input.id ? { id: input.id } : {}),
        workspace_id: workspaceId,
        customer_id: input.customerId,
        staff_employee_id: staffEmployeeId,
        service_product_id: input.serviceProductId,
        start_time: input.startTime,
        end_time: input.endTime,
        status: 'scheduled',
        notes: input.notes ?? null,
      })
      .select()
      .single()

    // 23P01 = exclusion_violation: a concurrent booking took the window between the
    // check above and this insert (docs/appointment-conflict-02-migration.sql).
    // The id is taken by a row this workspace cannot see: never overwrite it.
    if ((error as { code?: string } | null)?.code === '23505' && input.id) {
      const taken = new Error('APPOINTMENT_ID_TAKEN')
      ;(taken as { code?: string }).code = 'APPOINTMENT_ID_TAKEN'
      throw taken
    }
    if ((error as { code?: string } | null)?.code === '23P01') {
      const clash = new Error(
        'APPOINTMENT_CONFLICT: Selected staff member is already booked during this time window.',
      )
      ;(clash as { code?: string }).code = 'APPOINTMENT_CONFLICT'
      throw clash
    }
    if (error) throw error
    return data
  }

  /**
   * Does [start, end) overlap a live booking of the same staff member? A null
   * staff member is the solo owner: it clashes only with other null-staff
   * bookings. `exceptId` skips the booking being moved.
   */
  private async hasClash(
    workspaceId: string,
    staffEmployeeId: string | null,
    startTime: string,
    endTime: string,
    exceptId: string | null,
  ): Promise<boolean> {
    let query = this.db
      .from('appointments')
      .select('id')
      .eq('workspace_id', workspaceId)
      // Same rule as the exclusion constraint appointments_no_staff_overlap:
      // every booking but a cancelled one holds its window.
      .neq('status', 'cancelled')
      .lt('start_time', endTime)
      .gt('end_time', startTime)
    query =
      staffEmployeeId === null
        ? query.is('staff_employee_id', null)
        : query.eq('staff_employee_id', staffEmployeeId)
    if (exceptId !== null) query = query.neq('id', exceptId)
    const { data, error } = await query
    if (error) throw error
    return (data ?? []).length > 0
  }

  /**
   * Throws when the window is taken. A staffed clash is a hard conflict (the
   * exclusion constraint agrees); a solo clash is SCHEDULE_OVERLAP, which the
   * person may override knowingly (group class).
   */
  async refuseClash(
    workspaceId: string,
    staffEmployeeId: string | null,
    window: { startTime: string; endTime: string },
    exceptId: string | null,
    allowOverlap: boolean,
  ): Promise<void> {
    if (staffEmployeeId === null && allowOverlap) return
    const clash = await this.hasClash(
      workspaceId,
      staffEmployeeId,
      window.startTime,
      window.endTime,
      exceptId,
    )
    if (!clash) return
    const code = staffEmployeeId === null ? 'SCHEDULE_OVERLAP' : 'APPOINTMENT_CONFLICT'
    const e = new Error(
      code === 'APPOINTMENT_CONFLICT'
        ? 'APPOINTMENT_CONFLICT: Selected staff member is already booked during this time window.'
        : 'SCHEDULE_OVERLAP: Another booking already takes this time.',
    )
    ;(e as { code?: string }).code = code
    throw e
  }

  /**
   * Move a booking along its lifecycle (held, no-show, cancelled, confirmed).
   * The state guard is IN the UPDATE (`.in('status', from)`), so two
   * concurrent changes cannot both win; zero rows means not found or not allowed.
   */
  async setAppointmentStatus(
    workspaceId: string,
    appointmentId: string,
    status: AppointmentStatusChange['status'],
    actorId: string,
  ) {
    const { data, error } = await this.db
      .from('appointments')
      .update({ status })
      .eq('workspace_id', workspaceId)
      .eq('id', appointmentId)
      .in('status', appointmentStatesLeadingTo(status))
      .select()
    if (error) throw error
    const row = (data ?? [])[0] as Record<string, unknown> | undefined
    if (!row) {
      const e = new Error('APPOINTMENT_TRANSITION_REFUSED')
      ;(e as { code?: string }).code = 'APPOINTMENT_TRANSITION_REFUSED'
      throw e
    }
    await this.auditService
      .log({
        userId: actorId,
        workspaceId,
        action: 'update',
        entityType: 'appointment',
        entityId: appointmentId,
        newData: { status },
      })
      .catch(() => null)
    return row
  }

  /** Move a live booking to a new window, refusing a clash with the same staff. */
  async rescheduleAppointment(
    workspaceId: string,
    appointmentId: string,
    window: { startTime: string; endTime: string; allowOverlap?: boolean | undefined },
    actorId: string,
  ) {
    const { data: current, error: readError } = await this.db
      .from('appointments')
      .select('id, staff_employee_id, start_time, end_time, status')
      .eq('workspace_id', workspaceId)
      .eq('id', appointmentId)
      .in('status', ['scheduled', 'confirmed'])
      .maybeSingle()
    if (readError) throw readError
    if (!current) {
      const e = new Error('APPOINTMENT_TRANSITION_REFUSED')
      ;(e as { code?: string }).code = 'APPOINTMENT_TRANSITION_REFUSED'
      throw e
    }
    const staff = (current as { staff_employee_id: string | null }).staff_employee_id
    await this.refuseClash(workspaceId, staff, window, appointmentId, window.allowOverlap === true)
    const { data, error } = await this.db
      .from('appointments')
      .update({ start_time: window.startTime, end_time: window.endTime })
      .eq('workspace_id', workspaceId)
      .eq('id', appointmentId)
      .in('status', ['scheduled', 'confirmed'])
      .select()
    if ((error as { code?: string } | null)?.code === '23P01') {
      const e = new Error('APPOINTMENT_CONFLICT')
      ;(e as { code?: string }).code = 'APPOINTMENT_CONFLICT'
      throw e
    }
    if (error) throw error
    const row = (data ?? [])[0] as Record<string, unknown> | undefined
    if (!row) {
      const e = new Error('APPOINTMENT_TRANSITION_REFUSED')
      ;(e as { code?: string }).code = 'APPOINTMENT_TRANSITION_REFUSED'
      throw e
    }
    await this.auditService
      .log({
        userId: actorId,
        workspaceId,
        action: 'update',
        entityType: 'appointment',
        entityId: appointmentId,
        oldData: {
          startTime: (current as { start_time: string }).start_time,
          endTime: (current as { end_time: string }).end_time,
        },
        newData: { startTime: window.startTime, endTime: window.endTime },
      })
      .catch(() => null)
    return row
  }

  async holdPublicSlot(input: {
    workspaceId: string
    bookingPageId: string
    serviceProductId: string
    staffEmployeeId: string | null
    resourceId: string | null
    startTime: string
    endTime: string
    holdExpiresAt: string
    idempotencyKey: string
  }) {
    const { rawToken, tokenHash } = deriveIdempotentPublicToken(
      input.workspaceId,
      input.idempotencyKey,
      'hold',
    )
    const { data, error } = await this.db.rpc('hold_public_slot', {
      p_workspace_id: input.workspaceId,
      p_booking_page_id: input.bookingPageId,
      p_service_product_id: input.serviceProductId,
      p_staff_employee_id: input.staffEmployeeId,
      p_resource_id: input.resourceId,
      p_start_time: input.startTime,
      p_end_time: input.endTime,
      p_hold_expires_at: input.holdExpiresAt,
      p_idempotency_key: input.idempotencyKey,
      p_hold_token_hash: tokenHash,
    })

    if (error) {
      const msg = error.message || ''
      if (error.code === '23P01') {
        const clash = new Error(
          'SLOT_CONFLICT: Selected slot was just reserved by another booking.',
        )
        ;(clash as { code?: string }).code = 'SLOT_CONFLICT'
        throw clash
      }
      if (msg.includes('HOLD_EXPIRED')) {
        const expErr = new Error('HOLD_EXPIRED')
        ;(expErr as { code?: string }).code = 'HOLD_EXPIRED'
        throw expErr
      }
      throw error
    }

    return {
      appointment: data as Record<string, unknown>,
      holdToken: rawToken,
    }
  }

  private async enqueueCustomerNotification(
    workspaceId: string,
    row: Record<string, unknown>,
    templateKey:
      | 'public_booking_received'
      | 'public_booking_confirmed'
      | 'public_booking_declined'
      | 'public_booking_cancelled'
      | 'public_booking_expired',
  ): Promise<void> {
    const snap = (row.customer_snapshot ?? {}) as { name?: string; phone?: string }
    if (!snap.phone) return
    try {
      await this.db.from('messaging_outbox').upsert(
        {
          workspace_id: workspaceId,
          channel: 'sms',
          recipient: snap.phone,
          template_key: templateKey,
          template_params: {
            name: snap.name ?? '',
            startTime: String(row.start_time ?? ''),
            status: String(row.status ?? ''),
          },
          idempotency_key: `pub-notif:${String(row.id ?? '')}:${templateKey}`,
          status: 'queued',
        },
        { onConflict: 'workspace_id,idempotency_key' },
      )
    } catch {
      // Best-effort customer notification outbox write
    }
  }

  async convertHoldToPublicBooking(input: {
    workspaceId: string
    holdToken: string
    customerSnapshot: { name: string; phone: string }
    status: 'pending' | 'confirmed'
    holdExpiresAt: string | null
    idempotencyKey: string
    notes?: string | undefined
    notifyUserId?: string | undefined
  }) {
    const holdTokenHash = hashPublicToken(input.holdToken)
    const { rawToken, tokenHash } = deriveIdempotentPublicToken(
      input.workspaceId,
      input.idempotencyKey,
      'booking',
    )

    const { data, error } = await this.db.rpc('convert_hold_to_public_booking', {
      p_workspace_id: input.workspaceId,
      p_hold_token_hash: holdTokenHash,
      p_customer_snapshot: input.customerSnapshot,
      p_status: input.status,
      p_hold_expires_at: input.holdExpiresAt,
      p_idempotency_key: input.idempotencyKey,
      p_cancellation_token_hash: tokenHash,
      p_notes: input.notes ?? null,
    })

    if (error) {
      const msg = error.message || ''
      if (msg.includes('HOLD_EXPIRED')) {
        const e = new Error('HOLD_EXPIRED')
        ;(e as { code?: string }).code = 'HOLD_EXPIRED'
        throw e
      }
      if (msg.includes('HOLD_NOT_FOUND') || msg.includes('HOLD_NOT_ACTIVE')) {
        const e = new Error('HOLD_NOT_FOUND')
        ;(e as { code?: string }).code = 'HOLD_NOT_FOUND'
        throw e
      }
      throw error
    }

    const row = data as Record<string, unknown>
    await this.enqueueCustomerNotification(
      input.workspaceId,
      row,
      input.status === 'confirmed' ? 'public_booking_confirmed' : 'public_booking_received',
    )
    if (input.notifyUserId) {
      await this.notificationService
        .create(input.workspaceId, {
          user_id: input.notifyUserId,
          title:
            input.status === 'confirmed'
              ? 'رزرو جدید ثبت و تایید شد'
              : 'درخواست رزرو جدید دریافت شد',
          body: `${input.customerSnapshot.name} · ${String(row.start_time ?? '')}`,
          type: 'info',
          entity_type: 'appointment',
          entity_id: String(row.id ?? ''),
        })
        .catch(() => null)
    }

    return {
      appointment: row,
      bookingToken: rawToken,
    }
  }

  async createPublicBooking(input: {
    workspaceId: string
    bookingPageId: string
    serviceProductId: string
    staffEmployeeId: string | null
    resourceId: string | null
    customerSnapshot: { name: string; phone: string }
    startTime: string
    endTime: string
    status: 'pending' | 'confirmed'
    holdExpiresAt: string | null
    idempotencyKey: string
    notes?: string | undefined
    notifyUserId?: string | undefined
  }) {
    const { rawToken, tokenHash } = deriveIdempotentPublicToken(
      input.workspaceId,
      input.idempotencyKey,
      'booking',
    )
    const { data, error } = await this.db.rpc('create_public_booking', {
      p_workspace_id: input.workspaceId,
      p_booking_page_id: input.bookingPageId,
      p_service_product_id: input.serviceProductId,
      p_staff_employee_id: input.staffEmployeeId,
      p_resource_id: input.resourceId,
      p_customer_id: null,
      p_customer_snapshot: input.customerSnapshot,
      p_start_time: input.startTime,
      p_end_time: input.endTime,
      p_status: input.status,
      p_hold_expires_at: input.holdExpiresAt,
      p_idempotency_key: input.idempotencyKey,
      p_cancellation_token_hash: tokenHash,
      p_notes: input.notes ?? null,
    })

    if ((error as { code?: string } | null)?.code === '23P01') {
      const clash = new Error('SLOT_CONFLICT: Selected slot was just reserved by another booking.')
      ;(clash as { code?: string }).code = 'SLOT_CONFLICT'
      throw clash
    }
    if (error) throw error

    const row = data as Record<string, unknown>
    await this.enqueueCustomerNotification(
      input.workspaceId,
      row,
      input.status === 'confirmed' ? 'public_booking_confirmed' : 'public_booking_received',
    )
    if (input.notifyUserId) {
      await this.notificationService
        .create(input.workspaceId, {
          user_id: input.notifyUserId,
          title:
            input.status === 'confirmed'
              ? 'رزرو جدید ثبت و تایید شد'
              : 'درخواست رزرو جدید دریافت شد',
          body: `${input.customerSnapshot.name} · ${input.startTime}`,
          type: 'info',
          entity_type: 'appointment',
          entity_id: String(row.id ?? ''),
        })
        .catch(() => null)
    }

    return {
      appointment: row,
      bookingToken: rawToken,
    }
  }

  async getPublicBookingByToken(rawToken: string) {
    const tokenHash = hashPublicToken(rawToken)
    const { data, error } = await this.db
      .from('appointments')
      .select(
        'id, status, start_time, end_time, hold_expires_at, decline_reason, customer_snapshot, booking_page_id',
      )
      .eq('cancellation_token_hash', tokenHash)
      .maybeSingle()

    if (error) throw error
    if (!data) return null
    const snap = (data.customer_snapshot ?? {}) as { name?: string }
    return {
      appointmentId: data.id as string,
      status: data.status as string,
      startTime: data.start_time as string,
      endTime: data.end_time as string,
      holdExpiresAt: (data.hold_expires_at as string | null) ?? null,
      declineReason: (data.decline_reason as string | null) ?? null,
      customerName: snap.name ?? null,
    }
  }

  async cancelPublicBookingByToken(rawToken: string, reason?: string) {
    const tokenHash = hashPublicToken(rawToken)
    const { data, error } = await this.db.rpc('cancel_public_booking_by_token', {
      p_token_hash: tokenHash,
      p_reason: reason ?? null,
    })

    if (error) {
      const msg = error.message || ''
      if (msg.includes('BOOKING_CANNOT_CANCEL')) {
        const err = new Error('BOOKING_CANNOT_CANCEL')
        ;(err as { code?: string }).code = 'BOOKING_CANNOT_CANCEL'
        throw err
      }
      throw error
    }

    if (!data || !(data as { id?: string }).id) return null
    const row = data as Record<string, unknown>
    if (row.workspace_id) {
      await this.enqueueCustomerNotification(
        String(row.workspace_id),
        row,
        'public_booking_cancelled',
      )
    }
    return { appointmentId: String(row.id), status: String(row.status) }
  }

  async listPendingBookings(workspaceId: string, staffEmployeeId?: string) {
    await this.expireStalePublicBookings().catch(() => 0)
    let query = this.db
      .from('appointments')
      .select(
        'id, workspace_id, booking_page_id, service_product_id, staff_employee_id, resource_id, customer_id, customer_snapshot, start_time, end_time, status, hold_expires_at, notes, created_at',
      )
      .eq('workspace_id', workspaceId)
      .eq('status', 'pending')
      .order('start_time', { ascending: true })

    if (staffEmployeeId) {
      query = query.eq('staff_employee_id', staffEmployeeId)
    }

    const { data, error } = await query
    if (error) throw error
    return data ?? []
  }

  async decidePublicBooking(
    workspaceId: string,
    appointmentId: string,
    actorId: string,
    decision: 'approve' | 'decline',
    reason?: string,
  ) {
    const { data, error } = await this.db.rpc('decide_public_booking', {
      p_workspace_id: workspaceId,
      p_appointment_id: appointmentId,
      p_actor_id: actorId,
      p_decision: decision,
      p_reason: reason ?? null,
    })

    if (error) {
      const msg = error.message || ''
      if (msg.includes('BOOKING_NOT_FOUND')) {
        const e = new Error('BOOKING_NOT_FOUND')
        ;(e as { code?: string }).code = 'BOOKING_NOT_FOUND'
        throw e
      }
      if (msg.includes('BOOKING_EXPIRED')) {
        const e = new Error('BOOKING_EXPIRED')
        ;(e as { code?: string }).code = 'BOOKING_EXPIRED'
        throw e
      }
      if (msg.includes('BOOKING_NOT_PENDING')) {
        const e = new Error('BOOKING_NOT_PENDING')
        ;(e as { code?: string }).code = 'BOOKING_NOT_PENDING'
        throw e
      }
      if (error.code === '23P01') {
        const e = new Error('SLOT_CONFLICT')
        ;(e as { code?: string }).code = 'SLOT_CONFLICT'
        throw e
      }
      throw error
    }

    await this.auditService
      .log({
        userId: actorId,
        workspaceId,
        action: 'update',
        entityType: 'appointment',
        entityId: appointmentId,
        newData: { decision, reason: reason ?? null },
      })
      .catch(() => null)

    const row = (data ?? {}) as Record<string, unknown>
    await this.enqueueCustomerNotification(
      workspaceId,
      row,
      decision === 'approve' ? 'public_booking_confirmed' : 'public_booking_declined',
    )

    // An approved visitor becomes a customer the business can find (5 Dec 2026).
    // After the decision, never instead of it: the outcome is returned, not hidden.
    if (decision === 'approve') {
      const customerLink = await this.linkPublicBookingCustomer(workspaceId, appointmentId, actorId)
      return { ...row, customerLink }
    }
    return row
  }

  /**
   * Link a public booking's visitor to a customer — atomically, in
   * docs/public-booking-customer-01-migration.sql: one phone match → linked,
   * none → created, several → 'ambiguous' (nothing guessed).
   * 'unavailable' = that migration has not been applied yet.
   */
  async linkPublicBookingCustomer(
    workspaceId: string,
    appointmentId: string,
    actorId: string | null,
  ): Promise<{ outcome: string; customerId: string | null; candidates: string[] }> {
    const { data, error } = await this.db.rpc('link_public_booking_customer', {
      p_workspace_id: workspaceId,
      p_appointment_id: appointmentId,
      p_actor_id: actorId,
    })
    if (error) {
      const missing = error.code === 'PGRST202' || error.code === '42883'
      return { outcome: missing ? 'unavailable' : 'failed', customerId: null, candidates: [] }
    }
    const result = (data ?? {}) as {
      outcome?: string
      customer_id?: string
      candidates?: string[]
    }
    return {
      outcome: result.outcome ?? 'failed',
      customerId: result.customer_id ?? null,
      candidates: Array.isArray(result.candidates) ? result.candidates : [],
    }
  }

  async expireStalePublicBookings(): Promise<number> {
    const { data, error } = await this.db.rpc('expire_stale_public_bookings')
    if (error) throw error
    return typeof data === 'number' ? data : 0
  }
}
