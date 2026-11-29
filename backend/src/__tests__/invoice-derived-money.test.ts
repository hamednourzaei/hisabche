// ============================================
// MODULE INVOICE — the money is derived, the stock moves once, nothing is
// compensated with a DELETE.
//
// ---------------------------------------------------------------------------
// THE THREE DEFECTS
//
// 1. THE CLIENT DICTATED THE TOTAL, AND THE LEDGER BOOKED IT.
//    `create()` wrote `subtotal`, `discount_total` and `total` straight from
//    the request body, and `createAccountingEntries` booked the journal entry
//    from that same `total`. Nothing recomputed the header from the lines.
//
//    `POST /api/invoices` with items worth 5,000,000 and `"total": 1` removed
//    the full stock, consumed the full cost layers, and booked revenue of ONE
//    — while COGS came from the real consumed cost, making the entry a
//    guaranteed loss and the receivable wrong by the difference. `"total": 0`
//    was worse: `createAccountingEntries` returns early on a non-positive
//    total, so the goods left and nothing at all was booked.
//
//    The same number also fed the APPROVAL THRESHOLD, so `"total": 1` walked
//    past any «above X needs a manager» rule.
//
// 2. AN INVOICE HELD FOR APPROVAL MOVED ITS STOCK TWICE.
//    The approval decision ran AFTER the items block had already called
//    `batchUpdateStock`, and `postApprovedInvoice` called it again on
//    approval. A ten-unit sale removed twenty. A REJECTED invoice still took
//    the goods, while the code's own log line said «ledger and stock
//    deferred».
//
// 3. THE CUSTOMER WAS VERIFIED AFTER THE STOCK HAD MOVED.
//    On a customer from another workspace, `create` had already written the
//    items, their details and the stock movements — then deleted the invoice
//    and threw. The movements pointed at a row that no longer existed and the
//    goods were gone with no document explaining where.
//
// ⚠️ Source-level assertions. The standing rule here is that green tests are
// not proof — proof is real HTTP or a real database. What these lock down is
// that the shapes which produced the bugs cannot return.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { computeInvoiceMoney, computeItemTotalRounded } from '@hisabche/validation'

const SERVICE = join(__dirname, '..', 'services', 'invoice.service.ts')

/** Comments stripped — every one of these is discussed at length in comments. */
const source = readFileSync(SERVICE, 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/[^\n]*/g, '')

