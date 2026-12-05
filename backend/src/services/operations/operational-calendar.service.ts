// ============================================
// backend/src/services/operations/operational-calendar.service.ts
//
// Wave C — the operational calendar (core C5).
//
// ⚠️ THE CALENDAR OWNS ONE TABLE AND READS FOUR. `operational_events` is the
// only thing created here. A booking, a delivery note, a courier delivery and a
// freight trip are read from their own tables and PROJECTED — never copied.
// Copying would create two truths about the same 09:00 slot, which is exactly
// what the execution plan's §0 Q1 forbids.
//
// ⚠️ EVERY STATEMENT CARRIES `workspace_id`. An id is not proof of membership:
// without the filter, a manager of one business could move another business's
// closure by guessing an id.
//
// ⚠️ THE MERGE IS NOT WRITTEN HERE. `mergeCalendarItems` in
// `@hisabche/validation` is the one place that sorts, filters and de-duplicates,
// so the screen and the API cannot disagree about what «this week» means.
// ============================================

import {
  mergeCalendarItems,
  parseCalendarKinds,
  type CalendarItem,
  type CalendarQueryInput,
  type CreateOperationalEventInput,
  type OperationalEventStatus,
  type OperationalEventType,
  type RescheduleOperationalEventInput,
  type UpdateOperationalEventInput,
} from '@hisabche/validation'

import { supabase } from '../../db'
import { ConflictError, DatabaseError, NotFoundError } from '../../errors/database.error'
import { ValidationError } from '../../errors/validation.error'
import type { TenancyContext } from '../tenancy.service'

/** A window large enough for a month of a busy shop, and a flag when it is not. */
const SOURCE_LIMIT = 500

interface EventRow {
  id: string
  workspace_id: string
  branch_id: string | null
  event_type: OperationalEventType
  title: string
  starts_at: string
  ends_at: string
  all_day: boolean
  status: OperationalEventStatus
  assignee_user_id: string | null
  location: string | null
  notes: string | null
  created_by: string
  created_at: string
  updated_at: string
  archived_at: string | null
}

