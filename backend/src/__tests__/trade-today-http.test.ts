// «Today» for the priority trades over real HTTP (5 Dec 2026): each part reads its
// owning service, keeps to the workspace, and derives nothing it cannot.

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER = { id: '11111111-1111-4111-8111-111111111111', token: 'token-teacher' }
const WS = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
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

beforeEach(() => {
  db.tables.clear()
  db.failures.clear()
  db.seed('workspaces', [
    { id: WS, name: 'کلاس امین', base_currency: 'AFN', business_types: ['education'] },
  ])
  db.seed('workspace_members', [
    {
      id: fakeId('mem'),
      workspace_id: WS,
      user_id: OWNER.id,
      role: 'owner',
      has_access: true,
      suspended_at: null,
    },
  ])
})

const headers = { authorization: `Bearer ${OWNER.token}`, 'x-workspace-id': WS }

const get = (part: string) =>
  app.inject({ method: 'GET', url: `/api/analytics/dashboard/trade-today/${part}`, headers })

function completeOnboarding() {
  // The route requires a finished onboarding, like every dashboard part.
  db.seed('profiles', [{ id: OWNER.id, onboarding_completed_at: '2026-12-01T00:00:00Z' }])
}

describe('trade today', () => {
  it('a clinic sees today’s bookings and not tomorrow’s', async () => {
    completeOnboarding()
    const now = new Date()
    db.seed('customers', [{ id: 'c1', workspace_id: WS, full_name: 'بیمار الف' }])
    db.seed('appointments', [
      {
        id: 'a-today',
        workspace_id: WS,
        customer_id: 'c1',
        service_product_id: 's1',
        start_time: now.toISOString(),
        end_time: new Date(now.getTime() + 3600_000).toISOString(),
        status: 'scheduled',
        staff_employee_id: null,
        customer_snapshot: null,
      },
      {
        id: 'a-later',
        workspace_id: WS,
        customer_id: 'c1',
        service_product_id: 's1',
        start_time: new Date(now.getTime() + 3 * 86_400_000).toISOString(),
        end_time: new Date(now.getTime() + 3 * 86_400_000 + 3600_000).toISOString(),
        status: 'scheduled',
        staff_employee_id: null,
        customer_snapshot: null,
      },
    ])
    const res = await get('todayAppointments')
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().rows.map((r: { id: string }) => r.id)).toEqual(['a-today'])
    expect(res.json().rows[0].title).toContain('بیمار الف')
  })

  it('a goldsmith sees 24k as recorded and 21k/18k derived from it', async () => {
    completeOnboarding()
    db.seed('metal_rates', [
      {
        id: 'r1',
        workspace_id: WS,
        rate_date: '2026-12-05',
        rate_24k_minor_per_gram: 480000,
        created_at: '2026-12-05T08:00:00Z',
      },
    ])
    const res = await get('goldToday')
    expect(res.statusCode, res.body).toBe(200)
    expect(
      res
        .json()
        .rows.map((r: { title: string; money: { minor: number } }) => [r.title, r.money.minor]),
    ).toEqual([
      ['24', 480000],
      ['21', 420000],
      ['18', 360000],
    ])
  })

  it('a landlord sees the rent due this week and the overdue one, with the contract amount', async () => {
    completeOnboarding()
    db.seed('contracts', [
      { id: 'k1', workspace_id: WS, title: 'اجارهٔ دکان ۳', amount_minor: 1500000, currency: 'AFN' },
    ])
    db.seed('contract_obligations', [
      {
        id: 'o1',
        workspace_id: WS,
        contract_id: 'k1',
        kind: 'bill',
        period_key: '2026-11',
        due_date: '2020-01-01',
        status: 'pending',
      },
      {
        id: 'o2',
        workspace_id: WS,
        contract_id: 'k1',
        kind: 'bill',
        period_key: '2099-01',
        due_date: '2099-01-01',
        status: 'pending',
      },
      {
        id: 'o3',
        workspace_id: WS,
        contract_id: 'k1',
        kind: 'bill',
        period_key: '2026-10',
        due_date: '2020-01-01',
        status: 'completed',
      },
    ])
    const res = await get('contractsDue')
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().rows).toEqual([
      expect.objectContaining({
        id: 'o1',
        title: 'اجارهٔ دکان ۳',
        status: 'overdue',
        money: { minor: 1500000, currency: 'AFN' },
      }),
    ])
  })

  it('a restaurant sees its open tables by name; an unknown part is a 400', async () => {
    completeOnboarding()
    db.seed('restaurant_tables', [{ id: 't1', workspace_id: WS, name: 'میز ۴' }])
    db.seed('table_sessions', [
      {
        id: 's1',
        workspace_id: WS,
        table_id: 't1',
        stage: 'ordered',
        guest_count: 3,
        opened_at: '2026-12-05T12:00:00Z',
        closed_at: null,
      },
      {
        id: 's2',
        workspace_id: WS,
        table_id: 't1',
        stage: 'served',
        guest_count: 2,
        opened_at: '2026-12-05T10:00:00Z',
        closed_at: '2026-12-05T11:00:00Z',
      },
    ])
    const res = await get('openTables')
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().rows).toEqual([
      expect.objectContaining({ id: 's1', title: 'میز ۴', status: 'ordered', detail: '3' }),
    ])
    expect((await get('everything')).statusCode).toBe(400)
  })
})
