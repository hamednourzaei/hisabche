// ============================================
// A teacher class over real HTTP (owner, 5 Dec 2026): a weekly group series,
// a student added within capacity, attendance per student, and one invoice for
// each student who attended — never two, never for an absence.
// ============================================

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER = { id: '11111111-1111-4111-8111-111111111111', token: 'token-teacher' }
const TEACHER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const SHOP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const STUDENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const LESSON = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'

const users = new Map<string, { id: string }>([[OWNER.token, { id: OWNER.id }]])
vi.mock('../db', () => createFakeDb(db, users))

let app: FastifyInstance
beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})
afterAll(async () => {
  await app?.close()
})

const member = (workspaceId: string) => ({
  id: fakeId('mem'),
  workspace_id: workspaceId,
  user_id: OWNER.id,
  role: 'owner',
  has_access: true,
  suspended_at: null,
})

beforeEach(() => {
  db.tables.clear()
  db.failures.clear()
  db.seed('workspaces', [
    { id: TEACHER, name: 'کلاس امین', base_currency: 'AFN', business_types: ['education'] },
    { id: SHOP, name: 'Shop', base_currency: 'AFN', business_types: ['grocery'] },
  ])
  db.seed('workspace_members', [member(TEACHER), member(SHOP)])
  db.seed('customers', [{ id: STUDENT, workspace_id: TEACHER, full_name: 'امین' }])
  db.seed('products', [{ id: LESSON, workspace_id: TEACHER, name: 'کلاس خصوصی انگلیسی' }])
})

const as = (workspaceId: string) => ({
  authorization: `Bearer ${OWNER.token}`,
  'x-workspace-id': workspaceId,
})

const SARA = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
const REZA = 'ffffffff-ffff-4fff-8fff-ffffffffffff'

beforeEach(() => {
  db.seed('customers', [
    { id: SARA, workspace_id: TEACHER, full_name: 'سارا' },
    { id: REZA, workspace_id: TEACHER, full_name: 'رضا' },
  ])
  // The class has a price, so attending is charged.
  Object.assign(
    db.rows('products').find((row) => row.id === LESSON)!,
    {
      offering_type: 'service',
      sell_price: 500,
      quantity: 0,
    },
  )
  db.unique('appointment_participants', ['appointment_id', 'customer_id'])
  // The SQL function (docs/class-sessions-01-migration.sql), in memory: every
  // session and its students in one call — the pg test proves the real one.
  db.rpc('create_class_sessions', (args) => {
    const windows = args.p_windows as Array<{ start: string; end: string }>
    const students = args.p_customer_ids as string[]
    const group = windows.length > 1 ? fakeId('series') : null
    const ids: string[] = []
    for (const window of windows) {
      const id = fakeId('appt')
      db.seed('appointments', [
        {
          id,
          workspace_id: args.p_workspace_id,
          customer_id: students[0],
          staff_employee_id: args.p_staff_employee_id,
          service_product_id: args.p_service_product_id,
          start_time: window.start,
          end_time: window.end,
          status: 'scheduled',
          class_kind: args.p_class_kind,
          meeting_url: args.p_meeting_url,
          recurrence_group_id: group,
          capacity: args.p_capacity,
          created_at: new Date().toISOString(),
        },
      ])
      db.seed(
        'appointment_participants',
        students.map((customer) => ({
          id: fakeId('part'),
          workspace_id: args.p_workspace_id,
          appointment_id: id,
          customer_id: customer,
          attendance: 'expected',
          invoice_id: null,
          marked_at: null,
          created_at: new Date().toISOString(),
        })),
      )
      ids.push(id)
    }
    return { recurrence_group_id: group, appointment_ids: ids }
  })
})

const classPayload = {
  classKind: 'group',
  customerIds: [STUDENT, SARA],
  serviceProductId: LESSON,
  startTime: '2027-01-04T10:00:00.000Z',
  endTime: '2027-01-04T11:00:00.000Z',
  repeatWeeks: 4,
  meetingUrl: 'https://meet.example/english',
  capacity: 3,
}

const createClass = (payload: Record<string, unknown> = classPayload) =>
  app.inject({ method: 'POST', url: '/api/appointments/classes', headers: as(TEACHER), payload })

const attend = (appointmentId: string, customerId: string, attendance: string) =>
  app.inject({
    method: 'PUT',
    url: `/api/appointments/${appointmentId}/participants/${customerId}/attendance`,
    headers: as(TEACHER),
    payload: { attendance },
  })

