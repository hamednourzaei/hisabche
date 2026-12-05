// POST/PATCH /api/products parse the body with the shared product schema
// (5 Dec 2026) — before this, the route cast it unchecked.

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
const patch = (id: string, payload: Record<string, unknown>) =>
  app.inject({ method: 'PATCH', url: `/api/products/${id}`, headers, payload })

describe('POST/PATCH /api/products check the body against the shared schema', () => {
  it('a missing name, a negative price or a text price is a 400 with the field, and nothing is written', async () => {
    for (const [payload, field] of [
      [{ sellPrice: 100 }, 'name'],
      [{ name: 'قلم', sellPrice: -5 }, 'sellPrice'],
      [{ name: 'قلم', buyPrice: 'صد' }, 'buyPrice'],
      [{ name: 'قلم', quantity: -1 }, 'quantity'],
      [{ name: 'قلم', offeringType: 'robot' }, 'offeringType'],
    ] as const) {
      const res = await create(payload)
      expect(res.statusCode, res.body).toBe(400)
      expect(res.json().code).toBe('VALIDATION_ERROR')
      expect(JSON.stringify(res.json().details)).toContain(field)
    }
    expect(db.rows('products')).toHaveLength(0)
  })

  it('a valid body still creates the product', async () => {
    const res = await create({ name: 'دفتر', sellPrice: 120, quantity: 0 })
    expect(res.statusCode, res.body).toBe(201)
    expect(db.rows('products')).toHaveLength(1)
  })

  it('PATCH refuses a bad field and leaves the row as it was', async () => {
    const res = await create({ name: 'دفتر', sellPrice: 120, quantity: 0 })
    const id = (res.json().data ?? res.json()).id as string
    const bad = await patch(id, { sellPrice: -1 })
    expect(bad.statusCode, bad.body).toBe(400)
    expect(bad.json().code).toBe('VALIDATION_ERROR')
    const good = await patch(id, { name: 'دفتر ۱۰۰ برگ' })
    expect(good.statusCode, good.body).toBe(200)
    expect(db.rows('products').find((row) => row.id === id)?.name).toBe('دفتر ۱۰۰ برگ')
  })
})
