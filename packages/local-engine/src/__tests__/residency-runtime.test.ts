import { describe, expect, it } from 'vitest'
import { ResidencyRuntimeController } from '../sync/residency-runtime'

describe('G5 — ResidencyRuntimeController', () => {
  it('enforces full CLOUD -> HYDRATING_TO_DEVICE -> DEVICE -> RETURNING_TO_CLOUD -> CLOUD lifecycle', () => {
    const ctrl = new ResidencyRuntimeController()
    const ws = 'ws-residency-1'

    expect(ctrl.getState(ws)).toBe('CLOUD')

    // Fails closed when ownerPermission is false
    const denied = ctrl.startHydration(ws, {
      ownerPermission: false,
      deviceTrusted: true,
      entitlementValid: true,
      storageVerified: true,
      recoverableBackupCreated: true,
    })
    expect(denied).toEqual({ allowed: false, reason: 'OWNER_PERMISSION_REQUIRED' })
    expect(ctrl.getState(ws)).toBe('CLOUD')

    // Valid transition to HYDRATING_TO_DEVICE
    expect(
      ctrl.startHydration(ws, {
        ownerPermission: true,
        deviceTrusted: true,
        entitlementValid: true,
        storageVerified: true,
        recoverableBackupCreated: true,
      }),
    ).toEqual({ allowed: true, nextState: 'HYDRATING_TO_DEVICE' })

    // Complete hydration -> DEVICE
    expect(
      ctrl.completeHydration(ws, {
        snapshotHashVerified: true,
        requiredDataVerified: true,
        pendingLocalOpsPreserved: true,
      }),
    ).toEqual({ allowed: true, nextState: 'DEVICE' })

    // Start return -> RETURNING_TO_CLOUD
    expect(
      ctrl.startReturnToCloud(ws, {
        ownerPermission: true,
        localBackupCreated: true,
        localIntegrityVerified: true,
        pendingOutboxValidated: true,
      }),
    ).toEqual({ allowed: true, nextState: 'RETURNING_TO_CLOUD' })

    // Complete return -> CLOUD
    expect(
      ctrl.completeReturnToCloud(ws, {
        snapshotHashVerified: true,
        dryRunSucceeded: true,
        unresolvedConflictsCount: 0,
        financialInvariantsReconciled: true,
      }),
    ).toEqual({ allowed: true, nextState: 'CLOUD' })
  })

  it('quarantines failing aggregate without blocking unrelated aggregates', () => {
    const ctrl = new ResidencyRuntimeController()
    const decision = ctrl.quarantineDecision('invoice:inv-1', 5, false, 5)
    expect(decision.quarantined).toBe(true)
    expect(decision.blockUnrelatedAggregates).toBe(false)
    expect(decision.reason).toBe('MAX_RETRIES_EXCEEDED')
  })
})
