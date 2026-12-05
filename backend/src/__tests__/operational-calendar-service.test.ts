// ============================================
// backend/src/__tests__/operational-calendar-service.test.ts
//
// Wave C — the operational calendar's tenancy and merge rules, without a
// database. The real SQL (unique projection guard, RLS, the FOR UPDATE
// reschedule) is proven in operational-calendar.pg.test.ts.
//
// ⚠️ The path under test is the one a person takes: one GET that must show the
// booking AND the meeting on the same axis, and a PATCH/DELETE from a manager
// of ANOTHER workspace that must change nothing.
// ============================================

import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const tables: Record<string, Row[]> = {}
const state: { failOn: string | null } = { failOn: null }

function matches(row: Row, filters: Array<(row: Row) => boolean>): boolean {
  return filters.every((filter) => filter(row))
}

function from(table: string) {
  const filters: Array<(row: Row) => boolean> = []
  let mode: 'select' | 'insert' | 'update' | 'delete' = 'select'
  let payload: Row = {}
  let orderBy: { column: string; ascending: boolean } | null = null
  let max: number | null = null

  const rowsOf = () => (tables[table] ??= [])

  const run = () => {
    if (state.failOn === table) {
      return { data: null, error: { code: 'XX000', message: `${table} is unavailable` } }
    }
    const rows = rowsOf()

    if (mode === 'insert') {
      const conflict = rows.some((row) => payload.id !== undefined && row.id === payload.id)
      if (conflict) {
        return {
          data: null,
          error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        }
      }
      const row: Row = {
        id: (payload.id as string | undefined) ?? `ev-${rows.length + 1}`,
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
        archived_at: null,
        status: 'scheduled',
        all_day: false,
        location: null,
        notes: null,
        assignee_user_id: null,
        branch_id: null,
        source_table: null,
        source_id: null,
        ...payload,
      }
      rows.push(row)
      return { data: [row], error: null }
    }

    const hit = rows.filter((row) => matches(row, filters))

    if (mode === 'update') {
      for (const row of hit) Object.assign(row, payload, { updated_at: '2026-12-02T08:00:00Z' })
      return { data: hit, error: null }
    }
    if (mode === 'delete') {
      tables[table] = rows.filter((row) => !matches(row, filters))
      return { data: null, error: null }
    }

    let data = [...hit]
    if (orderBy) {
      const { column, ascending } = orderBy
      data.sort((a, b) => {
        const av = String(a[column] ?? '')
        const bv = String(b[column] ?? '')
        if (av === bv) return 0
        return (av < bv ? -1 : 1) * (ascending ? 1 : -1)
      })
    }
    if (max !== null) data = data.slice(0, max)
    return { data, error: null }
  }

  const builder: Record<string, unknown> = {
    select: () => builder,
    insert: (row: Row) => {
      mode = 'insert'
      payload = row
      return builder
    },
    update: (row: Row) => {
      mode = 'update'
      payload = row
      return builder
    },
    delete: () => {
      mode = 'delete'
      return builder
    },
    eq: (column: string, value: unknown) => {
      filters.push((row) => row[column] === value)
      return builder
    },
    in: (column: string, values: readonly unknown[]) => {
      filters.push((row) => values.includes(row[column]))
      return builder
    },
    is: (column: string, value: unknown) => {
      filters.push((row) => (row[column] ?? null) === value)
      return builder
    },
    not: (column: string, operator: string, value: unknown) => {
      if (operator === 'is') filters.push((row) => (row[column] ?? null) !== value)
      if (operator === 'in') {
        const listed = String(value).replace(/[()]/g, '').split(',')
        filters.push((row) => !listed.includes(String(row[column] ?? '')))
      }
      return builder
    },
    gte: (column: string, value: string) => {
      filters.push((row) => String(row[column] ?? '') >= value)
      return builder
    },
    lte: (column: string, value: string) => {
      filters.push((row) => String(row[column] ?? '') <= value)
      return builder
    },
    order: (column: string, options?: { ascending?: boolean }) => {
      orderBy = { column, ascending: options?.ascending !== false }
      return builder
    },
    limit: (count: number) => {
      max = count
      return builder
    },
    single: async () => {
      const result = run()
      return { data: result.data?.[0] ?? null, error: result.error }
    },
    maybeSingle: async () => {
      const result = run()
      return { data: result.data?.[0] ?? null, error: result.error }
    },
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(run()).then(resolve),
  }
  return builder
}

