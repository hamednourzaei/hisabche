import { computeFuelVarianceMilli, SPECIALIZED_VERTICAL_CAPABILITIES } from '@hisabche/validation'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestDb, createTestEngine, TEST_USER_ID, TEST_WORKSPACE_ID } from './test-db'

const QUEUED = { 'x-hisabche-queue': '1', 'x-hisabche-user-id': TEST_USER_ID }

describe('Local-Engine SQLite Vertical Operations (all 13 capabilities)', () => {
  let db: ReturnType<typeof createTestDb>
  let engine: ReturnType<typeof createTestEngine>

  beforeEach(() => {
    db = createTestDb()
    engine = createTestEngine(db)
  })

  it('persists, replays idempotently, queues sync, and updates status for all 13 capabilities', async () => {
    for (const cap of SPECIALIZED_VERTICAL_CAPABILITIES) {
      const metadata =
        cap === 'health_data_access'
          ? { accessReason: 'Patient follow-up' }
          : cap === 'fuel_tank_reconciliation'
            ? {
                varianceMilli: computeFuelVarianceMilli({
                  openingDipMilli: 500000,
                  closingDipMilli: 348000,
                  meteredSalesMilli: 150000,
                }),
              }
            : { source: 'local-sqlite' }

      const first = await engine.request<{ data: { id: string; capabilityKey: string } }>({
        method: 'POST',
        path: '/vertical-ops',
        headers: QUEUED,
        body: {
          capabilityKey: cap,
          referenceCode: `LOC-${cap}`,
          title: `Local ${cap}`,
          amountMinor: 1200,
          currency: 'AFN',
          quantityMilli: 2000,
          metadata,
          clientRequestId: `local-${cap}-1`,
        },
      })
      expect(first.status, cap).toBe(201)
      expect(first.data.data.capabilityKey).toBe(cap)

      // Idempotent replay returns same id without duplicate row or queue entry
      const replay = await engine.request<{ data: { id: string } }>({
        method: 'POST',
        path: '/vertical-ops',
        body: {
          capabilityKey: cap,
          referenceCode: `LOC-${cap}`,
          title: `Local ${cap}`,
          metadata,
          clientRequestId: `local-${cap}-1`,
        },
      })
      expect(replay.data.data.id).toBe(first.data.data.id)
    }

    const list = await engine.request<{ data: Array<{ id: string; capabilityKey: string }> }>({
      method: 'GET',
      path: '/vertical-ops',
    })
    expect(list.status).toBe(200)
    expect(list.data.data).toHaveLength(SPECIALIZED_VERTICAL_CAPABILITIES.length)

    const queuedCount = db.get<{ cnt: number }>(
      `SELECT count(*) AS cnt FROM sync_queue WHERE entity = 'local_vertical_ops'`,
    )
    expect(queuedCount?.cnt).toBe(SPECIALIZED_VERTICAL_CAPABILITIES.length)

    const opticalId = list.data.data.find((r) => r.capabilityKey === 'optical_prescription')!.id
    const updated = await engine.request<{
      data: { status: string; metadata: { notes?: string } }
    }>({
      method: 'PATCH',
      path: `/vertical-ops/${opticalId}`,
      body: { status: 'completed', notes: 'Verified PD' },
    })
    expect(updated.status).toBe(200)
    expect(updated.data.data.status).toBe('completed')
    expect(updated.data.data.metadata.notes).toBe('Verified PD')
  })

  it('isolates vertical records by workspace_id and refuses foreign workspace headers', async () => {
    const secondWs = '99999999-9999-4999-8999-999999999999'

    await engine.request({
      method: 'POST',
      path: '/vertical-ops',
      body: { capabilityKey: 'laundry_item_tracking', referenceCode: 'LND-1', title: 'Coat' },
    })

    // Seed a record directly under another workspace_id to verify WHERE workspace_id filtering
    db.run(
      `INSERT INTO local_vertical_ops (id, workspace_id, capability_key, reference_code, title, status, event_date, metadata_json, created_at, updated_at)
       VALUES ('88888888-8888-4888-8888-888888888888', ?, 'laundry_item_tracking', 'LND-2', 'Other Coat', 'open', '2026-11-29', '{}', '2026-11-29T00:00:00Z', '2026-11-29T00:00:00Z')`,
      [secondWs],
    )

    const otherList = await engine.request({
      method: 'GET',
      path: '/vertical-ops',
      headers: { 'x-workspace-id': secondWs },
    })
    expect(otherList.status).toBe(403)

    const sameList = await engine.request<{ data: Array<{ referenceCode: string }> }>({
      method: 'GET',
      path: '/vertical-ops',
      headers: { 'x-workspace-id': TEST_WORKSPACE_ID },
    })
    expect(sameList.status).toBe(200)
    expect(sameList.data.data).toHaveLength(1)
    expect(sameList.data.data[0]?.referenceCode).toBe('LND-1')
  })
})
