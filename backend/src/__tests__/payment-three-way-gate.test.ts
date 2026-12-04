// ============================================
// backend/src/__tests__/payment-three-way-gate.test.ts
//
// A supplier payment must not settle a purchase invoice whose goods never
// arrived — or arrived at another price — until the three-way match is
// approved. The decision function was tested; the wiring was not, and in fact
// did not exist: `recordPayment` looked for `invoices.matchStatus === 'mismatch'`,
// a column nothing in the repository ever writes, so the gate never fired.
//
// This test drives the real `recordPayment` with a repository that answers the
// questions the gate asks, and a purchasing service that answers the match.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../db', () => ({ supabase: {}, default: {} }))
vi.mock('../services/base-currency', () => ({ baseCurrencyOf: async () => 'AFN' }))

const matchState = vi.hoisted(() => ({
  blocked: true,
  calls: [] as Array<{ orderId: string; invoiceId: string }>,
}))

vi.mock('../services/purchasing.service', () => ({
  default: class {
    async evaluateThreeWayMatchForPo(
      _ctx: unknown,
      orderId: string,
      invoiceId: string,
    ): Promise<{ paymentBlocked: boolean }> {
      matchState.calls.push({ orderId, invoiceId })
      return { paymentBlocked: matchState.blocked }
    }
  },
}))

const WS = 'ws-1'
const INVOICE = '11111111-1111-4111-8111-111111111111'
const ORDER = '22222222-2222-4222-8222-222222222222'

const ctx = { workspaceId: WS, userId: 'user-1', role: 'owner' } as never

const invoice = {
  invoiceId: INVOICE,
  invoiceNumber: 'PINV-1',
  total: 1000,
  allocated: 0,
  dueDate: '2026-10-13',
  invoiceDate: '2026-10-13',
  currency: 'AFN',
  customerId: null,
  supplierId: 'sup-1',
  type: 'purchase',
}

function fakeRepo(options: { orderId: string | null; approved?: boolean }) {
  return {
    paymentIdByClientRequestId: async () => null,
    openInvoicesFor: async () => [invoice],
    openInvoicesByIds: async () => [invoice],
    purchaseOrderIdsOf: async () =>
      options.orderId ? new Map([[INVOICE, options.orderId]]) : new Map<string, string>(),
    hasApprovedWorkflow: async () => Boolean(options.approved),
    // Reached only when the gate lets the payment through. Throwing here is how
    // the test says «the gate did not stop it» without recording a payment.
    lastPaymentSequence: async () => {
      throw new Error('FIXTURE_STOP_AFTER_GATE')
    },
    invoiceExchangeRates: async () => {
      throw new Error('FIXTURE_STOP_AFTER_GATE')
    },
  }
}

async function pay(repo: ReturnType<typeof fakeRepo>) {
  const { PaymentsService } = await import('../services/payments/payments.service')
  const service = new PaymentsService(repo as never)
  return service.recordPayment(ctx, {
    direction: 'out',
    partyType: 'supplier',
    partyId: 'sup-1',
    amount: 1000,
    method: 'cash',
    allocations: [{ invoiceId: INVOICE, amount: 1000 }],
  })
}

beforeEach(() => {
  matchState.blocked = true
  matchState.calls = []
})

describe('a supplier payment is stopped by the three-way match it names', () => {
  it('refuses the payment when the goods were not received without an approval', async () => {
    await expect(pay(fakeRepo({ orderId: ORDER }))).rejects.toThrow(
      'PROCUREMENT_MATCH_PAYMENT_BLOCKED',
    )
    expect(matchState.calls).toEqual([{ orderId: ORDER, invoiceId: INVOICE }])
  })

  it('refuses it for a price mismatch even when the quantity arrived', async () => {
    // The pure match decides «blocked»; the payment path must obey that answer
    // rather than inventing a second rule of its own.
    matchState.blocked = true
    await expect(pay(fakeRepo({ orderId: ORDER }))).rejects.toThrow(
      'PROCUREMENT_MATCH_PAYMENT_BLOCKED',
    )
  })

  it('lets the payment through once the mismatch has been approved', async () => {
    await expect(pay(fakeRepo({ orderId: ORDER, approved: true }))).rejects.toThrow(
      'FIXTURE_STOP_AFTER_GATE',
    )
    expect(matchState.calls).toHaveLength(1)
  })

  it('does not gate an invoice that was never booked from a purchase order', async () => {
    await expect(pay(fakeRepo({ orderId: null }))).rejects.toThrow('FIXTURE_STOP_AFTER_GATE')
    expect(matchState.calls).toEqual([])
  })

  it('does not gate a payment whose match is clean', async () => {
    matchState.blocked = false
    await expect(pay(fakeRepo({ orderId: ORDER }))).rejects.toThrow('FIXTURE_STOP_AFTER_GATE')
    expect(matchState.calls).toHaveLength(1)
  })
})

describe('the gate reads the real match, not a column nothing writes', () => {
  // Comments in this repository explain the defect they guard against; the
  // assertion is about the code, so the prose is removed first.
  const source = readFileSync(
    join(__dirname, '..', 'services', 'payments', 'payments.service.ts'),
    'utf8',
  )
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

  it('evaluates the three-way match for each allocated order', () => {
    expect(source).toContain('purchaseOrderIdsOf(')
    expect(source).toContain('evaluateThreeWayMatchForPo(')
  })

  it('no longer looks for a match status column', () => {
    expect(source).not.toContain('matchStatus')
  })
})