export interface OperationalEvent {
  id: string
  branchId: string | null
  eventType: OperationalEventType
  title: string
  startsAt: string
  endsAt: string
  allDay: boolean
  status: OperationalEventStatus
  assigneeUserId: string | null
  location: string | null
  notes: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface CalendarResult {
  items: CalendarItem[]
  /** True when a source hit `SOURCE_LIMIT`; the screen must say so, not hide it. */
  truncated: boolean
}

function eventOf(row: EventRow): OperationalEvent {
  return {
    id: row.id,
    branchId: row.branch_id,
    eventType: row.event_type,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day,
    status: row.status,
    assigneeUserId: row.assignee_user_id,
    location: row.location,
    notes: row.notes,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function itemOfEvent(row: EventRow): CalendarItem {
  return {
    id: row.id,
    kind: 'event',
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day,
    status: row.status,
    branchId: row.branch_id,
    assigneeUserId: row.assignee_user_id,
    editable: true,
    href: null,
  }
}

function fail(error: { message?: string } | null, fallback: string): never {
  throw new DatabaseError(error?.message ?? fallback)
}

export class OperationalCalendarService {
  /** The merged time axis for one window, for one workspace. */
  async list(ctx: TenancyContext, query: CalendarQueryInput): Promise<CalendarResult> {
    const kinds = parseCalendarKinds(query.types)
    const wants = (kind: (typeof kinds)[number]) => kinds.includes(kind)
    let truncated = false
    const sources: CalendarItem[][] = []

    if (wants('event')) {
      let request = supabase
        .from('operational_events')
        .select('*')
        .eq('workspace_id', ctx.workspaceId)
        .is('archived_at', null)
        .gte('ends_at', query.from)
        .lte('starts_at', query.to)
        .order('starts_at', { ascending: true })
        .limit(SOURCE_LIMIT)
      if (query.branchId) request = request.eq('branch_id', query.branchId)
      const { data, error } = await request
      if (error) fail(error, 'Failed to read calendar events')
      const rows = (data ?? []) as EventRow[]
      if (rows.length === SOURCE_LIMIT) truncated = true
      sources.push(rows.map(itemOfEvent))
    }

    if (wants('appointment')) {
      const { data, error } = await supabase
        .from('appointments')
        .select(
          'id, start_time, end_time, status, staff_employee_id, service_product_id, customer_id, customer_snapshot',
        )
        .eq('workspace_id', ctx.workspaceId)
        .gte('start_time', query.from)
        .lte('start_time', query.to)
        .order('start_time', { ascending: true })
        .limit(SOURCE_LIMIT)
      if (error) fail(error, 'Failed to read appointments')
      const rows = (data ?? []) as Array<{
        id: string
        start_time: string
        end_time: string
        status: string
        staff_employee_id: string | null
        service_product_id: string
        customer_id: string | null
        // A public booking keeps the visitor here until a customer is linked.
        customer_snapshot: { name?: unknown } | null
      }>
      if (rows.length === SOURCE_LIMIT) truncated = true
      // A booking is read by WHO and WHAT (owner, 5 Dec 2026: «Amin's private
      // class — 11:00»). One batched read per table, scoped to this workspace;
      // a name that cannot be found leaves the title empty and the client
      // falls back to the kind label — it is never guessed.
      const customerIds = [
        ...new Set(
          rows.map((row) => row.customer_id).filter((id): id is string => typeof id === 'string'),
        ),
      ]
      const productIds = [...new Set(rows.map((row) => row.service_product_id))]
      const customerName = new Map<string, string>()
      const serviceName = new Map<string, string>()
      if (customerIds.length > 0) {
        const { data: people, error: peopleError } = await supabase
          .from('customers')
          .select('id, full_name')
          .eq('workspace_id', ctx.workspaceId)
          .in('id', customerIds)
        if (peopleError) fail(peopleError, 'Failed to read appointment customers')
        for (const person of (people ?? []) as Array<{ id: string; full_name: string | null }>) {
          if (person.full_name) customerName.set(person.id, person.full_name)
        }
      }
      if (productIds.length > 0) {
        const { data: services, error: servicesError } = await supabase
          .from('products')
          .select('id, name')
          .eq('workspace_id', ctx.workspaceId)
          .in('id', productIds)
        if (servicesError) fail(servicesError, 'Failed to read appointment services')
        for (const item of (services ?? []) as Array<{ id: string; name: string | null }>) {
          if (item.name) serviceName.set(item.id, item.name)
        }
      }
      const whoBooked = (row: (typeof rows)[number]): string | undefined => {
        const linked = row.customer_id ? customerName.get(row.customer_id) : undefined
        if (linked) return linked
        const visitor = row.customer_snapshot?.name
        return typeof visitor === 'string' && visitor.trim().length > 0 ? visitor.trim() : undefined
      }
      sources.push(
        rows.map((row) => ({
          id: row.id,
          kind: 'appointment' as const,
          title: [serviceName.get(row.service_product_id), whoBooked(row)]
            .filter((part): part is string => part !== undefined)
            .join(' — '),
          startsAt: row.start_time,
          endsAt: row.end_time,
          allDay: false,
          status: row.status,
          branchId: null,
          assigneeUserId: row.staff_employee_id,
          editable: false,
          href: null,
        })),
      )
    }

    if (wants('delivery_note')) {
      const { data, error } = await supabase
        .from('delivery_notes')
        .select('id, note_number, delivery_date')
        .eq('workspace_id', ctx.workspaceId)
        .gte('delivery_date', query.from.slice(0, 10))
        .lte('delivery_date', query.to.slice(0, 10))
        .order('delivery_date', { ascending: true })
        .limit(SOURCE_LIMIT)
      if (error) fail(error, 'Failed to read delivery notes')
      const rows = (data ?? []) as Array<{ id: string; note_number: string; delivery_date: string }>
      if (rows.length === SOURCE_LIMIT) truncated = true
      sources.push(
        rows.map((row) => ({
          id: row.id,
          kind: 'delivery_note' as const,
          title: row.note_number,
          startsAt: row.delivery_date,
          endsAt: null,
          allDay: true,
          status: 'scheduled',
          branchId: null,
          assigneeUserId: null,
          editable: false,
          href: null,
        })),
      )
    }

    if (wants('courier_delivery')) {
      const { data, error } = await supabase
        .from('courier_deliveries')
        .select('id, tracking_number, delivery_timestamp, status')
        .eq('workspace_id', ctx.workspaceId)
        .not('delivery_timestamp', 'is', null)
        .gte('delivery_timestamp', query.from)
        .lte('delivery_timestamp', query.to)
        .order('delivery_timestamp', { ascending: true })
        .limit(SOURCE_LIMIT)
      if (error) fail(error, 'Failed to read courier deliveries')
      const rows = (data ?? []) as Array<{
        id: string
        tracking_number: string
        delivery_timestamp: string
        status: string
      }>
      if (rows.length === SOURCE_LIMIT) truncated = true
      sources.push(
        rows.map((row) => ({
          id: row.id,
          kind: 'courier_delivery' as const,
          title: row.tracking_number,
          startsAt: row.delivery_timestamp,
          endsAt: null,
          allDay: false,
          status: row.status,
          branchId: null,
          assigneeUserId: null,
          editable: false,
          href: null,
        })),
      )
    }

    // A project's due day (owner, 5 Dec 2026: a translator sees every deadline).
    // Only columns every database has; a finished or cancelled project is not due.
    if (wants('project_deadline')) {
      const { data, error } = await supabase
        .from('projects')
        .select('id, name, end_date, status')
        .eq('workspace_id', ctx.workspaceId)
        .gte('end_date', query.from.slice(0, 10))
        .lte('end_date', query.to.slice(0, 10))
        .not('status', 'in', '(completed,cancelled)')
        .order('end_date', { ascending: true })
        .limit(SOURCE_LIMIT)
      if (error) fail(error, 'Failed to read project deadlines')
      const rows = (data ?? []) as Array<{
        id: string
        name: string
        end_date: string
        status: string
      }>
      if (rows.length === SOURCE_LIMIT) truncated = true
      sources.push(
        rows.map((row) => ({
          id: row.id,
          kind: 'project_deadline' as const,
          title: row.name,
          startsAt: row.end_date,
          endsAt: null,
          allDay: true,
          status: row.status,
          branchId: null,
          assigneeUserId: null,
          editable: false,
          href: '/projects/' + row.id,
        })),
      )
    }

    if (wants('freight_trip')) {
      const { data, error } = await supabase
        .from('freight_trips')
        .select('id, origin, destination, start_date, end_date, status')
        .eq('workspace_id', ctx.workspaceId)
        .gte('start_date', query.from.slice(0, 10))
        .lte('start_date', query.to.slice(0, 10))
        .order('start_date', { ascending: true })
        .limit(SOURCE_LIMIT)
      if (error) fail(error, 'Failed to read freight trips')
      const rows = (data ?? []) as Array<{
        id: string
        origin: string
        destination: string
        start_date: string
        end_date: string | null
        status: string
      }>
      if (rows.length === SOURCE_LIMIT) truncated = true
      sources.push(
        rows.map((row) => ({
          id: row.id,
          kind: 'freight_trip' as const,
          title: `${row.origin} → ${row.destination}`,
          startsAt: row.start_date,
          endsAt: row.end_date,
          allDay: true,
          status: row.status,
          branchId: null,
          assigneeUserId: null,
          editable: false,
          href: null,
        })),
      )
    }

    return { items: mergeCalendarItems(sources, { from: query.from, to: query.to }), truncated }
  }

  async create(ctx: TenancyContext, input: CreateOperationalEventInput): Promise<OperationalEvent> {
    const { data, error } = await supabase
      .from('operational_events')
      .insert({
        ...(input.id ? { id: input.id } : {}),
        workspace_id: ctx.workspaceId,
        branch_id: input.branchId,
        event_type: input.eventType,
        title: input.title,
        starts_at: input.startsAt,
        ends_at: input.endsAt,
        all_day: input.allDay,
        assignee_user_id: input.assigneeUserId,
        location: input.location,
        notes: input.notes,
        created_by: ctx.userId,
      })
      .select('*')
      .single()
    if (error) {
      // 23505: the client's id (offline retry) or the projection guard. Both mean
      // «this event already exists»; returning the existing row is the retry's
      // answer, not a second event.
      if ((error as { code?: string }).code === '23505') {
        const existing = await this.getById(ctx, input.id ?? '')
        if (existing) return existing
        throw new ConflictError('CALENDAR_EVENT_ALREADY_EXISTS')
      }
      fail(error, 'Failed to create the calendar event')
    }
    return eventOf(data as EventRow)
  }

  async getById(ctx: TenancyContext, id: string): Promise<OperationalEvent | null> {
    if (!id) return null
    const { data, error } = await supabase
      .from('operational_events')
      .select('*')
      .eq('id', id)
      .eq('workspace_id', ctx.workspaceId)
      .is('archived_at', null)
      .maybeSingle()
    if (error) fail(error, 'Failed to read the calendar event')
    return data ? eventOf(data as EventRow) : null
  }

  async update(
    ctx: TenancyContext,
    id: string,
    input: UpdateOperationalEventInput,
  ): Promise<OperationalEvent> {
    const payload: Record<string, unknown> = {}
    if (input.eventType !== undefined) payload.event_type = input.eventType
    if (input.title !== undefined) payload.title = input.title
    if (input.allDay !== undefined) payload.all_day = input.allDay
    if (input.branchId !== undefined) payload.branch_id = input.branchId
    if (input.assigneeUserId !== undefined) payload.assignee_user_id = input.assigneeUserId
    if (input.location !== undefined) payload.location = input.location
    if (input.notes !== undefined) payload.notes = input.notes
    if (input.status !== undefined) payload.status = input.status
    if (Object.keys(payload).length === 0) {
      const current = await this.getById(ctx, id)
      if (!current) throw new NotFoundError('Calendar event')
      return current
    }

    const { data, error } = await supabase
      .from('operational_events')
      .update(payload)
      .eq('id', id)
      .eq('workspace_id', ctx.workspaceId)
      .is('archived_at', null)
      .select('*')
      .maybeSingle()
    if (error) fail(error, 'Failed to update the calendar event')
    if (!data) throw new NotFoundError('Calendar event')
    return eventOf(data as EventRow)
  }

  /**
   * Move an event. The row lock and the window validation live in the Postgres
   * function; doing it here as read-then-write would let two managers overwrite
   * each other (concurrency-safety-map: db-function).
   */
  async reschedule(
    ctx: TenancyContext,
    id: string,
    input: RescheduleOperationalEventInput,
  ): Promise<OperationalEvent> {
    const { data, error } = await supabase.rpc('reschedule_operational_event', {
      p_workspace_id: ctx.workspaceId,
      p_event_id: id,
      p_starts_at: input.startsAt,
      p_ends_at: input.endsAt,
    })
    if (error) {
      const message = error.message ?? ''
      if (message.includes('CALENDAR_EVENT_NOT_FOUND')) {
        throw new NotFoundError('Calendar event')
      }
      if (message.includes('CALENDAR_INVALID_WINDOW')) {
        throw new ValidationError('CALENDAR_INVALID_WINDOW')
      }
      fail(error, 'Failed to reschedule the calendar event')
    }
    return eventOf(data as EventRow)
  }

  /** Cancelling twice is the same state, not an error. */
  async cancel(ctx: TenancyContext, id: string): Promise<OperationalEvent> {
    const { data, error } = await supabase
      .from('operational_events')
      .update({ status: 'cancelled' })
      .eq('id', id)
      .eq('workspace_id', ctx.workspaceId)
      .is('archived_at', null)
      .select('*')
      .maybeSingle()
    if (error) fail(error, 'Failed to cancel the calendar event')
    if (!data) throw new NotFoundError('Calendar event')
    return eventOf(data as EventRow)
  }

  /** Soft delete. A closure that was called off is history, not a hole. */
  async archive(ctx: TenancyContext, id: string): Promise<void> {
    // The archived row is still readable here on purpose: deleting twice must
    // leave the same state, not a 404 the second time.
    const existing = await supabase
      .from('operational_events')
      .select('id, archived_at')
      .eq('id', id)
      .eq('workspace_id', ctx.workspaceId)
      .maybeSingle()
    if (existing.error) fail(existing.error, 'Failed to read the calendar event')
    if (!existing.data) throw new NotFoundError('Calendar event')
    if ((existing.data as { archived_at: string | null }).archived_at) return

    const { error } = await supabase
      .from('operational_events')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', id)
      .eq('workspace_id', ctx.workspaceId)
    if (error) fail(error, 'Failed to archive the calendar event')
  }
}

export const operationalCalendarService = new OperationalCalendarService()
