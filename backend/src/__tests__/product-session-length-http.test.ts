// A service's usual length (5 Dec 2026), over real HTTP: stored on create, read
// back on GET, editable, refused on goods and out of range.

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
const create = (payload: Record<string, unknown>) =>
  app.inject({ method: 'POST', url: '/api/products', headers, payload })

describe('product session length', () => {
  it('a service keeps its usual length, and GET reads it back', async () => {
    const created = await create({
      name: 'کلاس خصوصی انگلیسی',
      offeringType: 'service',
      sellPrice: 500,
      quantity: 0,
      sessionDurationMin: 60,
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json().data ?? created.json()).id as string
    expect(db.rows('products').find((row) => row.id === id)?.session_duration_min).toBe(60)

    const read = await app.inject({ method: 'GET', url: `/api/products/${id}`, headers })
    expect(read.statusCode, read.body).toBe(200)
    expect(JSON.stringify(read.json())).toContain('"sessionDurationMin":60')
  })

  it('the length can be changed and cleared', async () => {
    const created = await create({
      name: 'جلسهٔ ترجمه',
      offeringType: 'service',
      quantity: 0,
      sessionDurationMin: 60,
    })
    const id = (created.json().data ?? created.json()).id as string
    const changed = await app.inject({
      method: 'PATCH',
      url: `/api/products/${id}`,
      headers,
      payload: { sessionDurationMin: 90 },
    })
    expect(changed.statusCode, changed.body).toBe(200)
    expect(db.rows('products').find((row) => row.id === id)?.session_duration_min).toBe(90)
    await app.inject({
      method: 'PATCH',
      url: `/api/products/${id}`,
      headers,
      payload: { sessionDurationMin: null },
    })
    expect(db.rows('products').find((row) => row.id === id)?.session_duration_min).toBeNull()
  })

  it('goods never carry a length; a length outside 5–1440 is refused', async () => {
    const goods = await create({ name: 'کتاب', quantity: 0, sessionDurationMin: 60 })
    expect(goods.statusCode).toBe(400)
    expect(goods.body).toContain('SESSION_LENGTH_ONLY_FOR_SERVICES')
    expect(db.rows('products')).toHaveLength(0)

    const tooLong = await create({
      name: 'کلاس',
      offeringType: 'service',
      quantity: 0,
      sessionDurationMin: 2000,
    })
    expect(tooLong.statusCode).toBe(400)
    // The route's schema refuses it before the service (5 Dec 2026).
    expect(tooLong.body).toContain('sessionDurationMin')
    expect(db.rows('products')).toHaveLength(0)
  })

  it('a product without a stated length is not given one', async () => {
    const created = await create({ name: 'کلاس', offeringType: 'service', quantity: 0 })
    const id = (created.json().data ?? created.json()).id as string
    expect(db.rows('products').find((row) => row.id === id)).not.toHaveProperty(
      'session_duration_min',
    )
  })
})
