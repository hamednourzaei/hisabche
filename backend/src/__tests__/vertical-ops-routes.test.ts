import Fastify from 'fastify'
import { SPECIALIZED_VERTICAL_CAPABILITIES } from '@hisabche/validation'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const WS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const USER_A = '11111111-1111-4111-8111-111111111111'

let activeWorkspace = WS_A
let activeRole: 'owner' | 'manager' | 'seller' = 'owner'
const rows: Array<Record<string, unknown>> = []

vi.mock('../db', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'workspaces') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { business_types: null }, error: null }),
            }),
          }),
        }
      }
      if (table !== 'vertical_operation_records') {
        throw new Error(`unexpected table ${table}`)
      }
      const eqs: Array<[string, unknown]> = []
      let pendingUpdate: Record<string, unknown> | null = null
      let wantSingle = false

      const filterRows = () =>
        rows.filter(
          (r) =>
            eqs.every(([k, v]) => r[k] === v) &&
            (r.deleted_at === null || r.deleted_at === undefined),
        )

      const q: Record<string, unknown> = {
        select: () => q,
        eq: (col: string, val: unknown) => {
          eqs.push([col, val])
          return q
        },
        is: (col: string, val: unknown) => {
          eqs.push([col, val])
          return q
        },
        order: () => q,
        update: (patch: Record<string, unknown>) => {
          pendingUpdate = patch
          return q
        },
        maybeSingle: async () => {
          wantSingle = true
          const m = filterRows()
          return { data: m[0] ?? null, error: null }
        },
        single: async () => {
          wantSingle = true
          const m = filterRows()
          if (pendingUpdate && m[0]) Object.assign(m[0], pendingUpdate)
          return { data: m[0] ?? null, error: null }
        },
        then: (resolve: (v: unknown) => void) => {
          const m = filterRows()
          if (pendingUpdate) {
            for (const r of m) Object.assign(r, pendingUpdate)
          }
          resolve({ data: wantSingle ? (m[0] ?? null) : m, error: null })
        },
      }
      return q
    },
    rpc: async (fn: string, params: Record<string, unknown>) => {
      if (fn !== 'record_vertical_operation') throw new Error(`unexpected rpc ${fn}`)
      const existing = params.p_client_request_id
        ? rows.find(
            (r) =>
              r.workspace_id === params.p_workspace_id &&
              r.client_request_id === params.p_client_request_id,
          )
        : undefined
      if (existing) return { data: existing, error: null }

      const created = {
        id: `33333333-3333-4333-8333-${String(rows.length + 1).padStart(12, '0')}`,
        workspace_id: params.p_workspace_id,
        capability_key: params.p_capability_key,
        reference_code: params.p_reference_code,
        title: params.p_title,
        party_id: params.p_party_id,
        related_record_id: params.p_related_record_id,
        amount_minor: params.p_amount_minor,
        currency: params.p_currency,
        quantity_milli: params.p_quantity_milli,
        status: params.p_status,
        event_date: params.p_event_date ?? '2026-11-29',
        metadata: params.p_metadata ?? {},
        created_by: params.p_created_by,
        created_at: '2026-11-29T10:00:00.000Z',
        updated_at: '2026-11-29T10:00:00.000Z',
        deleted_at: null,
        client_request_id: params.p_client_request_id,
      }
      rows.push(created)
      return { data: created, error: null }
    },
  },
}))

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (req: { userId?: string }) => {
    req.userId = USER_A
  },
}))

vi.mock('../middleware/workspace.middleware', () => ({
  requireWorkspaceContext: async (req: {
    userId?: string
    tenancy?: { userId: string; workspaceId: string; role: string }
  }) => {
    req.tenancy = { userId: USER_A, workspaceId: activeWorkspace, role: activeRole }
  },
}))

vi.mock('../services/event-log.service', () => ({
  logBusinessEvent: vi.fn(async () => undefined),
}))

const { verticalOpsRoutes } = await import('../routes/vertical-ops.routes')