/** The reschedule RPC, shaped like the SQL function: lock, validate, write. */
async function rpc(name: string, args: Record<string, unknown>) {
  if (name !== 'reschedule_operational_event') {
    return { data: null, error: { message: `unknown function ${name}` } }
  }
  const rows = tables.operational_events ?? []
  const row = rows.find(
    (candidate) =>
      candidate.id === args.p_event_id &&
      candidate.workspace_id === args.p_workspace_id &&
      (candidate.archived_at ?? null) === null,
  )
  if (!row) {
    return {
      data: null,
      error: { message: `CALENDAR_EVENT_NOT_FOUND:${String(args.p_event_id)}` },
    }
  }
  if (String(args.p_ends_at) < String(args.p_starts_at)) {
    return { data: null, error: { message: 'CALENDAR_INVALID_WINDOW' } }
  }
  row.starts_at = args.p_starts_at
  row.ends_at = args.p_ends_at
  row.updated_at = '2026-12-03T08:00:00Z'
  return { data: row, error: null }
}

vi.mock('../db', () => ({ supabase: { from: (table: string) => from(table), rpc } }))

import { OperationalCalendarService } from '../services/operations/operational-calendar.service'

const WS = '11111111-1111-4111-8111-111111111111'
const OTHER = '99999999-9999-4999-8999-999999999999'
const ctx = { workspaceId: WS, userId: 'u-manager', role: 'manager' } as never

const WINDOW = { from: '2026-12-01T00:00:00.000Z', to: '2026-12-08T00:00:00.000Z' }

function event(id: string, workspace: string, startsAt: string, extra: Row = {}): Row {
  return {
    id,
    workspace_id: workspace,
    branch_id: null,
    event_type: 'team_meeting',
    title: `event ${id}`,
    starts_at: startsAt,
    ends_at: startsAt.replace('T09', 'T10'),
    all_day: false,
    status: 'scheduled',
    assignee_user_id: null,
    location: null,
    notes: null,
    created_by: 'u-manager',
    created_at: '2026-11-30T08:00:00Z',
    updated_at: '2026-11-30T08:00:00Z',
    archived_at: null,
    source_table: null,
    source_id: null,
    ...extra,
  }
}

let service: OperationalCalendarService

beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key]
  state.failOn = null
  tables.operational_events = [
    event('mine-late', WS, '2026-12-03T09:00:00Z'),
    event('mine-early', WS, '2026-12-02T09:00:00Z'),
    event('theirs', OTHER, '2026-12-02T09:00:00Z'),
  ]
  tables.appointments = [
    {
      id: 'apt-1',
      workspace_id: WS,
      start_time: '2026-12-02T08:00:00Z',
      end_time: '2026-12-02T08:30:00Z',
      status: 'confirmed',
      staff_employee_id: 'emp-1',
      service_product_id: 'svc-1',
      customer_id: 'cus-amin',
    },
    {
      id: 'apt-other',
      workspace_id: OTHER,
      start_time: '2026-12-02T07:00:00Z',
      end_time: '2026-12-02T07:30:00Z',
      status: 'confirmed',
      staff_employee_id: null,
      service_product_id: 'svc-2',
    },
  ]
  tables.customers = [
    { id: 'cus-amin', workspace_id: WS, full_name: 'امین' },
    { id: 'cus-amin', workspace_id: OTHER, full_name: 'نام دیگری' },
  ]
  tables.products = [{ id: 'svc-1', workspace_id: OTHER, name: 'خدمت فضای دیگر' }]
  service = new OperationalCalendarService()
})

