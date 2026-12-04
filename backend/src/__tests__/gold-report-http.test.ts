// ============================================
// backend/src/__tests__/gold-report-http.test.ts
//
// Real Fastify HTTP test (buildServer + app.inject) for the gold weight/value
// report: GET /api/gold/report.
//
// The report is the last link the gold capabilities named as missing
// (GOLD_WEIGHT_VALUE_REPORT_NOT_WIRED). These assertions pin the numbers a
// jeweller reads: grams per karat, revenue, making charges, second-hand money,
// and a profit that stays «cannot be calculated» when the cost is unknown.
// ============================================

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER = { id: '11111111-1111-4111-8111-111111111111', token: 'token-gold-report' }
const SHOP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

const users = new Map<string, { id: string }>([[OWNER.token, { id: OWNER.id }]])

vi.mock('../db', () => createFakeDb(db, users))

let app: FastifyInstance

interface ReportRow {
  karat: number
  grossWeightMg: number | null
  netWeightMg: number
  revenueMinor: number | null
  costMinor: number | null
  makingChargeProfitMinor: number
  profitMinor: number | null
  secondHandTotalMinor: number
  operationCount: number
}

interface ReportBody {
  data: {
    ready: boolean
    baseCurrency: string
    groups: Array<{ currency: string; rows: ReportRow[] }>
  }
}

function resetWorld() {
  db.tables.clear()
  db.failures.clear()
  db.rpcs.clear()
  db.queries.length = 0

  db.seed('workspaces', [
    { id: SHOP, name: 'Kabul Jewellery', base_currency: 'AFN', time_zone: 'Asia/Kabul' },
    { id: OTHER, name: 'Other Jewellery', base_currency: 'AFN', time_zone: 'Asia/Kabul' },
  ])
  db.seed('workspace_members', [
    {
      id: fakeId('m'),
      workspace_id: SHOP,
      user_id: OWNER.id,
      role: 'owner',
      has_access: true,
      suspended_at: null,
      joined_at: '2026-01-01T00:00:00Z',
    },
  ])

  db.seed('gold_operations', [
    {
      id: fakeId('gop'),
      workspace_id: SHOP,
      operation_type: 'second_hand_purchase',
      karat: 18,
      input_weight_mg: 5_000,
      recovered_pure_mg: 5_000,
      net_credit_minor: 29_400,
      created_at: '2026-11-11T10:00:00Z',
    },
    {
      id: fakeId('gop'),
      workspace_id: SHOP,
      operation_type: 'melt_scrap',
      karat: 21,
      input_weight_mg: 10_000,
      recovered_pure_mg: 9_650,
      net_credit_minor: null,
      waste_cost_minor: 2_800,
      created_at: '2026-11-11T10:05:00Z',
    },
    {
      // Another tenant's operation: never in this workspace's report.
      id: fakeId('gop'),
      workspace_id: OTHER,
      operation_type: 'second_hand_purchase',
      karat: 24,
      input_weight_mg: 9_999,
      recovered_pure_mg: 9_999,
      net_credit_minor: 99_999,
      created_at: '2026-11-11T10:10:00Z',
    },
  ])

  db.seed('invoices', [
    {
      id: 'inv-sale-1',
      workspace_id: SHOP,
      type: 'sale',
      currency: 'AFN',
      status: 'paid',
      date: '2026-11-12T00:00:00Z',
    },
    {
      id: 'inv-purchase-1',
      workspace_id: SHOP,
      type: 'purchase',
      currency: 'AFN',
      status: 'paid',
      date: '2026-11-12T00:00:00Z',
    },
    {
      id: 'inv-cancelled-1',
      workspace_id: SHOP,
      type: 'sale',
      currency: 'AFN',
      status: 'cancelled',
      date: '2026-11-12T00:00:00Z',
    },
  ])

  db.seed('invoice_items', [
    {
      id: fakeId('line'),
      workspace_id: SHOP,
      invoice_id: 'inv-sale-1',
      total_price: 100,
      metal_purity_karat: 21,
      metal_net_weight_mg: 1_000,
      making_charge_minor: 800,
    },
    {
      id: fakeId('line'),
      workspace_id: SHOP,
      invoice_id: 'inv-purchase-1',
      total_price: 50,
      metal_purity_karat: 18,
      metal_net_weight_mg: 2_000,
      making_charge_minor: 700,
    },
    {
      // A cancelled invoice contributes nothing — not even its grams.
      id: fakeId('line'),
      workspace_id: SHOP,
      invoice_id: 'inv-cancelled-1',
      total_price: 999,
      metal_purity_karat: 22,
      metal_net_weight_mg: 7_000,
      making_charge_minor: 300,
    },
  ])
}

const headers = () => ({
  authorization: `Bearer ${OWNER.token}`,
  'x-workspace-id': SHOP,
})

beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})

afterAll(async () => {
  await app?.close()
})

beforeEach(() => {
  resetWorld()
})

describe('GET /api/gold/report', () => {
  it('reports grams and money per karat, with unknown cost keeping profit null', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/gold/report', headers: headers() })
    expect(res.statusCode, res.body).toBe(200)

    const body = res.json() as ReportBody
    expect(body.data.ready).toBe(true)
    expect(body.data.baseCurrency).toBe('AFN')
    expect(body.data.groups).toHaveLength(1)

    const group = body.data.groups[0]!
    expect(group.currency).toBe('AFN')
    const byKarat = new Map(group.rows.map((row) => [row.karat, row]))

    // 21K: a melt (10,000 mg in / 9,650 mg recovered) and one sale line.
    const k21 = byKarat.get(21)!
    expect(k21.operationCount).toBe(2)
    expect(k21.netWeightMg).toBe(10_650)
    // Gross exists for the melt but not for the invoice line: unknown, not 10,000.
    expect(k21.grossWeightMg).toBeNull()
    expect(k21.revenueMinor).toBe(100)
    // A sale's cost is the costing engine's, not this table's.
    expect(k21.costMinor).toBeNull()
    expect(k21.profitMinor).toBeNull()
    expect(k21.makingChargeProfitMinor).toBe(800)

    // 18K: the second-hand purchase (29,400 paid) and one supplier purchase line.
    const k18 = byKarat.get(18)!
    expect(k18.operationCount).toBe(2)
    // The purchase line records no gross weight, so the karat's gross is unknown
    // even though the second-hand operation alone had 5,000 mg.
    expect(k18.grossWeightMg).toBeNull()
    expect(k18.netWeightMg).toBe(7_000)
    expect(k18.secondHandTotalMinor).toBe(29_400)
    expect(k18.costMinor).toBe(29_450)
    // Nothing of 18K was sold, so revenue is a real zero — not «unknown».
    expect(k18.revenueMinor).toBe(0)
    // A purchase is not a loss, so a karat with no sale states no profit.
    expect(k18.profitMinor).toBeNull()

    // The cancelled invoice and the other tenant's 24K operation are absent.
    expect(byKarat.has(22)).toBe(false)
    expect(byKarat.has(24)).toBe(false)
  })

  it("never answers one workspace with another workspace's gold", async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/gold/report',
      headers: { authorization: `Bearer ${OWNER.token}`, 'x-workspace-id': OTHER },
    })
    // The owner is not a member of the other workspace.
    expect([403, 404]).toContain(res.statusCode)
  })
})
