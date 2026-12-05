// Tax failure auto-retry (5 Dec 2026): the pass asks only for failed taxes in a
// bounded window, retries each as the system in its own workspace, keeps going
// past a failure, and says why it could not run when the column is missing.

import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  calls: [] as Array<[string, unknown[]]>,
  rows: [] as Array<{ id: string; workspace_id: string }>,
  error: null as null | { code: string; message: string },
}))

vi.mock('../db', () => {
  const chain: Record<string, unknown> = {}
  for (const method of ['select', 'eq', 'lt', 'gte', 'order', 'limit']) {
    chain[method] = (...args: unknown[]) => {
      state.calls.push([method, args])
      return chain
    }
  }
  chain.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve({ data: state.error ? null : state.rows, error: state.error }).then(resolve)
  return { supabase: { from: (table: string) => (state.calls.push(['from', [table]]), chain) } }
})

import { TAX_RETRY, runInvoiceTaxRetry } from '../workers/invoice-tax-retry.worker'
import { SYSTEM_ACTOR } from '../services/system-actor'

const NOW = new Date('2026-12-05T12:00:00.000Z')
const args = (method: string) => state.calls.filter(([m]) => m === method).map(([, a]) => a)

beforeEach(() => {
  state.calls.length = 0
  state.rows = []
  state.error = null
})

describe('invoice tax retry', () => {
  it('asks only for failed taxes, settled, of the last 30 days, in a bounded batch', async () => {
    await runInvoiceTaxRetry(NOW, { retryTax: vi.fn() })
    expect(args('from')).toEqual([['invoices']])
    expect(args('eq')).toContainEqual(['tax_status', 'failed'])
    expect(args('lt')).toContainEqual(['created_at', '2026-12-05T11:50:00.000Z'])
    expect(args('gte')).toContainEqual(['created_at', '2026-11-05T12:00:00.000Z'])
    expect(args('limit')).toContainEqual([TAX_RETRY.BATCH])
  })

  it('retries each as the system in its own workspace and keeps going past a failure', async () => {
    state.rows = [
      { id: 'inv-1', workspace_id: 'ws-a' },
      { id: 'inv-2', workspace_id: 'ws-b' },
      { id: 'inv-3', workspace_id: 'ws-a' },
    ]
    const retryTax = vi
      .fn()
      .mockResolvedValueOnce('computed')
      .mockRejectedValueOnce(new Error('TAX_RULE_UNEVALUABLE'))
      .mockResolvedValueOnce('not_failed')
    const result = await runInvoiceTaxRetry(NOW, { retryTax })
    expect(retryTax).toHaveBeenCalledTimes(3)
    expect(retryTax.mock.calls[0]?.[0]).toMatchObject({ workspaceId: 'ws-a', userId: SYSTEM_ACTOR })
    expect(retryTax.mock.calls[1]?.[0]).toMatchObject({ workspaceId: 'ws-b' })
    expect(result).toMatchObject({ candidates: 3, computed: 1 })
    expect(result.unresolved).toEqual([
      { invoiceId: 'inv-2', workspaceId: 'ws-b', detail: 'TAX_RULE_UNEVALUABLE' },
    ])
  })

  it('without the column it touches nothing and says why', async () => {
    state.error = { code: '42703', message: 'column invoices.tax_status does not exist' }
    const retryTax = vi.fn()
    const result = await runInvoiceTaxRetry(NOW, { retryTax })
    expect(result.unavailable).toBe('TAX_STATUS_MISSING')
    expect(retryTax).not.toHaveBeenCalled()
  })
})