describe('operational calendar — the merged axis', () => {
  it('shows this workspace’s events and bookings, in time order, and never another workspace’s', async () => {
    const result = await service.list(ctx, WINDOW)
    expect(result.truncated).toBe(false)
    expect(result.items.map((item) => `${item.kind}:${item.id}`)).toEqual([
      'appointment:apt-1',
      'event:mine-early',
      'event:mine-late',
    ])
    expect(result.items.some((item) => item.id === 'theirs')).toBe(false)
    expect(result.items.some((item) => item.id === 'apt-other')).toBe(false)
  })

  it('a booking is projected, never copied: it is not editable and keeps its own id', async () => {
    const result = await service.list(ctx, WINDOW)
    const booking = result.items.find((item) => item.id === 'apt-1')
    expect(booking).toMatchObject({
      kind: 'appointment',
      editable: false,
      status: 'confirmed',
      assigneeUserId: 'emp-1',
    })
  })

  it('a booking is named by its customer, read only from this workspace', async () => {
    const result = await service.list(ctx, WINDOW)
    const booking = result.items.find((item) => item.id === 'apt-1')
    // The service row belongs to another workspace, so it is not used; the
    // customer name comes from this workspace only.
    expect(booking?.title).toBe('امین')
  })

  it('a booking with its service named reads «service — customer»', async () => {
    tables.products = [{ id: 'svc-1', workspace_id: WS, name: 'کلاس خصوصی انگلیسی' }]
    const result = await service.list(ctx, WINDOW)
    expect(result.items.find((item) => item.id === 'apt-1')?.title).toBe(
      'کلاس خصوصی انگلیسی — امین',
    )
  })

  it('a public booking with no linked customer reads the visitor’s own name', async () => {
    tables.appointments = [
      {
        id: 'apt-public',
        workspace_id: WS,
        start_time: '2026-12-02T09:00:00Z',
        end_time: '2026-12-02T10:00:00Z',
        status: 'pending',
        staff_employee_id: null,
        service_product_id: 'svc-1',
        customer_id: null,
        customer_snapshot: { name: ' شرکت الف ', phone: '0700' },
      },
    ]
    const result = await service.list(ctx, WINDOW)
    expect(result.items.find((item) => item.id === 'apt-public')?.title).toBe('شرکت الف')
  })

  it('a project due in the window shows on its day; a finished one and another workspace’s do not', async () => {
    tables.projects = [
      {
        id: 'prj-due',
        workspace_id: WS,
        name: 'ترجمهٔ قرارداد',
        end_date: '2026-12-05',
        status: 'in_progress',
      },
      {
        id: 'prj-done',
        workspace_id: WS,
        name: 'done',
        end_date: '2026-12-05',
        status: 'completed',
      },
      {
        id: 'prj-other',
        workspace_id: 'other-ws',
        name: 'x',
        end_date: '2026-12-05',
        status: 'planning',
      },
    ]
    const result = await service.list(ctx, WINDOW)
    const due = result.items.filter((item) => item.kind === 'project_deadline')
    expect(due.map((item) => item.id)).toEqual(['prj-due'])
    expect(due[0]).toMatchObject({
      allDay: true,
      startsAt: '2026-12-05',
      editable: false,
      href: '/projects/prj-due',
    })
  })

  it('a failed name lookup is an error, not a nameless calendar', async () => {
    state.failOn = 'customers'
    await expect(service.list(ctx, WINDOW)).rejects.toThrow()
  })

  it('a narrowed types= query does not read the tables it excluded', async () => {
    tables.appointments = 'not-a-list' as never
    const result = await service.list(ctx, { ...WINDOW, types: 'event' })
    expect(result.items).toHaveLength(2)
    expect(result.items.every((item) => item.kind === 'event')).toBe(true)
  })

  it('a window with nothing in it is empty, and a failed read is an error — not an empty calendar', async () => {
    const empty = await service.list(ctx, {
      from: '2027-01-01T00:00:00.000Z',
      to: '2027-01-08T00:00:00.000Z',
    })
    expect(empty.items).toEqual([])

    state.failOn = 'operational_events'
    await expect(service.list(ctx, WINDOW)).rejects.toThrow('unavailable')
  })
})

