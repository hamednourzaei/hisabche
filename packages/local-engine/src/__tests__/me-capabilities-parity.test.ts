// The offline engine must advertise exactly the canonical capability set, and
// exactly what the signed-in local user holds.
//
// Two defects are guarded here:
//   1. a hardcoded capability list drifted from @hisabche/validation and hid 27
//      capabilities (calendar.*, publiclink.*, purchase.*, payroll.*, …) from
//      the offline owner;
//   2. /governance/my-capabilities answered «owner, every capability» to a
//      viewer, so the screen offered writes the engine refused with 403.
import { describe, expect, it } from 'vitest'

import { CAPABILITY_CONTRACTS, getCapabilityContract } from '@hisabche/validation'

import { createLocalEngine } from '../index'
import { ALL_CAPABILITIES, capabilitiesForRole } from '../routes/me'
import { createTestDb, TEST_USER_ID, TEST_WORKSPACE_ID } from './test-db'

describe('offline /me/capabilities parity', () => {
  it('advertises every canonical capability, not a stale copy', () => {
    expect([...ALL_CAPABILITIES].sort()).toEqual(Object.keys(CAPABILITY_CONTRACTS).sort())
  })

  it('every advertised capability resolves in the contract', () => {
    for (const capability of ALL_CAPABILITIES) {
      expect(getCapabilityContract(capability), capability).not.toBeNull()
    }
  })

  it('keeps the capabilities the old hardcoded list had dropped', () => {
    for (const capability of [
      'calendar.read',
      'calendar.manage',
      'publiclink.create',
      'publiclink.send',
      'purchase.write',
      'stocktake.complete',
      'payroll.post',
      'warehouse.manage',
    ]) {
      expect(ALL_CAPABILITIES, capability).toContain(capability)
    }
  })
})

describe('capabilities follow the local user role', () => {
  const WRITES = [
    'invoice.create',
    'payment.record',
    'ledger.post',
    'payroll.write',
    'member.manage',
    'warehouse.manage',
  ] as const

  it('the owner holds the whole canonical set', () => {
    expect(capabilitiesForRole('owner')).toEqual([...ALL_CAPABILITIES])
  })

  it('a viewer holds no write capability', () => {
    const held = capabilitiesForRole('viewer')
    for (const capability of WRITES) {
      expect(held, capability).not.toContain(capability)
    }
    expect(held.length).toBeLessThan(ALL_CAPABILITIES.length)
  })

  it('an unknown role holds nothing', () => {
    expect(capabilitiesForRole('nonsense')).toEqual([])
  })

  it('the endpoint reports the row role, not a constant', async () => {
    const viewerDb = createTestDb()
    viewerDb.run("UPDATE local_user SET role = 'viewer'")
    const viewerRes = await createLocalEngine(viewerDb).request({
      method: 'GET',
      path: '/governance/my-capabilities',
      headers: { 'x-workspace-id': TEST_WORKSPACE_ID, 'x-user-id': TEST_USER_ID },
    })
    expect(viewerRes.status).toBe(200)
    const viewer = viewerRes.data as { role: string; capabilities: string[] }
    expect(viewer.role).toBe('viewer')
    expect(viewer.capabilities).not.toContain('invoice.create')

    const ownerRes = await createLocalEngine(createTestDb()).request({
      method: 'GET',
      path: '/governance/my-capabilities',
      headers: { 'x-workspace-id': TEST_WORKSPACE_ID, 'x-user-id': TEST_USER_ID },
    })
    expect(ownerRes.status).toBe(200)
    const owner = ownerRes.data as { role: string; capabilities: string[] }
    expect(owner.role).toBe('owner')
    expect(owner.capabilities.sort()).toEqual([...ALL_CAPABILITIES].sort())
  })
})
