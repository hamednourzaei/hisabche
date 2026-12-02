// ============================================
// packages/validation/src/schemas/residency-lifecycle.ts
//
// Offline-to-Online Data Residency & Per-Aggregate Quarantine Policy (§11.4, §12)
// ============================================

import { z } from 'zod'

export const RESIDENCY_STATES = [
  'CLOUD',
  'HYDRATING_TO_DEVICE',
  'DEVICE',
  'RETURNING_TO_CLOUD',
] as const

export type ResidencyState = (typeof RESIDENCY_STATES)[number]

export const residencyStateSchema = z.enum(RESIDENCY_STATES)

export interface HydrateToDeviceGuards {
  readonly ownerPermission: boolean
  readonly deviceTrusted: boolean
  readonly entitlementValid: boolean
  readonly storageVerified: boolean
  readonly recoverableBackupCreated: boolean
}

export interface CompleteHydrationGuards {
  readonly snapshotHashVerified: boolean
  readonly requiredDataVerified: boolean
  readonly pendingLocalOpsPreserved: boolean
}

export interface ReturnToCloudGuards {
  readonly ownerPermission: boolean
  readonly localBackupCreated: boolean
  readonly localIntegrityVerified: boolean
  readonly pendingOutboxValidated: boolean
}

export interface CompleteReturnToCloudGuards {
  readonly snapshotHashVerified: boolean
  readonly dryRunSucceeded: boolean
  readonly unresolvedConflictsCount: number
  readonly financialInvariantsReconciled: boolean
}

export type ResidencyTransitionResult =
  | { readonly allowed: true; readonly nextState: ResidencyState }
  | { readonly allowed: false; readonly reason: string }

export function transitionCloudToHydrating(
  current: ResidencyState,
  guards: HydrateToDeviceGuards,
): ResidencyTransitionResult {
  if (current !== 'CLOUD') {
    return { allowed: false, reason: `INVALID_SOURCE_STATE:${current}` }
  }
  if (!guards.ownerPermission) return { allowed: false, reason: 'OWNER_PERMISSION_REQUIRED' }
  if (!guards.deviceTrusted) return { allowed: false, reason: 'DEVICE_NOT_TRUSTED' }
  if (!guards.entitlementValid) return { allowed: false, reason: 'ENTITLEMENT_INVALID' }
  if (!guards.storageVerified) return { allowed: false, reason: 'LOCAL_STORAGE_UNVERIFIED' }
  if (!guards.recoverableBackupCreated) return { allowed: false, reason: 'BACKUP_REQUIRED' }
  return { allowed: true, nextState: 'HYDRATING_TO_DEVICE' }
}

export function transitionHydratingToDevice(
  current: ResidencyState,
  guards: CompleteHydrationGuards,
): ResidencyTransitionResult {
  if (current !== 'HYDRATING_TO_DEVICE') {
    return { allowed: false, reason: `INVALID_SOURCE_STATE:${current}` }
  }
  if (!guards.snapshotHashVerified) return { allowed: false, reason: 'SNAPSHOT_HASH_MISMATCH' }
  if (!guards.requiredDataVerified) return { allowed: false, reason: 'REQUIRED_DATA_INCOMPLETE' }
  if (!guards.pendingLocalOpsPreserved) {
    return { allowed: false, reason: 'PENDING_LOCAL_OPS_AT_RISK' }
  }
  return { allowed: true, nextState: 'DEVICE' }
}

export function transitionDeviceToReturning(
  current: ResidencyState,
  guards: ReturnToCloudGuards,
): ResidencyTransitionResult {
  if (current !== 'DEVICE') {
    return { allowed: false, reason: `INVALID_SOURCE_STATE:${current}` }
  }
  if (!guards.ownerPermission) return { allowed: false, reason: 'OWNER_PERMISSION_REQUIRED' }
  if (!guards.localBackupCreated) return { allowed: false, reason: 'LOCAL_BACKUP_REQUIRED' }
  if (!guards.localIntegrityVerified) return { allowed: false, reason: 'LOCAL_INTEGRITY_FAILED' }
  if (!guards.pendingOutboxValidated) return { allowed: false, reason: 'OUTBOX_VALIDATION_FAILED' }
  return { allowed: true, nextState: 'RETURNING_TO_CLOUD' }
}

export function transitionReturningToCloud(
  current: ResidencyState,
  guards: CompleteReturnToCloudGuards,
): ResidencyTransitionResult {
  if (current !== 'RETURNING_TO_CLOUD') {
    return { allowed: false, reason: `INVALID_SOURCE_STATE:${current}` }
  }
  if (!guards.snapshotHashVerified) return { allowed: false, reason: 'SNAPSHOT_HASH_MISMATCH' }
  if (!guards.dryRunSucceeded) return { allowed: false, reason: 'SERVER_DRY_RUN_FAILED' }
  if (guards.unresolvedConflictsCount > 0) {
    return { allowed: false, reason: 'UNRESOLVED_CONFLICTS_REMAIN' }
  }
  if (!guards.financialInvariantsReconciled) {
    return { allowed: false, reason: 'FINANCIAL_RECONCILIATION_FAILED' }
  }
  return { allowed: true, nextState: 'CLOUD' }
}

export interface AggregateQuarantineDecision {
  readonly aggregateKey: string
  readonly quarantined: boolean
  readonly blockUnrelatedAggregates: false
  readonly reason: 'PERMANENT_VALIDATION_ERROR' | 'MAX_RETRIES_EXCEEDED' | 'RETRYABLE'
}

export function evaluateAggregateQuarantine(
  aggregateKey: string,
  failureCount: number,
  isPermanentValidationError: boolean,
  maxRetries: number = 5,
): AggregateQuarantineDecision {
  if (isPermanentValidationError) {
    return {
      aggregateKey,
      quarantined: true,
      blockUnrelatedAggregates: false,
      reason: 'PERMANENT_VALIDATION_ERROR',
    }
  }
  if (failureCount >= maxRetries) {
    return {
      aggregateKey,
      quarantined: true,
      blockUnrelatedAggregates: false,
      reason: 'MAX_RETRIES_EXCEEDED',
    }
  }
  return {
    aggregateKey,
    quarantined: false,
    blockUnrelatedAggregates: false,
    reason: 'RETRYABLE',
  }
}
