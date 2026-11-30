// ============================================
// backend/src/__tests__/wave1-route-gates.test.ts
//
// V8 Wave 1 — the families that had a permission but no industry gate, driven
// through REAL HTTP (buildServer + app.inject) against the real routes, guards
// and services:
//
//   /api/operations/batches* , /expiry , /lot-trail   → batch_expiry
//   /api/operations/serials*                          → serialized_items
//   /api/operations/timesheets*                       → project_costing / timesheet_billing
//   PATCH /api/vertical-ops/:id                       → the RECORD's own capability
//
// Negative cases assert the exact 403 contract (`state: DISABLED | REQUESTED`),
// and the vertical-ops PATCH proves a cross-tenant id is a 404 before any
// capability answer — it never leaks that the row exists.
// ============================================

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { VERTICAL_CAPABILITY_SPECS, type IndustryKey } from '@hisabche/validation'

import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER = { id: '11111111-1111-4111-8111-111111111111', token: 'token-wave1-owner' }

const WS = {
  retail: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  grocery: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
  watches: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
  construction: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4',
  clinic: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5',
  mechanic: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6',
  bakery: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7',
  pharmacy: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8',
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
    [WS.retail, 'retail'],
    [WS.grocery, 'grocery'],
    [WS.watches, 'watches'],
    [WS.construction, 'construction'],
    [WS.clinic, 'clinic'],
    [WS.mechanic, 'mechanic'],
    [WS.bakery, 'bakery'],
    [WS.pharmacy, 'pharmacy'],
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

function seedVerticalRecord(
  workspaceId: string,
  capabilityKey: 'clinical_record' | 'pharmacy_dispensing',
): string {
  const id = fakeId('vor')
  db.seed('vertical_operation_records', [
    {
      id,
      workspace_id: workspaceId,
      capability_key: capabilityKey,
      reference_code: 'REF-1',
      title: 'Recorded on the canonical vertical core',
      party_id: null,
      related_record_id: null,
      amount_minor: null,
      currency: null,
      quantity_milli: null,
      status: VERTICAL_CAPABILITY_SPECS[capabilityKey].defaultStatus,
      event_date: '2026-11-01',
      metadata: {},
      created_by: OWNER.id,
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-01T00:00:00Z',
      deleted_at: null,
    },
  ])
  return id
}

beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})

afterAll(async () => {
  await app?.close()
})

describe('V8 Wave 1 — route-family capability gates over real HTTP', () => {
  beforeEach(() => {
    seedWorld()
  })

  it('gates the batch family on batch_expiry and reports WHY it was denied', async () => {
    const retail = await app.inject({
      method: 'GET',
      url: '/api/operations/batches',
      headers: headersFor(WS.retail),
    })
    expect(retail.statusCode).toBe(403)
    expect(retail.json()).toMatchObject({
      code: 'CAPABILITY_NOT_ENABLED',
      capability: 'batch_expiry',
      state: 'DISABLED',
    })

    // A bakery names the need but the trade-level chain is not proven yet.
    const bakery = await app.inject({
      method: 'GET',
      url: '/api/operations/batches',
      headers: headersFor(WS.bakery),
    })
    expect(bakery.statusCode).toBe(403)
    expect(bakery.json()).toMatchObject({ code: 'CAPABILITY_NOT_ENABLED', state: 'REQUESTED' })

    // A grocery (batch_expiry enabled) passes the capability gate.
    const grocery = await app.inject({
      method: 'GET',
      url: '/api/operations/batches',
      headers: headersFor(WS.grocery),
    })
    expect(grocery.statusCode).not.toBe(403)
  })

  it('gates every serial transition on serialized_items', async () => {
    // Fastify validates the body before `preHandler`, so the write cases carry a
    // well-formed payload: the assertion must be about the capability, not a 400.
    const cases = [
      ['GET', '/api/operations/serials', undefined],
      ['GET', '/api/operations/serials/holds', undefined],
      [
        'POST',
        '/api/operations/serials/issue',
        { invoiceId: fakeId('invoice'), productId: fakeId('product'), serialNumbers: ['SN-1'] },
      ],
      ['POST', '/api/operations/serials/holds/release-expired', {}],
    ] as const

    for (const [method, url, payload] of cases) {
      const res = await app.inject({
        method,
        url,
        headers: headersFor(WS.retail),
        ...(payload === undefined ? {} : { payload }),
      })
      expect(res.statusCode, `${method} ${url}`).toBe(403)
      expect(res.json()).toMatchObject({
        code: 'CAPABILITY_NOT_ENABLED',
        capability: 'serialized_items',
      })
    }

    const watches = await app.inject({
      method: 'GET',
      url: '/api/operations/serials',
      headers: headersFor(WS.watches),
    })
    expect(watches.statusCode).not.toBe(403)
  })

  it('gates project timesheets on project_costing and billing on timesheet_billing', async () => {
    const projectId = fakeId('project')

    const retail = await app.inject({
      method: 'GET',
      url: `/api/operations/timesheets/${projectId}`,
      headers: headersFor(WS.retail),
    })
    expect(retail.statusCode).toBe(403)
    expect(retail.json()).toMatchObject({ capability: 'project_costing' })

    const construction = await app.inject({
      method: 'GET',
      url: `/api/operations/timesheets/${projectId}`,
      headers: headersFor(WS.construction),
    })
    expect(construction.statusCode).not.toBe(403)

    const retailBilling = await app.inject({
      method: 'GET',
      url: `/api/operations/timesheets/${projectId}/profitability`,
      headers: headersFor(WS.retail),
    })
    expect(retailBilling.statusCode).toBe(403)
    expect(retailBilling.json()).toMatchObject({ capability: 'timesheet_billing' })
  })

  it('keeps budgets shared core: no industry gate on /budgets', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/operations/budgets',
      headers: headersFor(WS.retail),
    })
    expect(res.statusCode).not.toBe(403)
  })
})

describe('V8 Wave 1 — vertical-ops PATCH authorizes the record it actually touches', () => {
  beforeEach(() => {
    seedWorld()
  })

  it('answers 404 for a record that lives in another workspace', async () => {
    const clinicRecord = seedVerticalRecord(WS.clinic, 'clinical_record')
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/vertical-ops/${clinicRecord}`,
      headers: headersFor(WS.mechanic),
      payload: { status: VERTICAL_CAPABILITY_SPECS.clinical_record.allowedStatuses[0] },
    })
    expect(res.statusCode).toBe(404)
    expect(res.json()).toMatchObject({ code: 'NOT_FOUND' })
  })

  it('denies a record whose own capability the workspace does not hold (no any-of bypass)', async () => {
    // Mechanic holds `work_queue_sla`/`warranty_claims`, but the ROW is a clinical
    // record. The old any-of check over all thirteen capabilities let this pass.
    const mechanicRecord = seedVerticalRecord(WS.mechanic, 'clinical_record')
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/vertical-ops/${mechanicRecord}`,
      headers: headersFor(WS.mechanic),
      payload: { status: VERTICAL_CAPABILITY_SPECS.clinical_record.allowedStatuses[0] },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({
      code: 'CAPABILITY_NOT_ENABLED',
      capability: 'clinical_record',
    })
  })

  it('allows the workspace that does hold the record capability', async () => {
    const recordId = seedVerticalRecord(WS.clinic, 'clinical_record')
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/vertical-ops/${recordId}`,
      headers: headersFor(WS.clinic),
      payload: { status: VERTICAL_CAPABILITY_SPECS.clinical_record.allowedStatuses[0] },
    })
    expect(res.statusCode).not.toBe(403)
    expect(res.statusCode).not.toBe(404)
  })
})
