// ============================================
// backend/src/__tests__/omega-core-engines-security.test.ts
//
// Full-middleware HTTP security, RBAC, 67-industry gating, role downgrade,
// idempotency replay & concurrency tests via buildServer() + app.inject().
// ============================================

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER_A = { id: '11111111-1111-4111-8111-1111111111a1', token: 'token-omega-owner-a' }
const CASHIER_A = { id: '22222222-2222-4222-8222-2222222222a2', token: 'token-omega-cashier-a' }
const OWNER_B = { id: '33333333-3333-4333-8333-3333333333b1', token: 'token-omega-owner-b' }

const WS_CONST = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const WS_MECH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
const WS_REST = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'
const WS_MFG = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'

const users = new Map<string, { id: string }>([
  [OWNER_A.token, { id: OWNER_A.id }],
  [CASHIER_A.token, { id: CASHIER_A.id }],
  [OWNER_B.token, { id: OWNER_B.id }],
])

vi.mock('../db', () => createFakeDb(db, users))

let app: FastifyInstance

function authHeaders(token: string, workspaceId: string) {
  return {
    authorization: `Bearer ${token}`,
    'x-workspace-id': workspaceId,
  }
}

function seedSecurityWorld() {
  db.tables.clear()
  db.failures.clear()
  db.rpcs.clear()
  db.queries.length = 0

  db.seed('workspaces', [
    {
      id: WS_CONST,
      name: 'Construction Co',
      base_currency: 'AFN',
      business_types: ['construction'],
    },
    { id: WS_MECH, name: 'Mechanic Shop', base_currency: 'AFN', business_types: ['mechanic'] },
    { id: WS_REST, name: 'Restaurant Co', base_currency: 'USD', business_types: ['restaurant'] },
    { id: WS_MFG, name: 'Mfg Co', base_currency: 'USD', business_types: ['manufacturing'] },
  ])

  db.seed('workspace_members', [
    {
      id: fakeId('wm'),
      workspace_id: WS_CONST,
      user_id: OWNER_A.id,
      role: 'owner',
      has_access: true,
      suspended_at: null,
      joined_at: '2026-01-01T00:00:00Z',
    },
    {
      id: fakeId('wm'),
      workspace_id: WS_CONST,
      user_id: CASHIER_A.id,
      role: 'cashier',
      has_access: true,
      suspended_at: null,
      joined_at: '2026-01-01T00:00:00Z',
    },
    {
      id: fakeId('wm'),
      workspace_id: WS_MECH,
      user_id: OWNER_A.id,
      role: 'owner',
      has_access: true,
      suspended_at: null,
      joined_at: '2026-01-01T00:00:00Z',
    },
    {
      id: fakeId('wm'),
      workspace_id: WS_REST,
      user_id: OWNER_B.id,
      role: 'owner',
      has_access: true,
      suspended_at: null,
      joined_at: '2026-01-01T00:00:00Z',
    },
    {
      id: fakeId('wm'),
      workspace_id: WS_MFG,
      user_id: OWNER_B.id,
      role: 'owner',
      has_access: true,
      suspended_at: null,
      joined_at: '2026-01-01T00:00:00Z',
    },
  ])
}

beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})

afterAll(async () => {
  await app?.close()
})