describe('teacher classes over HTTP', () => {
  it('a 4-week group series is 4 sessions with the link and both students', async () => {
    const res = await createClass()
    expect(res.statusCode, res.body).toBe(201)
    const ids = res.json().data.appointmentIds as string[]
    expect(ids).toHaveLength(4)
    const rows = db.rows('appointments')
    expect(new Set(rows.map((row) => row.meeting_url))).toEqual(
      new Set(['https://meet.example/english']),
    )
    expect(rows.map((row) => String(row.start_time).slice(0, 10))).toEqual([
      '2027-01-04',
      '2027-01-11',
      '2027-01-18',
      '2027-01-25',
    ])
    const list = await app.inject({
      method: 'GET',
      url: `/api/appointments/${ids[0]}/participants`,
      headers: as(TEACHER),
    })
    expect(list.statusCode, list.body).toBe(200)
    expect(list.json().session).toMatchObject({
      classKind: 'group',
      meetingUrl: 'https://meet.example/english',
      capacity: 3,
    })
    expect(list.json().data.map((p: { customerName: string }) => p.customerName)).toEqual([
      'امین',
      'سارا',
    ])
  })

  it('refuses a private class with two students and a javascript: link', async () => {
    expect((await createClass({ ...classPayload, classKind: 'private' })).statusCode).toBe(400)
    expect(
      (await createClass({ ...classPayload, meetingUrl: 'javascript:alert(1)' })).statusCode,
    ).toBe(400)
    expect(db.rows('appointments')).toHaveLength(0)
  })

  it('adds a student within capacity, refuses one past it and a duplicate', async () => {
    const ids = (await createClass({ ...classPayload, repeatWeeks: 1 })).json().data
      .appointmentIds as string[]
    const add = (customerId: string) =>
      app.inject({
        method: 'POST',
        url: `/api/appointments/${ids[0]}/participants`,
        headers: as(TEACHER),
        payload: { customerId },
      })
    expect((await add(REZA)).statusCode).toBe(201)
    const dup = await add(REZA)
    expect(dup.statusCode).toBe(409)
    db.seed('customers', [{ id: fakeId('c'), workspace_id: TEACHER, full_name: 'X' }])
    const fourth = db.rows('customers').find((row) => row.full_name === 'X')!.id as string
    const over = await add(fourth)
    expect(over.statusCode).toBe(409)
    expect(over.body).toContain('CLASS_OVER_CAPACITY')
  })

  it('present issues one invoice per student; absent issues none; a repeat does not double it', async () => {
    const ids = (await createClass({ ...classPayload, repeatWeeks: 1 })).json().data
      .appointmentIds as string[]
    const first = await attend(ids[0]!, STUDENT, 'present')
    expect(first.statusCode, first.body).toBe(200)
    const invoiceId = first.json().data.invoiceId as string
    expect(invoiceId).toBeTruthy()
    const again = await attend(ids[0]!, STUDENT, 'present')
    expect(again.json().data.invoiceId).toBe(invoiceId)
    const absent = await attend(ids[0]!, SARA, 'absent')
    expect(absent.statusCode, absent.body).toBe(200)
    expect(absent.json().data.invoiceId).toBeNull()
    expect(db.rows('invoices').filter((row) => row.customer_id === STUDENT)).toHaveLength(1)
    expect(db.rows('invoices').filter((row) => row.customer_id === SARA)).toHaveLength(0)
  })

  it('a student not in the class cannot be marked; another workspace cannot read it', async () => {
    const ids = (await createClass({ ...classPayload, repeatWeeks: 1 })).json().data
      .appointmentIds as string[]
    expect((await attend(ids[0]!, REZA, 'present')).statusCode).toBe(400)
    const foreign = await app.inject({
      method: 'GET',
      url: `/api/appointments/${ids[0]}/participants`,
      headers: as(SHOP),
    })
    expect([403, 404]).toContain(foreign.statusCode)
  })
})

describe('a whole weekly series', () => {
  it('cancels the sessions from a date on and keeps the earlier ones', async () => {
    const created = await createClass()
    const ids = created.json().data.appointmentIds as string[]
    const group = created.json().data.recurrenceGroupId as string
    const res = await app.inject({
      method: 'POST',
      url: `/api/appointments/series/${group}/cancel`,
      headers: as(TEACHER),
      payload: { from: '2027-01-10T00:00:00.000Z' },
    })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().data.cancelled).toBe(3)
    const statuses = ids.map((id) => db.rows('appointments').find((row) => row.id === id)?.status)
    expect(statuses).toEqual(['scheduled', 'cancelled', 'cancelled', 'cancelled'])
  })

  it('a move of the series is refused with 400 when it shifts by nothing', async () => {
    const group = (await createClass()).json().data.recurrenceGroupId as string
    const res = await app.inject({
      method: 'POST',
      url: `/api/appointments/series/${group}/shift`,
      headers: as(TEACHER),
      payload: { from: '2027-01-10T00:00:00.000Z', minutes: 0 },
    })
    expect(res.statusCode).toBe(400)
  })

  it('a student marked present carries the invoice total and what is paid', async () => {
    const ids = (await createClass({ ...classPayload, repeatWeeks: 1 })).json().data
      .appointmentIds as string[]
    await attend(ids[0]!, STUDENT, 'present')
    const list = await app.inject({
      method: 'GET',
      url: `/api/appointments/${ids[0]}/participants`,
      headers: as(TEACHER),
    })
    const student = (list.json().data as Array<{ customerId: string; invoice: unknown }>).find(
      (p) => p.customerId === STUDENT,
    )
    expect(student?.invoice).toMatchObject({ total: 500, paid: 0 })
  })
})