/** The body of `create`, up to the next method. */
const createBody = (() => {
  // Signature may wrap across lines (an options parameter was added).
  const start = source.search(
    /private async createUnserialized\(\s*ctx: TenancyContext,\s*data: CreateInvoice/,
  )
  expect(start, 'create() not found').toBeGreaterThan(-1)
  const rest = source.slice(start + 1)
  const next = rest.search(/\n {2}(?:private |protected )?async \w+\(/)
  return next === -1 ? rest : rest.slice(0, next)
})()

// ─────────────────────────────────────────────────────────────────────────────
describe('computeInvoiceMoney', () => {
  const item = (quantity: number, unitPrice: number, extra?: Partial<{ discount: number }>) => ({
    quantity,
    unitPrice,
    ...extra,
  })

  // AFN has no minor unit, so every fixture in this block is an exact integer:
  // these tests pin the ORDER of the rule (discount, clamp, tax), not rounding.
  // The rounding boundary itself is pinned with two currencies below and in the
  // parity test, where the grid and the server must produce one number.
  const afn = { currency: 'AFN' }

  it('adds the lines up', () => {
    const money = computeInvoiceMoney({ ...afn, items: [item(2, 1000), item(3, 500)] })
    expect(money.subtotal).toBe(3500)
    expect(money.total).toBe(3500)
  })

  it('applies a per-line discount as a percentage, like the grid does', () => {
    // `computeItemTotal` treats `discount` as a percent of the gross.
    const money = computeInvoiceMoney({ ...afn, items: [item(1, 1000, { discount: 10 })] })
    expect(money.subtotal).toBe(900)
  })

  it('counts the components of a line', () => {
    // A necklace: chain + stone + workmanship. The custom columns of the grid
    // are persisted as details, and they are part of what the customer pays.
    const money = computeInvoiceMoney({
      ...afn,
      items: [
        {
          quantity: 1,
          unitPrice: 0,
          details: [
            { quantity: 1, amount: 2000 },
            { quantity: 2, amount: 500 },
          ],
        },
      ],
    })
    expect(money.subtotal).toBe(3000)
  })

  it('⚠️ a detail with no quantity or amount does not make the invoice NaN', () => {
    // Both are optional on `CreateInvoice`, and `undefined * undefined` is
    // NaN — which would be stored as the invoice total.
    const money = computeInvoiceMoney({
      ...afn,
      items: [{ quantity: 1, unitPrice: 100, details: [{}] }],
    })
    expect(Number.isFinite(money.total)).toBe(true)
    expect(money.total).toBe(100)
  })

  it('⚠️ a discount larger than the invoice is clamped, not applied', () => {
    const money = computeInvoiceMoney({ ...afn, items: [item(1, 1000)], discountTotal: 5000 })
    expect(money.discountTotal).toBe(1000)
    expect(money.total).toBe(0)
  })

  it('⚠️ a negative discount is not a surcharge', () => {
    const money = computeInvoiceMoney({ ...afn, items: [item(1, 1000)], discountTotal: -500 })
    expect(money.discountTotal).toBe(0)
    expect(money.total).toBe(1000)
  })

  it('taxes the amount AFTER the discount, in that order', () => {
    // subtotal 1000, discount 200, taxable 800, tax 9% = 72, total 872.
    const money = computeInvoiceMoney({
      ...afn,
      items: [item(1, 1000)],
      discountTotal: 200,
      taxRate: 9,
    })
    expect(money.taxTotal).toBe(72)
    expect(money.total).toBe(872)
  })

  it('a tax rate wins over a claimed tax amount', () => {
    const money = computeInvoiceMoney({
      ...afn,
      items: [item(1, 1000)],
      taxRate: 10,
      taxTotal: 999_999,
    })
    expect(money.taxTotal).toBe(100)
  })

  it('a claimed tax amount is used only when no rate is given, and is clamped', () => {
    expect(computeInvoiceMoney({ ...afn, items: [item(1, 1000)], taxTotal: 50 }).taxTotal).toBe(50)
    expect(computeInvoiceMoney({ ...afn, items: [item(1, 1000)], taxTotal: -50 }).taxTotal).toBe(0)
  })

  it('a rate above 100 is bounded', () => {
    const money = computeInvoiceMoney({ ...afn, items: [item(1, 100)], taxRate: 1000 })
    expect(money.taxTotal).toBe(100)
  })

  it('⚠️ no lines means no money, whatever was claimed', () => {
    const money = computeInvoiceMoney({
      ...afn,
      items: [],
      discountTotal: 999,
      taxTotal: 999,
    })
    expect(money.subtotal).toBe(0)
    expect(money.total).toBe(0)
  })

  it('never returns a negative total', () => {
    const money = computeInvoiceMoney({
      ...afn,
      items: [item(1, 100)],
      discountTotal: 100,
      taxRate: 0,
    })
    expect(money.total).toBe(0)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// F2-01 — DECIDED BY THE OWNER, 19 OCT 2026.
//
// The invoice total is the sum of the PRINTED lines: each line is rounded to
// the currency's smallest unit first. The numbers below are computed by hand,
// and the old sum-then-round answer is asserted beside them so the difference
// is visible rather than inferred.
// ─────────────────────────────────────────────────────────────────────────────
describe('F2-01 — the total foots to the printed lines', () => {
  const threeLines = (unitPrice: number) => [
    { quantity: 0.335, unitPrice },
    { quantity: 0.335, unitPrice },
    { quantity: 0.335, unitPrice },
  ]

  it('USD: three 0.335 lines are three printed 0.34s — 1.02, not 1.01', () => {
    const money = computeInvoiceMoney({ items: threeLines(1), currency: 'USD' })
    expect(Math.round(money.total * 100)).toBe(102)
    // The number this rule replaced: round once at the end.
    expect(Math.round(3 * 0.335 * 100)).toBe(101)
  })

  it('AFN: the same quantity at 250 is three printed 84s — 252, not 251', () => {
    const money = computeInvoiceMoney({ items: threeLines(250), currency: 'AFN' })
    expect(Math.round(money.total)).toBe(252)
    expect(Math.round(3 * 0.335 * 250)).toBe(251)
  })

  it('IQD has three minor units, so 0.335 is 335 — the scale is the currency', () => {
    const money = computeInvoiceMoney({ items: threeLines(1), currency: 'IQD' })
    expect(Math.round(money.total * 1000)).toBe(1005)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
describe('create() uses the derived money everywhere', () => {
  it('⚠️ the header is written from it, not from the request', () => {
    expect(createBody).toMatch(/subtotal: money\.subtotal/)
    expect(createBody).toMatch(/discount_total: money\.discountTotal/)
    expect(createBody).toMatch(/tax_total: money\.taxTotal/)
    expect(createBody).toMatch(/total: money\.total/)
  })

  it("⚠️ the request's own money fields never reach the insert", () => {
    expect(createBody).not.toMatch(/subtotal: data\.subtotal/)
    expect(createBody).not.toMatch(/discount_total: data\.discountTotal/)
    expect(createBody).not.toMatch(/total: data\.total/)
  })

  it('⚠️ the LEDGER books the derived total', () => {
    // Booking `data.total` here is what let a request say «total: 1» on a
    // five-million invoice and have the books believe it.
    expect(createBody).toMatch(/total: money\.total,\s*\n\s*costOfGoodsSold: cogs/)
  })

  it('⚠️ the APPROVAL THRESHOLD is compared against the derived total', () => {
    // Otherwise «anything above X needs a manager» is decided by the number
    // the person trying to get past it supplied.
    // (27 Sep 2026: the decision is decideApprovalRoute, made before any write.)
    expect(createBody).toMatch(/decideApprovalRoute\(ctx, money\.total/)
    expect(createBody).not.toMatch(/decideApprovalRoute\([^)]*data\.total/)
  })

  it('the money is derived before the first write', () => {
    // The first write is the one-transaction document write (27 Sep 2026).
    const firstWrite = createBody.indexOf('this.writeInvoiceDocument(')
    expect(firstWrite).toBeGreaterThan(-1)
    expect(createBody.indexOf('computeInvoiceMoney')).toBeLessThan(firstWrite)
  })
})

describe('stock moves exactly once', () => {
  it('⚠️ creation does not move stock while the document is held', () => {
    // The movements are planned only when not held, and written with the
    // document; held → none (postApprovedInvoice moves them on approval).
    expect(createBody).toMatch(
      /!isHeld && lines\.length > 0\s*\?\s*await this\.planStockMovements\(/,
    )
  })

  it('the approval decision happens before the items block', () => {
    const decision = createBody.indexOf('decideApprovalRoute(')
    expect(decision).toBeGreaterThan(-1)
    expect(decision).toBeLessThan(createBody.indexOf('this.planStockMovements('))
    expect(decision).toBeLessThan(createBody.indexOf('this.writeInvoiceDocument('))
  })

  it('there is exactly one approval decision in create()', () => {
    // Two would be two answers to one question, and the second used the
    // client's total.
    expect(createBody.match(/decideApprovalRoute\(/g)?.length ?? 0).toBe(1)
  })
})

describe('nothing is compensated with a DELETE', () => {
  it('⚠️ create() never deletes the invoice it just wrote', () => {
    // Rule 4: supabase-js has no transactions, so a compensating DELETE is a
    // second write that can fail on its own — not a rollback.
    expect(createBody).not.toMatch(/from\('invoices'\)\s*\n?\s*\.delete\(\)/)
  })

  it('⚠️ the customer is verified before the invoice row exists', () => {
    // Read in the parallel pre-write group (14 Oct) — still awaited before
    // the document is written.
    const check = createBody.indexOf('this.verifiedCustomerName(workspaceId, data.customerId')
    const insert = createBody.indexOf('this.writeInvoiceDocument(')
    expect(check).toBeGreaterThan(-1)
    expect(insert).toBeGreaterThan(-1)
    expect(check).toBeLessThan(insert)
  })

  it('the customer lookup is scoped to the workspace', () => {
    // Without it a client could attach any customer id to its invoice — a
    // cross-workspace write that also leaked the other shop's customer name.
    const helper = source.slice(source.indexOf('private async verifiedCustomerName('))
    const check = helper.slice(helper.indexOf("from('customers')"))
    expect(check.slice(0, 300)).toMatch(/\.eq\('workspace_id', workspaceId\)/)
    // …and a miss is a refusal, not a sale without a customer.
    expect(helper.slice(0, 900)).toContain("if (!customer) throw new NotFoundError('Customer')")
  })

  it('a failed items insert says what state was left behind', () => {
    // Only reachable on the pre-migration path; with the migration the whole
    // document rolls back and there is no state to describe.
    expect(source).toMatch(/was saved but its items could not be/)
  })
})

describe('Rule 3 — client totalPrice is ignored, server computes stored line and total', () => {
  it('AFN: client sends wrong totalPrice (999999) on item, derived line and invoice total are correct', () => {
    const rawItem = {
      productId: '11111111-1111-4111-8111-111111111111',
      quantity: 2,
      unitPrice: 1000,
      discount: 10,
      totalPrice: 999_999, // wrong client value!
    }

    const derivedLineTotal = computeItemTotalRounded(rawItem, 'AFN')
    expect(derivedLineTotal).toBe(1800) // (2 * 1000) * 0.9 = 1800

    const money = computeInvoiceMoney({
      currency: 'AFN',
      items: [
        {
          quantity: rawItem.quantity,
          unitPrice: rawItem.unitPrice,
          discount: rawItem.discount,
        },
      ],
    })
    expect(money.subtotal).toBe(1800)
    expect(money.total).toBe(1800)
  })

  it('USD: client sends wrong totalPrice (1.00) on item, derived line and invoice total are correct', () => {
    const rawItem = {
      productId: '22222222-2222-4222-8222-222222222222',
      quantity: 3,
      unitPrice: 12.5,
      discount: 0,
      totalPrice: 1, // wrong client value!
    }

    const derivedLineTotal = computeItemTotalRounded(rawItem, 'USD')
    expect(derivedLineTotal).toBe(37.5) // 3 * 12.50 = 37.50

    const money = computeInvoiceMoney({
      currency: 'USD',
      items: [
        {
          quantity: rawItem.quantity,
          unitPrice: rawItem.unitPrice,
          discount: rawItem.discount,
        },
      ],
    })
    expect(money.subtotal).toBe(37.5)
    expect(money.total).toBe(37.5)
  })

  it('source-level: buildItemRows writes derived totalPrice, never raw request totalPrice || ...', () => {
    const buildItemRowsFn = source.slice(
      source.indexOf('private buildItemRows('),
      source.indexOf('private buildDetailRows('),
    )
    expect(buildItemRowsFn).toMatch(/total_price:\s*item\.totalPrice/)
    expect(buildItemRowsFn).not.toMatch(/total_price:\s*item\.totalPrice\s*\|\|/)
  })

  it('source-level: create, replaceInvoiceItems, postToLedger, and postApprovedInvoice derive line totals via withDerivedLineTotals', () => {
    expect(source).toContain(
      'const lines = this.withDerivedLineTotals(data.items ?? [], bookCurrency)',
    )
    expect(source).toContain('const lines = this.withDerivedLineTotals(items, currency)')
    expect(source).toContain(
      'const booksCurrency = String(invoice?.currency || (await baseCurrencyOf(ctx.workspaceId)))',
    )
    expect(source).toContain(
      'const fallbackCurrency = String(raw.currency || (await baseCurrencyOf(ctx.workspaceId)))',
    )
  })

  it('injection test: trusting client totalPrice corrupts line totals', () => {
    const badClientItem = { quantity: 2, unitPrice: 1000, discount: 10, totalPrice: 999_999 }

    // Bad implementation: item.totalPrice || compute...
    const badDerivation =
      Number(badClientItem.totalPrice) || badClientItem.quantity * badClientItem.unitPrice
    expect(badDerivation).toBe(999_999) // corrupt!

    // Good implementation (Rule 3): ignore client totalPrice
    const goodDerivation = computeItemTotalRounded(badClientItem, 'AFN')
    expect(goodDerivation).toBe(1800)
    expect(goodDerivation).not.toBe(badDerivation)
  })
})
