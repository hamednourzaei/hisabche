// ============================================
// backend/src/__tests__/table-service-http.test.ts
//
// V8 Wave 4 — the restaurant floor routes over REAL HTTP (buildServer +
// app.inject). `table_service` is still a REQUESTED-only connection for
// restaurant/cafe (the web UI chain is not complete), so the honest current
// contract is:
//
//   - no token                       → 401 on every route
//   - restaurant / cafe workspace    → 403 CAPABILITY_NOT_ENABLED, state REQUESTED
//   - any other industry             → 403 CAPABILITY_NOT_ENABLED, state DISABLED
//
// The positive domain path (seating, idempotent retry, forward-only kitchen
// stage, cross-tenant 404) is proven on real PostgreSQL 17 by
// `restaurant-tables-01.pg.test.ts`; this file proves the HTTP boundary never
// lets a workspace without the capability reach that domain code.
// ============================================

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { IndustryKey } from '@hisabche/validation'

import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER = { id: '11111111-1111-4111-8111-111111111111', token: '[REDACTED]' }

const WS = {
  restaurant: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  cafe: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
  mechanic: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
  retail: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4',
} as const

const users = new Map<string, { id: string }>([[OWNER.token, { id: OWNER.id }]])

vi.mock('../db', () => createFakeDb(db, users))

let app: FastifyInstance

const headersFor = (workspaceId: string) => ({
  authorization: `Bearer ${OWNER.token}`,
  'x-workspace-id': workspaceId,
})

function seedWorld() {
  db.tables.clear()
  db.failures.clear()
  db.rpcs.clear()
  db.queries.length = 0

  const industries: Array<[string, IndustryKey]> = [
    [WS.restaurant, 'restaurant'],
    [WS.cafe, 'cafe'],
    [WS.mechanic, 'mechanic'],
    [WS.retail, 'retail'],
  ]

  db.seed(
    'workspaces',
    industries.map(([id, industry]) => ({
      id,
      name: id,
      base_currency: 'AFN',
      business_types: [industry],
    })),
  )

  for (const [id] of industries) {
    db.seed('workspace_members', [
      {
        id: fakeId('wm'),
        workspace_id: id,
        user_id: OWNER.id,
        role: 'owner',
        has_access: true,
        suspended_at: null,
        joined_at: '2026-01-01T00:00:00Z',
      },
    ])
  }
}

/** Every route with a well-formed payload, so a 400 can never mask the gate. */
const ROUTES = [
  ['GET', '/api/table-service/tables', undefined],
  ['POST', '/api/table-service/tables', { name: 'T1', seats: 4 }],
  ['GET', '/api/table-service/sessions', undefined],
  [
    'POST',
    '/api/table-service/sessions',
    { tableId: '11111111-1111-4111-8111-111111111111', guests: 2 },
  ],
  [
    'PATCH',
    '/api/table-service/sessions/11111111-1111-4111-8111-111111111111',
    { stage: 'ordered' },
  ],
  ['DELETE', '/api/table-service/sessions/11111111-1111-4111-8111-111111111111', undefined],
] as const

beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})

afterAll(async () => {
  await app?.close()
})

describe('V8 Wave 4 — table-service HTTP authorization boundary', () => {
  beforeEach(() => {
    seedWorld()
  })

  it('rejects every floor route without a token (401)', async () => {
    for (const [method, url, payload] of ROUTES) {
      const res = await app.inject({
        method,
        url,
        ...(payload === undefined ? {} : { payload }),
      })
      expect(res.statusCode, `${method} ${url}`).toBe(401)
    }
  })

  it('denies a restaurant workspace with the exact REQUESTED contract while the UI chain is incomplete', async () => {
    for (const [method, url, payload] of ROUTES) {
      const res = await app.inject({
        method,
        url,
        headers: headersFor(WS.restaurant),
        ...(payload === undefined ? {} : { payload }),
      })
      expect(res.statusCode, `${method} ${url}`).toBe(403)
      expect(res.json()).toMatchObject({
        code: 'CAPABILITY_NOT_ENABLED',
        capability: 'table_service',
        state: 'REQUESTED',
      })
    }
  })

  it('denies a cafe workspace the same way (requested, not enabled)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/table-service/tables',
      headers: headersFor(WS.cafe),
    })
    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({
      code: 'CAPABILITY_NOT_ENABLED',
      capability: 'table_service',
      state: 'REQUESTED',
    })
  })

  it('denies unrelated industries with state DISABLED — a hardware shop cannot open a floor', async () => {
    for (const ws of [WS.mechanic, WS.retail]) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/table-service/sessions',
        headers: headersFor(ws),
        payload: { tableId: '11111111-1111-4111-8111-111111111111', guests: 2 },
      })
      expect(res.statusCode).toBe(403)
      expect(res.json()).toMatchObject({
        code: 'CAPABILITY_NOT_ENABLED',
        capability: 'table_service',
        state: 'DISABLED',
      })
    }
  })

  it('never reaches the domain RPC while the capability gate is closed', async () => {
    let rpcCalls = 0
    for (const name of [
      'restaurant_table_create',
      'table_session_open',
      'table_session_advance',
      'table_session_close',
    ]) {
      db.rpc(name, () => {
        rpcCalls += 1
        return {}
      })
    }

    for (const [method, url, payload] of ROUTES) {
      await app.inject({
        method,
        url,
        headers: headersFor(WS.restaurant),
        ...(payload === undefined ? {} : { payload }),
      })
    }
    expect(rpcCalls).toBe(0)
  })
})
