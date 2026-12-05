// ============================================
// Teacher / translator bookings over real HTTP (owner, 5 Dec 2026).
//
// buildServer() + app.inject() against the fake database: a teacher's
// workspace (trade `education`) can book a class with no staff row, hold it,
// and move it — and the server, not the screen, refuses what must be refused:
// a second change after the class is over, a move onto another class, another
// workspace's booking, and a trade that has no booking surface at all.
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

async function book(startTime: string, endTime: string, workspaceId = TEACHER) {
  return app.inject({
    method: 'POST',
    url: '/api/appointments',
    headers: as(workspaceId),
    payload: { customerId: STUDENT, serviceProductId: LESSON, startTime, endTime },
  })
}

describe('appointment lifecycle over HTTP', () => {
  it('a teacher books a class with no staff row, holds it, and cannot change it again', async () => {
    const created = await book('2026-12-09T07:30:00.000Z', '2026-12-09T08:30:00.000Z')
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json().data.id as string
    expect(created.json().data.staff_employee_id).toBeNull()

    const held = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${id}/status`,
      headers: as(TEACHER),
      payload: { status: 'completed' },
    })
    expect(held.statusCode, held.body).toBe(200)
    expect(held.json().data.status).toBe('completed')

    const again = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${id}/status`,
      headers: as(TEACHER),
      payload: { status: 'cancelled' },
    })
    expect(again.statusCode).toBe(409)
    expect(again.json().code).toBe('APPOINTMENT_TRANSITION_REFUSED')
  })

  it('an overlapping class is a warning; kept knowingly it is a group class', async () => {
    const first = await book('2026-12-09T07:30:00.000Z', '2026-12-09T08:30:00.000Z')
    expect(first.statusCode, first.body).toBe(201)
    const warned = await book('2026-12-09T07:30:00.000Z', '2026-12-09T08:30:00.000Z')
    expect(warned.statusCode).toBe(409)
    expect(warned.json().code).toBe('SCHEDULE_OVERLAP')

    const group = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: as(TEACHER),
      payload: {
        customerId: STUDENT,
        serviceProductId: LESSON,
        startTime: '2026-12-09T07:30:00.000Z',
        endTime: '2026-12-09T08:30:00.000Z',
        allowOverlap: true,
      },
    })
    expect(group.statusCode, group.body).toBe(201)
  })

  it('a class cannot be moved onto another class without saying so', async () => {
    const first = await book('2026-12-09T07:30:00.000Z', '2026-12-09T08:30:00.000Z')
    expect(first.statusCode, first.body).toBe(201)
    const overlap = await book('2026-12-09T08:00:00.000Z', '2026-12-09T09:00:00.000Z')
    expect(overlap.statusCode).toBe(409)

    const second = await book('2026-12-09T09:30:00.000Z', '2026-12-09T10:30:00.000Z')
    expect(second.statusCode, second.body).toBe(201)
    const moved = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${second.json().data.id}/reschedule`,
      headers: as(TEACHER),
      payload: { startTime: '2026-12-09T08:00:00.000Z', endTime: '2026-12-09T09:00:00.000Z' },
    })
    expect(moved.statusCode).toBe(409)
    expect(moved.json().code).toBe('SCHEDULE_OVERLAP')

    const free = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${second.json().data.id}/reschedule`,
      headers: as(TEACHER),
      payload: { startTime: '2026-12-10T09:30:00.000Z', endTime: '2026-12-10T10:30:00.000Z' },
    })
    expect(free.statusCode, free.body).toBe(200)
    expect(free.json().data.start_time).toBe('2026-12-10T09:30:00.000Z')
  })

  it('another workspace cannot change this booking', async () => {
    const created = await book('2026-12-09T07:30:00.000Z', '2026-12-09T08:30:00.000Z')
    const id = created.json().data.id as string
    // The grocery workspace has no booking surface at all: refused by its trade.
    const foreign = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${id}/status`,
      headers: as(SHOP),
      payload: { status: 'cancelled' },
    })
    expect(foreign.statusCode).toBe(403)
    expect(foreign.json().code).toBe('CAPABILITY_NOT_ENABLED')
    const row = db.tables.get('appointments')?.find((r) => r.id === id)
    expect(row?.status).toBe('scheduled')
  })

  it('rejects an unknown status and a window that ends before it starts', async () => {
    const created = await book('2026-12-09T07:30:00.000Z', '2026-12-09T08:30:00.000Z')
    const id = created.json().data.id as string
    const bad = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${id}/status`,
      headers: as(TEACHER),
      payload: { status: 'scheduled' },
    })
    expect(bad.statusCode).toBe(400)
    const backwards = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${id}/reschedule`,
      headers: as(TEACHER),
      payload: { startTime: '2026-12-09T09:00:00.000Z', endTime: '2026-12-09T08:00:00.000Z' },
    })
    expect(backwards.statusCode).toBe(400)
  })
})

describe('a booking made offline keeps the device’s id', () => {
  const DEVICE_ID = '99999999-9999-4999-8999-999999999999'
  const payload = {
    id: DEVICE_ID,
    customerId: STUDENT,
    serviceProductId: LESSON,
    startTime: '2027-02-01T10:00:00.000Z',
    endTime: '2027-02-01T11:00:00.000Z',
  }
  const post = (workspaceId = TEACHER) =>
    app.inject({ method: 'POST', url: '/api/appointments', headers: as(workspaceId), payload })

  it('stores that id, and a retried create answers the same booking', async () => {
    const first = await post()
    expect(first.statusCode, first.body).toBe(201)
    expect(first.json().data.id).toBe(DEVICE_ID)
    const again = await post()
    expect(again.statusCode, again.body).toBe(201)
    expect(again.json().data.id).toBe(DEVICE_ID)
    expect(db.rows('appointments')).toHaveLength(1)
  })

  it('a later status change from the device finds it', async () => {
    await post()
    const held = await app.inject({
      method: 'PATCH',
      url: `/api/appointments/${DEVICE_ID}/status`,
      headers: as(TEACHER),
      payload: { status: 'completed' },
    })
    expect(held.statusCode, held.body).toBe(200)
  })
})
