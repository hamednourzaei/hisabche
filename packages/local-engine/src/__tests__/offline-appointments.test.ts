// ============================================
// A teacher's bookings offline (owner, 5 Dec 2026): a class booked, held and
// moved on the device, each change queued once for the server — the create
// keyed by the booking's own id, every later change by its own key, so a
// status change can never overwrite a create that has not been sent yet.
// Plus a service's usual length, kept on the device's product.
// ============================================

import { beforeEach, describe, expect, it } from 'vitest'
import type { LocalDb } from '../db'
import { createTestDb, createTestEngine, TEST_USER_ID } from './test-db'

const QUEUED = { 'x-hisabche-queue': '1', 'x-hisabche-user-id': TEST_USER_ID }
const STUDENT = '11111111-1111-4111-8111-111111111111'
const LESSON = '22222222-2222-4222-8222-222222222222'

interface QueueRow {
  client_id: string
  entity: string
  operation: string
  payload: string
}

describe('appointments on the device', () => {
  let db: LocalDb
  let engine: ReturnType<typeof createTestEngine>

  const book = (startTime: string, endTime: string, extra: Record<string, unknown> = {}) =>
    engine.request({
      method: 'POST',
      path: '/appointments',
      headers: QUEUED,
      body: { customerId: STUDENT, serviceProductId: LESSON, startTime, endTime, ...extra },
    })

  beforeEach(() => {
    db = createTestDb()
    engine = createTestEngine(db)
  })

  it('a booking is stored and queued once with its own id', async () => {
    const res = await book('2027-01-04T10:00:00.000Z', '2027-01-04T11:00:00.000Z')
    expect(res.status, JSON.stringify(res.data)).toBeLessThan(300)
    const id = (res.data as { data: { id: string } }).data.id
    const queued = db.all<QueueRow>("SELECT * FROM sync_queue WHERE entity = 'appointments'")
    expect(queued).toHaveLength(1)
    expect(queued[0]?.client_id).toBe(id)
    expect(JSON.parse(queued[0]!.payload)).toMatchObject({ id, customerId: STUDENT })
  })

  it('an overlapping solo booking is a question; allowOverlap keeps both', async () => {
    await book('2027-01-04T10:00:00.000Z', '2027-01-04T11:00:00.000Z')
    const clash = await book('2027-01-04T10:30:00.000Z', '2027-01-04T11:30:00.000Z')
    expect(clash.status).toBe(409)
    expect(JSON.stringify(clash.data)).toContain('SCHEDULE_OVERLAP')
    const kept = await book('2027-01-04T10:30:00.000Z', '2027-01-04T11:30:00.000Z', {
      allowOverlap: true,
    })
    expect(kept.status).toBeLessThan(300)
  })

  it('held and moved: two more queue rows, the create is not overwritten', async () => {
    const created = await book('2027-01-04T10:00:00.000Z', '2027-01-04T11:00:00.000Z')
    const id = (created.data as { data: { id: string } }).data.id
    const moved = await engine.request({
      method: 'PATCH',
      path: `/appointments/${id}/reschedule`,
      headers: QUEUED,
      body: { startTime: '2027-01-05T10:00:00.000Z', endTime: '2027-01-05T11:00:00.000Z' },
    })
    expect(moved.status, JSON.stringify(moved.data)).toBe(200)
    const held = await engine.request({
      method: 'PATCH',
      path: `/appointments/${id}/status`,
      headers: QUEUED,
      body: { status: 'completed' },
    })
    expect(held.status).toBe(200)
    const queued = db.all<QueueRow>(
      "SELECT * FROM sync_queue WHERE entity = 'appointments' ORDER BY rowid",
    )
    expect(queued.map((q) => q.operation)).toEqual(['create', 'update', 'update'])
    expect(queued.map((q) => JSON.parse(q.payload).action)).toEqual([
      undefined,
      'reschedule',
      'status',
    ])
    expect(new Set(queued.map((q) => q.client_id)).size).toBe(3)

    // A held class cannot be moved or held again.
    const again = await engine.request({
      method: 'PATCH',
      path: `/appointments/${id}/status`,
      headers: QUEUED,
      body: { status: 'no_show' },
    })
    expect(again.status).toBe(409)
  })

  it('a service keeps its usual length on the device; goods do not', async () => {
    const service = await engine.request({
      method: 'POST',
      path: '/products',
      body: { name: 'کلاس خصوصی', offeringType: 'service', sellPrice: 500, sessionDurationMin: 60 },
    })
    expect(service.status, JSON.stringify(service.data)).toBe(201)
    const id = (service.data as { id: string }).id
    const read = await engine.request({ method: 'GET', path: `/products/${id}` })
    expect(read.data).toMatchObject({ offeringType: 'service', sessionDurationMin: 60 })

    const goods = await engine.request({
      method: 'POST',
      path: '/products',
      body: { name: 'کتاب', sellPrice: 100, sessionDurationMin: 60 },
    })
    const goodsId = (goods.data as { id: string }).id
    const goodsRead = await engine.request({ method: 'GET', path: `/products/${goodsId}` })
    expect(goodsRead.data).toMatchObject({ offeringType: 'goods', sessionDurationMin: null })
  })

  it('a pulled group class lists its students; a mark offline is queued and answers PENDING_SYNC', async () => {
    const created = await book('2027-01-04T10:00:00.000Z', '2027-01-04T11:00:00.000Z')
    const id = (created.data as { data: { id: string } }).data.id
    db.run("UPDATE appointments SET class_kind = 'group' WHERE id = ?", [id])
    db.run(
      `INSERT INTO appointment_participants (id, workspace_id, appointment_id, customer_id, attendance, created_at, origin, sync_state)
       SELECT 'p-1', workspace_id, id, customer_id, 'expected', '2027-01-01', 'server', 'synced' FROM appointments WHERE id = ?`,
      [id],
    )
    const list = await engine.request({ method: 'GET', path: `/appointments/${id}/participants` })
    expect(list.status, JSON.stringify(list.data)).toBe(200)
    expect(list.data).toMatchObject({
      data: [{ customerId: STUDENT, attendance: 'expected' }],
      session: { classKind: 'group' },
    })

    const marked = await engine.request({
      method: 'PUT',
      path: `/appointments/${id}/participants/${STUDENT}/attendance`,
      headers: QUEUED,
      body: { attendance: 'present' },
    })
    expect(marked.status, JSON.stringify(marked.data)).toBe(200)
    expect(marked.data).toMatchObject({ data: { invoiceRefusal: 'PENDING_SYNC' } })
    const queued = db.all<QueueRow>(
      "SELECT * FROM sync_queue WHERE entity = 'appointment_participants'",
    )
    expect(queued).toHaveLength(1)
    expect(JSON.parse(queued[0]!.payload)).toEqual({
      appointmentId: id,
      customerId: STUDENT,
      attendance: 'present',
    })

    const stranger = await engine.request({
      method: 'PUT',
      path: `/appointments/${id}/participants/99999999-9999-4999-8999-999999999999/attendance`,
      headers: QUEUED,
      body: { attendance: 'present' },
    })
    expect(stranger.status).toBe(400)
  })
})