describe('verticalOpsRoutes HTTP contracts (all 13 capabilities)', () => {
  beforeEach(() => {
    activeWorkspace = WS_A
    activeRole = 'owner'
    rows.length = 0
  })

  async function build() {
    const app = Fastify()
    await app.register(verticalOpsRoutes)
    return app
  }

  it('creates, lists, and transitions status for every specialized capability', async () => {
    const app = await build()
    for (const cap of SPECIALIZED_VERTICAL_CAPABILITIES) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/vertical-ops',
        payload: {
          capabilityKey: cap,
          referenceCode: `REF-${cap}`,
          title: `Test ${cap}`,
          amountMinor: 2500,
          currency: 'AFN',
          quantityMilli: 1000,
          metadata: cap === 'health_data_access' ? { accessReason: 'Consultation' } : {},
          clientRequestId: `req-${cap}`,
        },
      })
      expect(res.statusCode, cap).toBe(201)
      expect(res.json().data.capabilityKey).toBe(cap)
    }

    const list = await app.inject({ method: 'GET', url: '/api/vertical-ops' })
    expect(list.statusCode).toBe(200)
    expect(list.json().data).toHaveLength(SPECIALIZED_VERTICAL_CAPABILITIES.length)

    const targetId = list
      .json()
      .data.find((r: { capabilityKey: string }) => r.capabilityKey === 'room_nights').id
    const patch = await app.inject({
      method: 'PATCH',
      url: `/api/vertical-ops/${targetId}`,
      payload: { status: 'settled', notes: 'Checked out' },
    })
    expect(patch.statusCode).toBe(200)
    expect(patch.json().data.status).toBe('settled')
  })

  it('refuses health_data_access without accessReason and isolates workspaces', async () => {
    const app = await build()
    const badHealth = await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: {
        capabilityKey: 'health_data_access',
        referenceCode: 'HDA-1',
        title: 'View chart',
      },
    })
    expect(badHealth.statusCode).toBe(400)

    const created = await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: {
        capabilityKey: 'print_job',
        referenceCode: 'PJ-1',
        title: 'Catalog',
      },
    })
    const id = created.json().data.id

    activeWorkspace = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const otherList = await app.inject({ method: 'GET', url: '/api/vertical-ops' })
    expect(otherList.json().data).toEqual([])

    const otherPatch = await app.inject({
      method: 'PATCH',
      url: `/api/vertical-ops/${id}`,
      payload: { status: 'completed' },
    })
    expect(otherPatch.statusCode).toBe(404)
  })

  it('authorizes protected verticals with their own permission, never invoice.*', async () => {
    const app = await build()

    activeRole = 'seller'
    const sellerClinical = await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: { capabilityKey: 'clinical_record', referenceCode: 'CL-1', title: 'Note' },
    })
    expect(sellerClinical.statusCode).toBe(403)
    expect(sellerClinical.json().code).toBe('CAPABILITY_REQUIRED')
    expect(sellerClinical.json().capability).toBe('clinical.write')
    expect(sellerClinical.json().requiredRole).toBe('manager')

    // The same seller may still record an ordinary sales vertical.
    const sellerPrint = await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: { capabilityKey: 'print_job', referenceCode: 'PJ-2', title: 'Catalog' },
    })
    expect(sellerPrint.statusCode).toBe(201)

    // A manager may write a clinical note but may not read the health-data audit trail.
    activeRole = 'manager'
    const managerClinical = await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: { capabilityKey: 'clinical_record', referenceCode: 'CL-2', title: 'Visit' },
    })
    expect(managerClinical.statusCode).toBe(201)

    const managerAudit = await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: {
        capabilityKey: 'health_data_access',
        referenceCode: 'HDA-2',
        title: 'View chart',
        metadata: { accessReason: 'Treatment' },
      },
    })
    expect(managerAudit.statusCode).toBe(403)
    expect(managerAudit.json().capability).toBe('health_data.audit')
    expect(managerAudit.json().requiredRole).toBe('owner')
  })

  it('hides protected rows from an unfiltered list the caller may not read', async () => {
    const app = await build()

    await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: { capabilityKey: 'clinical_record', referenceCode: 'CL-3', title: 'Visit' },
    })
    await app.inject({
      method: 'POST',
      url: '/api/vertical-ops',
      payload: { capabilityKey: 'print_job', referenceCode: 'PJ-3', title: 'Catalog' },
    })

    activeRole = 'seller'
    const list = await app.inject({ method: 'GET', url: '/api/vertical-ops' })
    expect(list.statusCode).toBe(200)
    expect(list.json().data.map((row: { capabilityKey: string }) => row.capabilityKey)).toEqual([
      'print_job',
    ])
  })
})
