// ============================================
// packages/local-engine/src/sync/residency-runtime.ts
//
// G5: Runtime consumer for @hisabche/validation residency-lifecycle.
// Manages per-workspace residency transitions (CLOUD <-> DEVICE) and
// aggregate quarantine decisions during offline-to-online sync.
// ============================================

import {
  evaluateAggregateQuarantine,
  transitionCloudToHydrating,
  transitionDeviceToReturning,
  transitionHydratingToDevice,
  transitionReturningToCloud,
  type AggregateQuarantineDecision,
  type CompleteHydrationGuards,
  type CompleteReturnToCloudGuards,
  type HydrateToDeviceGuards,
  type ResidencyState,
  type ResidencyTransitionResult,
  type ReturnToCloudGuards,
} from '@hisabche/validation'

export class ResidencyRuntimeController {
  private readonly states = new Map<string, ResidencyState>()

  getState(workspaceId: string): ResidencyState {
    return this.states.get(workspaceId) ?? 'CLOUD'
  }

  private apply(workspaceId: string, res: ResidencyTransitionResult): ResidencyTransitionResult {
    if (res.allowed) {
      this.states.set(workspaceId, res.nextState)
    }
    return res
  }

  startHydration(workspaceId: string, guards: HydrateToDeviceGuards): ResidencyTransitionResult {
    return this.apply(workspaceId, transitionCloudToHydrating(this.getState(workspaceId), guards))
  }

  completeHydration(
    workspaceId: string,
    guards: CompleteHydrationGuards,
  ): ResidencyTransitionResult {
    return this.apply(workspaceId, transitionHydratingToDevice(this.getState(workspaceId), guards))
  }

  startReturnToCloud(workspaceId: string, guards: ReturnToCloudGuards): ResidencyTransitionResult {
    return this.apply(workspaceId, transitionDeviceToReturning(this.getState(workspaceId), guards))
  }

  completeReturnToCloud(
    workspaceId: string,
    guards: CompleteReturnToCloudGuards,
  ): ResidencyTransitionResult {
    return this.apply(workspaceId, transitionReturningToCloud(this.getState(workspaceId), guards))
  }

  quarantineDecision(
    aggregateKey: string,
    failureCount: number,
    isPermanentValidationError: boolean,
    maxRetries?: number,
  ): AggregateQuarantineDecision {
    return evaluateAggregateQuarantine(
      aggregateKey,
      failureCount,
      isPermanentValidationError,
      maxRetries,
    )
  }
}
