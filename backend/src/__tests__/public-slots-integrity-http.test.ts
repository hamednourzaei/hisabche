// ============================================
// Public booking slots — a failed read is never a free calendar (5 Dec 2026).
//
// GET /api/public/booking-page/:slug/slots is anonymous. Before this fix the
// three reads behind it (rules, exceptions, existing bookings) ignored their
// errors: a failed bookings read showed every hour as open and invited a
// double booking. The window had no maximum either.
// ============================================

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDatabase, createFakeDb } from './helpers/fake-supabase'

const db = new FakeDatabase()
vi.mock('../db', () => createFakeDb(db, new Map()))

const WS = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const PAGE = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const SERVICE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

let app: FastifyInstance
beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})
afterAll(async () => {
  await app?.close()
})

beforeEach(() => {
  db.tables.clear()
  db.failures.clear()
  db.seed('booking_pages', [
    {
      id: PAGE,
      workspace_id: WS,
      slug: 'amin-class',
      status: 'active',
      name: 'کلاس امین',
      timezone: 'Asia/Kabul',
      lead_time_min: 0,
      horizon_days: 60,
      visibility_mode: 'public',
    },
  ])
  db.seed('booking_page_services', [
    {
      id: 'bps-1',
      booking_page_id: PAGE,
      workspace_id: WS,
      service_product_id: SERVICE,
      duration_min: 60,
      allowed_staff_ids: [],
    },
  ])
  db.seed('availability_rules', [
    {
      id: 'r1',
      workspace_id: WS,
      staff_employee_id: null,
      resource_id: null,
      weekday: 3,
      start_minute: 540,
      end_minute: 720,
    },
  ])
  db.seed('availability_exceptions', [])
  db.seed('appointments', [])
})

const slots = (dateFrom: string, dateTo: string) =>
  app.inject({
    method: 'GET',
    url: `/api/public/booking-page/amin-class/slots?serviceProductId=${SERVICE}&dateFrom=${dateFrom}&dateTo=${dateTo}`,
  })

describe('public slots integrity', () => {
  it('answers a month window', async () => {
    const res = await slots('2027-01-01', '2027-01-31')
    expect(res.statusCode, res.body).toBe(200)
    expect(Array.isArray(res.json().slots)).toBe(true)
  })

  it('⚠️ a failed bookings read is a 500, not a calendar of open hours', async () => {
    db.failures.set('appointments', { code: 'XX000', message: 'appointments unavailable' })
    const res = await slots('2027-01-01', '2027-01-31')
    expect(res.statusCode).toBe(500)
    expect(res.json().slots).toBeUndefined()
  })

  it('a failed service read is a 500, not «service not offered»', async () => {
    db.failures.set('booking_page_services', { code: 'XX000', message: 'down' })
    const res = await slots('2027-01-01', '2027-01-07')
    expect(res.statusCode).toBe(500)
  })

  it('refuses a window longer than a month view, or one that runs backwards', async () => {
    expect((await slots('2027-01-01', '2027-06-30')).statusCode).toBe(400)
    expect((await slots('2027-01-10', '2027-01-01')).statusCode).toBe(400)
  })
})