describe('operational calendar — writes', () => {
  it('a new event carries this workspace and this person, whatever the body claimed', async () => {
    const created = await service.create(ctx, {
      eventType: 'stock_count',
      title: 'شمارش ماهانه',
      startsAt: '2026-12-05T09:00:00Z',
      endsAt: '2026-12-05T11:00:00Z',
      allDay: false,
      branchId: null,
      assigneeUserId: null,
      location: null,
      notes: null,
    })
    expect(created).toMatchObject({ eventType: 'stock_count', title: 'شمارش ماهانه' })
    const stored = tables.operational_events!.find((row) => row.id === created.id)
    expect(stored).toMatchObject({ workspace_id: WS, created_by: 'u-manager' })
  })

  it('an offline retry with the same client id returns the same event, not a second one', async () => {
    const input = {
      id: '22222222-2222-4222-8222-222222222222',
      eventType: 'audit' as const,
      title: 'ممیزی',
      startsAt: '2026-12-06T09:00:00Z',
      endsAt: '2026-12-06T10:00:00Z',
      allDay: false,
      branchId: null,
      assigneeUserId: null,
      location: null,
      notes: null,
    }
    const first = await service.create(ctx, input)
    const second = await service.create(ctx, input)
    expect(second.id).toBe(first.id)
    expect(tables.operational_events!.filter((row) => row.id === first.id)).toHaveLength(1)
  })

  it('another workspace’s event can be neither updated, rescheduled, cancelled nor archived', async () => {
    await expect(service.update(ctx, 'theirs', { title: 'hijacked' })).rejects.toThrow(
      'Calendar event not found',
    )
    await expect(
      service.reschedule(ctx, 'theirs', {
        startsAt: '2026-12-02T09:00:00Z',
        endsAt: '2026-12-02T10:00:00Z',
      }),
    ).rejects.toThrow('Calendar event not found')
    await expect(service.cancel(ctx, 'theirs')).rejects.toThrow('Calendar event not found')
    await expect(service.archive(ctx, 'theirs')).rejects.toThrow('Calendar event not found')

    const theirs = tables.operational_events!.find((row) => row.id === 'theirs')!
    expect(theirs).toMatchObject({ title: 'event theirs', status: 'scheduled', archived_at: null })
  })

  it('rescheduling moves the window; an end before the start is refused', async () => {
    const moved = await service.reschedule(ctx, 'mine-early', {
      startsAt: '2026-12-04T14:00:00Z',
      endsAt: '2026-12-04T15:00:00Z',
    })
    expect(moved.startsAt).toBe('2026-12-04T14:00:00Z')

    await expect(
      service.reschedule(ctx, 'mine-early', {
        startsAt: '2026-12-04T15:00:00Z',
        endsAt: '2026-12-04T14:00:00Z',
      }),
    ).rejects.toThrow('CALENDAR_INVALID_WINDOW')
  })

  it('cancelling twice leaves one cancelled event, and archiving twice leaves one archived row', async () => {
    const first = await service.cancel(ctx, 'mine-late')
    const second = await service.cancel(ctx, 'mine-late')
    expect(first.status).toBe('cancelled')
    expect(second.status).toBe('cancelled')

    await service.archive(ctx, 'mine-late')
    await service.archive(ctx, 'mine-late')
    expect(tables.operational_events!.find((row) => row.id === 'mine-late')).toMatchObject({
      status: 'cancelled',
    })
    expect(tables.operational_events!.filter((row) => row.id === 'mine-late')).toHaveLength(1)
  })

  it('an archived event disappears from the axis', async () => {
    await service.archive(ctx, 'mine-early')
    const result = await service.list(ctx, WINDOW)
    expect(result.items.some((item) => item.id === 'mine-early')).toBe(false)
  })
})
