// Part C step 3 (5 Dec 2026): reports, exports and imports have a budget per
// WORKSPACE; sales and payments are never counted; the bucket is the verified
// workspace, never a header; and the guard is appended after the route's own.

import Fastify from 'fastify'
import { describe, expect, it } from 'vitest'

import {
  createTenantBudgetGuard,
  isHeavyRoute,
  registerTenantBudget,
} from '../middleware/tenant-budget.middleware'

describe('heavy class', () => {
  it('reports, exports, imports, analytics and backups are heavy', () => {
    for (const url of [
      '/api/analytics/dashboard',
      '/api/custom-reports/:id/run',
      '/api/accounting/profit-report',
      '/api/audit/export',
      '/api/workspaces/:id/export-bundle',
      '/api/workspaces/backup',
      '/api/migrations',
      '/api/rolls/report',
    ]) {
      expect(isHeavyRoute(url), url).toBe(true)
    }
  })

  it('sales, payments, products, admin and «reports-to» are not', () => {
    for (const url of [
      '/api/invoices',
      '/api/payments',
      '/api/products/:id',
      '/api/appointments',
      '/api/admin/ops/export-csv',
      '/api/employees/:id/reports-to',
    ]) {
      expect(isHeavyRoute(url), url).toBe(false)
    }
  })
})

describe('the per-workspace guard', () => {
  const run = async (guard: ReturnType<typeof createTenantBudgetGuard>, workspaceId?: string) => {
    let status = 200
    const reply = {
      code(value: number) {
        status = value
        return reply
      },
      header() {
        return reply
      },
      async send() {
        return undefined
      },
    }
    await guard({ tenancy: workspaceId ? { workspaceId } : undefined } as never, reply as never)
    return status
  }

  it('refuses the request past the limit for that workspace only; a failing store fails open', async () => {
    const guard = createTenantBudgetGuard({
      limit: 2,
      store: { hit: async () => null },
    })
    expect(await run(guard, 'ws-a')).toBe(200)
    expect(await run(guard, 'ws-a')).toBe(200)
    expect(await run(guard, 'ws-a')).toBe(429)
    expect(await run(guard, 'ws-b')).toBe(200)
    expect(await run(guard)).toBe(200)

    const broken = createTenantBudgetGuard({
      limit: 1,
      store: {
        hit: async () => {
          throw new Error('redis down')
        },
      },
    })
    expect(await run(broken, 'ws-a')).toBe(200)
  })
})

describe('registration', () => {
  it('runs the guard AFTER the route’s own preHandlers, on heavy routes only', async () => {
    const app = Fastify()
    registerTenantBudget(
      app,
      createTenantBudgetGuard({ limit: 1, store: { hit: async () => null } }),
    )
    // Stands in for authenticate + requireWorkspaceContext: the verified workspace.
    const auth = async (request: { tenancy?: unknown }) => {
      request.tenancy = { workspaceId: 'ws-a' }
    }
    app.get('/api/custom-reports', { preHandler: [auth] }, async () => ({ ok: true }))
    app.get('/api/invoices', { preHandler: auth }, async () => ({ ok: true }))
    await app.ready()
    const heavy = async () =>
      (await app.inject({ method: 'GET', url: '/api/custom-reports' })).statusCode
    const core = async () => (await app.inject({ method: 'GET', url: '/api/invoices' })).statusCode
    expect(await heavy()).toBe(200)
    expect(await heavy()).toBe(429)
    expect([await core(), await core(), await core()]).toEqual([200, 200, 200])
    await app.close()
  })
})
