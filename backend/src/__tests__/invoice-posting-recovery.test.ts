// Posting completeness (5 Dec 2026): the recovery pass picks only invoices that
// can and should be posted, finishes them through the same idempotent path a
// replay uses, keeps going past a failure, and says why it could not run.

import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  calls: [] as Array<[string, unknown[]]>,
  rows: [] as Array<{ id: string; workspace_id: string }>,
  error: null as null | { code: string; message: string },
}))

vi.mock('../db', () => {
  const chain: Record<string, unknown> = {}
  for (const method of ['select', 'in', 'not', 'or', 'gt', 'lt', 'gte', 'order', 'limit']) {
    chain[method] = (...args: unknown[]) => {
      state.calls.push([method, args])
      return chain
    }
  }
  chain.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve({ data: state.error ? null : state.rows, error: state.error }).then(resolve)
  return { supabase: { from: (table: string) => (state.calls.push(['from', [table]]), chain) } }
})

import {
  POSTING_RECOVERY,
  postingRecoveryContext,
  runInvoicePostingRecovery,
} from '../workers/invoice-posting-recovery.worker'
import { SYSTEM_ACTOR } from '../services/system-actor'
import { authorize } from '../services/authorization/scope.domain'

const NOW = new Date('2026-12-05T12:00:00.000Z')

beforeEach(() => {
  state.calls.length = 0
  state.rows = []
  state.error = null
})

const args = (method: string) => state.calls.filter(([m]) => m === method).map(([, a]) => a)

describe('invoice posting recovery', () => {
  it('asks only for unposted, postable, settled invoices of the last week, in a bounded batch', async () => {
    await runInvoicePostingRecovery(NOW, { postToLedger: vi.fn() })
    expect(args('from')).toEqual([['invoices']])
    expect(args('in')).toContainEqual(['type', ['sale', 'purchase']])
    expect(args('not')).toContainEqual(['status', 'in', '(cancelled,pending)'])
    expect(args('or')).toContainEqual(['document_status.is.null,document_status.eq.draft'])
    expect(args('gt')).toContainEqual(['total', 0])
    expect(args('lt')).toContainEqual(['created_at', '2026-12-05T11:50:00.000Z'])
    expect(args('gte')).toContainEqual(['created_at', '2026-11-28T12:00:00.000Z'])
    expect(args('limit')).toContainEqual([POSTING_RECOVERY.BATCH])
  })

  it('posts each candidate as the system, in its own workspace, and keeps going past a failure', async () => {
    state.rows = [
      { id: 'inv-1', workspace_id: 'ws-a' },
      { id: 'inv-2', workspace_id: 'ws-b' },
      { id: 'inv-3', workspace_id: 'ws-a' },
      { id: 'inv-4', workspace_id: 'ws-b' },
    ]
    const postToLedger = vi
      .fn()
      .mockResolvedValueOnce({ status: 'posted' })
      .mockRejectedValueOnce(new Error('LEDGER_DOWN'))
      .mockResolvedValueOnce({ status: 'already_posted' })
      .mockResolvedValueOnce({ status: 'skipped', missing: ['4100'] })

    const result = await runInvoicePostingRecovery(NOW, { postToLedger })

    expect(postToLedger).toHaveBeenCalledTimes(4)
    expect(postToLedger.mock.calls[1]).toEqual([
      'inv-2',
      expect.objectContaining({ workspaceId: 'ws-b', userId: SYSTEM_ACTOR, role: 'owner' }),
    ])
    expect(result).toMatchObject({ unavailable: null, candidates: 4, posted: 1, alreadyPosted: 1 })
    expect(result.unresolved).toEqual([
      { invoiceId: 'inv-2', workspaceId: 'ws-b', status: 'error', detail: 'LEDGER_DOWN' },
      { invoiceId: 'inv-4', workspaceId: 'ws-b', status: 'skipped', detail: '4100' },
    ])
  })

  it('without the document_status column it touches nothing and says why', async () => {
    state.error = { code: '42703', message: 'column does not exist' }
    const postToLedger = vi.fn()
    const result = await runInvoicePostingRecovery(NOW, { postToLedger })
    expect(result.unavailable).toBe('DOCUMENT_STATUS_MISSING')
    expect(postToLedger).not.toHaveBeenCalled()
  })
})

describe('the recovery may act', () => {
  it('the system, as owner, may post an invoice of any branch (postToLedger’s scope check)', () => {
    const ctx = postingRecoveryContext('ws-a')
    const decision = authorize({
      actor: {
        workspaceId: ctx.workspaceId,
        userId: ctx.userId,
        role: ctx.role,
        branchIds: [],
        capabilities: undefined,
      },
      resource: { workspaceId: 'ws-a', branchId: 'branch-herat', ownerId: 'someone-else' },
      resourceType: 'invoice',
      action: 'invoice.update',
    })
    expect(decision.allowed).toBe(true)
  })

  it('but never in another workspace', () => {
    const ctx = postingRecoveryContext('ws-a')
    const decision = authorize({
      actor: {
        workspaceId: ctx.workspaceId,
        userId: ctx.userId,
        role: ctx.role,
        branchIds: [],
        capabilities: undefined,
      },
      resource: { workspaceId: 'ws-b', branchId: null, ownerId: null },
      resourceType: 'invoice',
      action: 'invoice.update',
    })
    expect(decision.allowed).toBe(false)
  })
})