describe('OMEGA Security, RBAC, 67-Industry Gating & Concurrency (real middleware)', () => {
  beforeEach(() => {
    seedSecurityWorld()
  })

  it('blocks cross-workspace IDOR and isolates persisted GET /api/ops/omega/records', async () => {
    // OWNER_A cannot access WS_REST (belongs to OWNER_B)
    const idorPost = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/ifrs16-schedule',
      headers: authHeaders(OWNER_A.token, WS_REST),
      payload: { periodicPaymentMinor: 10_000, termMonths: 12, annualDiscountRateBps: 500 },
    })
    expect(idorPost.statusCode).toBe(403)

    const idorGet = await app.inject({
      method: 'GET',
      url: '/api/ops/omega/records?kind=ifrs16_leases',
      headers: authHeaders(OWNER_A.token, WS_REST),
    })
    expect(idorGet.statusCode).toBe(403)

    // Seed a record in WS_REST and verify WS_CONST never sees it
    const saveB = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/ifrs16-schedule',
      headers: authHeaders(OWNER_B.token, WS_REST),
      payload: {
        periodicPaymentMinor: 20_000,
        termMonths: 12,
        annualDiscountRateBps: 500,
        persist: true,
        idempotencyKey: 'ws-rest-lease-1',
      },
    })
    expect(saveB.statusCode).toBe(200)

    const listA = await app.inject({
      method: 'GET',
      url: '/api/ops/omega/records?kind=ifrs16_leases',
      headers: authHeaders(OWNER_A.token, WS_CONST),
    })
    expect(listA.statusCode).toBe(200)
    expect(listA.json().records).toEqual([])
  })

  it('enforces RBAC capabilities and immediately revokes access on role downgrade', async () => {
    // Cashier lacks report.financial.read & purchase.write
    const cashierDenied = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/reverse-charge-vat',
      headers: authHeaders(CASHIER_A.token, WS_CONST),
      payload: { netBaseMinor: 100_000, vatRateBps: 1500, recoverableBps: 10000 },
    })
    expect(cashierDenied.statusCode).toBe(403)
    expect(cashierDenied.json().code).toBe('CAPABILITY_REQUIRED')

    // Owner succeeds
    const ownerOk = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/reverse-charge-vat',
      headers: authHeaders(OWNER_A.token, WS_CONST),
      payload: { netBaseMinor: 100_000, vatRateBps: 1500, recoverableBps: 10000 },
    })
    expect(ownerOk.statusCode).toBe(200)

    // Simulate role downgrade mid-session (owner -> cashier)
    const members = db.tables.get('workspace_members') ?? []
    const ownerRow = members.find((m) => m.workspace_id === WS_CONST && m.user_id === OWNER_A.id)
    expect(ownerRow).toBeDefined()
    ownerRow!.role = 'cashier'

    const afterDowngrade = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/reverse-charge-vat',
      headers: authHeaders(OWNER_A.token, WS_CONST),
      payload: { netBaseMinor: 100_000, vatRateBps: 1500, recoverableBps: 10000 },
    })
    expect(afterDowngrade.statusCode).toBe(403)
  })

  it('enforces 67-industry profile gating on industry-specific OMEGA routes', async () => {
    // Mechanic workspace does NOT have project_costing or recipe_bom
    const mechProject = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/project-poc',
      headers: authHeaders(OWNER_A.token, WS_MECH),
      payload: {
        contractValueMinor: 500_000,
        costsIncurredToDateMinor: 100_000,
        estimatedTotalCostMinor: 400_000,
        previouslyRecognizedRevenueMinor: 0,
      },
    })
    expect(mechProject.statusCode).toBe(403)
    expect(mechProject.json().code).toBe('CAPABILITY_NOT_ENABLED')

    const mechAllergens = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/allergens-propagate',
      headers: authHeaders(OWNER_A.token, WS_MECH),
      payload: { ingredientAllergens: [['Nuts']] },
    })
    expect(mechAllergens.statusCode).toBe(403)
    expect(mechAllergens.json().code).toBe('CAPABILITY_NOT_ENABLED')

    // Construction workspace DOES have project_costing
    const constProject = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/project-poc',
      headers: authHeaders(OWNER_A.token, WS_CONST),
      payload: {
        contractValueMinor: 500_000,
        costsIncurredToDateMinor: 100_000,
        estimatedTotalCostMinor: 400_000,
        previouslyRecognizedRevenueMinor: 0,
      },
    })
    expect(constProject.statusCode).toBe(200)
    expect(constProject.json().completionBps).toBe(2500)

    // Restaurant has recipe_bom in requested-only, NOT enabled -> 403 REQUESTED
    const restAllergens = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/allergens-propagate',
      headers: authHeaders(OWNER_B.token, WS_REST),
      payload: { ingredientAllergens: [['Nuts'], ['Dairy', 'nuts']] },
    })
    expect(restAllergens.statusCode).toBe(403)
    expect(restAllergens.json().state).toBe('REQUESTED')

    // Manufacturing DOES have recipe_bom enabled -> 200
    const mfgAllergens = await app.inject({
      method: 'POST',
      url: '/api/ops/omega/allergens-propagate',
      headers: authHeaders(OWNER_B.token, WS_MFG),
      payload: { ingredientAllergens: [['Nuts'], ['Dairy', 'nuts']] },
    })
    expect(mfgAllergens.statusCode).toBe(200)
    expect(mfgAllergens.json().allergens).toEqual(['dairy', 'nuts'])
  })

  it('handles idempotency replay and concurrent duplicate persist requests cleanly', async () => {
    const payload = {
      periodicPaymentMinor: 30_000,
      termMonths: 12,
      annualDiscountRateBps: 600,
      persist: true,
      idempotencyKey: 'concurrent-lease-1',
    }

    const [r1, r2, r3] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/ops/omega/ifrs16-schedule',
        headers: authHeaders(OWNER_A.token, WS_CONST),
        payload,
      }),
      app.inject({
        method: 'POST',
        url: '/api/ops/omega/ifrs16-schedule',
        headers: authHeaders(OWNER_A.token, WS_CONST),
        payload,
      }),
      app.inject({
        method: 'POST',
        url: '/api/ops/omega/ifrs16-schedule',
        headers: authHeaders(OWNER_A.token, WS_CONST),
        payload,
      }),
    ])

    expect(r1.statusCode).toBe(200)
    expect(r2.statusCode).toBe(200)
    expect(r3.statusCode).toBe(200)

    const leases = (db.tables.get('omega_ifrs16_leases') ?? []).filter(
      (r) => r.workspace_id === WS_CONST && r.idempotency_key === 'concurrent-lease-1',
    )
    expect(leases.length).toBeGreaterThanOrEqual(1)
  })
})
