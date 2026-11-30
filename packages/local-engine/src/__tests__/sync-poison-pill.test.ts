// ============================================
// packages/local-engine/src/__tests__/sync-poison-pill.test.ts
//
// V8 Wave 6 guard — a bad payload must not block the queue behind it.
//
// The outbox is a queue: if one mutation is permanently unacceptable (a payload
// the server will never take — schema violation, revoked permission, a row that
// no longer exists), every later mutation must still reach the server. A queue
// that retries the poison item forever, or that stops the batch on the first
// failure, silently strands the till: the seller keeps selling and nothing
// syncs again.
//
// The state machine already separates the two outcomes:
//
//   retryable_error → back to `local_pending` with a backoff window
//   rejected        → the terminal `rejected` state (quarantine)
//
// and `getDispatchablePending()` only ever returns `local_pending`, so a
// quarantined item cannot be picked up again. This test proves that contract
// end to end through `SyncBatchExecutor`, which is the code the device runs.
// ============================================

import { beforeEach, describe, expect, it } from 'vitest'

import { SyncBatchExecutor } from '../sync/bandwidth-aware-sync'
import { SyncStateMachine } from '../sync/sync-state-machine'
import { createTestDb, TEST_USER_ID, TEST_WORKSPACE_ID } from './test-db'

const ONLINE = { online: true, effectiveRttMs: 40, downlinkMbps: 20 } as const

describe('outbox poison-pill quarantine', () => {
  let db: ReturnType<typeof createTestDb>
  let stateMachine: SyncStateMachine

  beforeEach(() => {
    db = createTestDb()
    stateMachine = new SyncStateMachine(db)
  })

  function queue(clientId: string, entity = 'payment') {
    stateMachine.recordLocalCommit({
      clientId,
      entity,
      operation: 'create',
      userId: TEST_USER_ID,
      workspaceId: TEST_WORKSPACE_ID,
    })
  }

  function stateOf(clientId: string): string {
    const row = db.get<{ state: string }>(
      'SELECT state FROM sync_mutation_lifecycle WHERE client_id = ?',
      [clientId],
    )
    return row?.state ?? 'missing'
  }

  it('commits the healthy mutations in the same batch as the rejected one', async () => {
    queue('poison-1')
    queue('healthy-1')
    queue('healthy-2')

    const executor = new SyncBatchExecutor(stateMachine, {
      async sendBatch(items) {
        return items.map((item) =>
          item.clientId === 'poison-1'
            ? { clientId: item.clientId, status: 'rejected' as const, reason: 'SCHEMA_VIOLATION' }
            : { clientId: item.clientId, status: 'committed' as const },
        )
      },
    })

    const report = await executor.runCycle({
      workspaceId: TEST_WORKSPACE_ID,
      telemetry: ONLINE,
      nowMs: 1_700_000_000_000,
    })

    // The whole batch is settled in one cycle: the poison item does not stop it.
    expect(report.selectedCount).toBe(3)
    expect(report.rejectedCount).toBe(1)
    expect(report.committedCount).toBe(2)
    expect(report.requeuedCount).toBe(0)

    expect(stateOf('poison-1')).toBe('rejected')
    expect(stateOf('healthy-1')).toBe('server_committed')
    expect(stateOf('healthy-2')).toBe('server_committed')
  })

  it('never re-dispatches a quarantined payload on the next cycle', async () => {
    queue('poison-1')

    const sent: string[][] = []
    const executor = new SyncBatchExecutor(stateMachine, {
      async sendBatch(items) {
        sent.push(items.map((item) => item.clientId))
        return items.map((item) =>
          item.clientId === 'poison-1'
            ? { clientId: item.clientId, status: 'rejected' as const, reason: 'SCHEMA_VIOLATION' }
            : { clientId: item.clientId, status: 'committed' as const },
        )
      },
    })

    const t0 = 1_700_000_000_000
    const first = await executor.runCycle({
      workspaceId: TEST_WORKSPACE_ID,
      telemetry: ONLINE,
      nowMs: t0,
    })
    expect(first.rejectedCount).toBe(1)

    // A mutation queued AFTER the poison one still syncs — the queue is not blocked.
    queue('healthy-after')

    const second = await executor.runCycle({
      workspaceId: TEST_WORKSPACE_ID,
      telemetry: ONLINE,
      nowMs: t0 + 60_000,
    })
    expect(second.selectedCount).toBe(1)
    expect(second.committedCount).toBe(1)

    // The poison item was sent exactly once, never again.
    expect(sent.flat()).toEqual(['poison-1', 'healthy-after'])
    expect(stateMachine.getDispatchablePending(TEST_WORKSPACE_ID)).toHaveLength(0)
  })

  it('still retries a transient failure instead of quarantining it', async () => {
    queue('flaky-1')

    let attempt = 0
    const executor = new SyncBatchExecutor(stateMachine, {
      async sendBatch(items) {
        attempt++
        if (attempt === 1) {
          return items.map((item) => ({
            clientId: item.clientId,
            status: 'retryable_error' as const,
            reason: '503 Service Unavailable',
          }))
        }
        return items.map((item) => ({ clientId: item.clientId, status: 'committed' as const }))
      },
    })

    const t0 = 1_700_000_000_000
    const first = await executor.runCycle({
      workspaceId: TEST_WORKSPACE_ID,
      telemetry: ONLINE,
      nowMs: t0,
    })
    expect(first.requeuedCount).toBe(1)
    expect(stateOf('flaky-1')).toBe('local_pending')

    // Before the backoff window elapses it is not dispatched…
    const tooEarly = await executor.runCycle({
      workspaceId: TEST_WORKSPACE_ID,
      telemetry: ONLINE,
      nowMs: t0 + 500,
    })
    expect(tooEarly.selectedCount).toBe(0)

    // …and after it does, it commits.
    const recovered = await executor.runCycle({
      workspaceId: TEST_WORKSPACE_ID,
      telemetry: ONLINE,
      nowMs: t0 + 120_000,
    })
    expect(recovered.committedCount).toBe(1)
    expect(stateOf('flaky-1')).toBe('server_committed')
  })

  it('quarantine is visible in the observability summary', () => {
    queue('poison-1')
    queue('healthy-1')
    stateMachine.markSyncing('poison-1')
    stateMachine.markRejected('poison-1', 'SCHEMA_VIOLATION')
    stateMachine.markSyncing('healthy-1')
    stateMachine.markServerCommitted('healthy-1')

    const summary = stateMachine.getObservabilitySummary(TEST_WORKSPACE_ID)
    expect(summary.rejectedCount).toBe(1)
    expect(summary.serverCommittedCount).toBe(1)
    // A quarantined item is not "still pending" — the dashboard must not show it as work.
    expect(summary.localPendingCount).toBe(0)
  })
})
