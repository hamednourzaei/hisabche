// ============================================
// backend/src/__tests__/currency-scale-route-guards.test.ts
//
// V8 Wave 2 guard. Two read/write edges converted between major and minor units
// with a hardcoded 100:
//
//   • the party statement (`/api/transactions/ledger`) multiplied every stored
//     major amount by 100 and divided the result back;
//   • project billing turned `amountMinor` into an invoice price with `/ 100`.
//
// AFN/IRT/IRR have ZERO decimals and IQD/XAU have THREE, so both were wrong for
// every book that does not use a 2-decimal currency: an AFN statement was 100×
// too large, and an AFN project invoice line was 100× too small.
//
// The fix is the single money-unit helper (`majorToMinor` / `minorToMajor`). This
// test proves the numbers for 0/2/3-decimal currencies and guards the source so
// the literal cannot come back.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { majorToMinor, minorToMajor } from '../utils/money-units'

const ROUTES_DIR = join(__dirname, '..', 'routes')

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

describe('money units follow the currency, not a hardcoded 100', () => {
  it('converts major to minor at 0, 2 and 3 decimals', () => {
    expect(majorToMinor(100, 'AFN')).toBe(100)
    expect(majorToMinor(100, 'USD')).toBe(10_000)
    expect(majorToMinor(100, 'IQD')).toBe(100_000)
  })

  it('converts minor back to major at 0, 2 and 3 decimals', () => {
    expect(minorToMajor(100, 'AFN')).toBe(100)
    expect(minorToMajor(10_000, 'USD')).toBe(100)
    expect(minorToMajor(100_000, 'IQD')).toBe(100)
  })

  it('a 2-decimal conversion is 100× wrong for AFN and 10× wrong for IQD', () => {
    // What the old `/ 100` produced for 100 AFN of billable time.
    expect(minorToMajor(100, 'AFN')).not.toBe(1)
    // What the old `* 100` produced for a 100 AFN statement line.
    expect(majorToMinor(100, 'AFN')).not.toBe(10_000)
    expect(majorToMinor(100, 'IQD')).not.toBe(10_000)
  })
})

describe('the two routes use the money-unit helper', () => {
  it('the party statement converts with the books currency', () => {
    const source = stripComments(readFileSync(join(ROUTES_DIR, 'transaction.routes.ts'), 'utf8'))
    expect(source).toContain('majorToMinor(Number(row.amount)')
    expect(source).toContain('minorToMajor(summary.openingBalanceMinor, currency)')
    expect(source).toContain('minorToMajor(summary.totalDebitMinor, currency)')
    expect(source).not.toMatch(/\*\s*100\b/)
    expect(source).not.toMatch(/Minor\s*\/\s*100\b/)
  })

  it('project billing converts amountMinor with the project currency', () => {
    const source = stripComments(readFileSync(join(ROUTES_DIR, 'project.routes.ts'), 'utf8'))
    expect(source).toContain('minorToMajor(line.amountMinor, currency)')
    expect(source).not.toMatch(/amountMinor\s*\/\s*100\b/)
  })
})
