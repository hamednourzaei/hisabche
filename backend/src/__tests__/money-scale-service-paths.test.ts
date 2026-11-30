// ============================================
// backend/src/__tests__/money-scale-service-paths.test.ts
//
// V8 Wave 2 guard. Four service-level money paths rounded with a hardcoded
// two decimals (`Math.round(x * 100) / 100`), which is wrong for every book
// that is not a 2-decimal currency:
//
//   * `AccountingService.postedOnAccount` — the sum a late-cost entry reads
//     from the ledger;
//   * `InvoiceService.deferredRevenueOfInvoice` — the deferred revenue a sale
//     credits;
//   * `InvoiceService.applyCosting` — the cost of goods sold a sale posts;
//   * `InvoiceService.costUncostedSale` — the difference still to post, and
//     `ProjectService` time-entry rates (`Math.round(hourlyRate * 100)`).
//
// AFN/IRT/IRR/PKR/JPY have ZERO decimals and IQD/XAU/XAG/XPT/XPD have THREE,
// so the literal kept fractions on a 0-decimal book and dropped precision on a
// 3-decimal one. The fix is `roundMajor` / `majorToMinor` / `minorToMajor` in
// `backend/src/utils/money-units.ts`; this test proves the numbers for 0/2/3
// decimals and guards the source so the literal cannot come back.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { majorToMinor, minorToMajor, roundMajor } from '../utils/money-units'

const SERVICES_DIR = join(__dirname, '..', 'services')

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

function sourceOf(...parts: string[]): string {
  return stripComments(readFileSync(join(SERVICES_DIR, ...parts), 'utf8'))
}

describe('roundMajor rounds at the currency scale', () => {
  it('0-decimal books keep no fraction', () => {
    expect(roundMajor(1234.567, 'AFN')).toBe(1235)
    expect(roundMajor(0.4, 'AFN')).toBe(0)
    expect(roundMajor(-1234.5, 'IRR')).toBe(-1235)
  })

  it('2-decimal books keep two decimals', () => {
    expect(roundMajor(1234.567, 'USD')).toBe(1234.57)
    expect(roundMajor(0.005, 'USD')).toBe(0.01)
  })

  it('3-decimal books keep three decimals', () => {
    expect(roundMajor(1234.5678, 'IQD')).toBe(1234.568)
    expect(roundMajor(0.0005, 'XAU')).toBe(0.001)
  })

  it('agrees with the major/minor pair it is built from', () => {
    for (const currency of ['AFN', 'USD', 'IQD'] as const) {
      const value = 98.7654
      expect(roundMajor(value, currency)).toBe(
        minorToMajor(majorToMinor(value, currency), currency),
      )
    }
  })

  it('refuses a value that is not a number', () => {
    expect(() => roundMajor(Number.NaN, 'USD')).toThrow('INVALID_MONEY_VALUE')
  })
})

describe('the service money paths use the currency-aware helpers', () => {
  it('postedOnAccount rounds at the books currency scale', () => {
    const source = sourceOf('accounting', 'accounting.service.ts')
    expect(source).toContain(
      'return roundMajor(total, currency ?? (await baseCurrencyOf(ctx.workspaceId)))',
    )
    expect(source).not.toContain('Math.round(total * 100) / 100')
  })

  it('the invoice cost and deferral totals round at the books currency scale', () => {
    const source = sourceOf('invoice.service.ts')
    expect(source).toContain('return roundMajor(total, await baseCurrencyOf(ctx.workspaceId))')
    expect(source).toContain(
      'return roundMajor(costOfGoodsSold, await baseCurrencyOf(ctx.workspaceId))',
    )
    expect(source).toContain('const owed = roundMajor(cost - held, booksCurrency)')
    expect(source).not.toContain('Math.round(total * 100) / 100')
    expect(source).not.toContain('Math.round(costOfGoodsSold * 100) / 100')
    expect(source).not.toContain('Math.round((cost - held) * 100) / 100')
  })

  it('a time-entry rate is converted with the project currency', () => {
    const source = sourceOf('project.service.ts')
    expect(source).toContain('majorToMinor(data.hourlyRate, currency)')
    expect(source).toContain('minorToMajor(entry.rateMinor, currency)')
    expect(source).not.toContain('Math.round(data.hourlyRate * 100)')
    expect(source).not.toContain('entry.rateMinor / 100')
  })

  it('opening stock is booked at the books currency scale', () => {
    const source = sourceOf('product.service.ts')
    expect(source).toContain('roundMajor(value, await baseCurrencyOf(ctx.workspaceId))')
    expect(source).not.toContain('Math.round(value * 100) / 100')
  })

  it('a plan price is converted at its own currency scale', () => {
    const source = sourceOf('subscription-upgrade.service.ts')
    expect(source).toContain('majorToMinor(major, price.currency)')
    expect(source).not.toContain('Math.round(major * 100)')
  })
})
