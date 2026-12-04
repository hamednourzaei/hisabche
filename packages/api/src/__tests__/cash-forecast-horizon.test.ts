// The dashboard's cash-forecast alert sent `days=30` while
// backend/src/routes/intelligence-forecast.routes.ts read only `horizon` and
// defaulted to `[7, 30]` — so the horizon the owner picked moved nothing.
// This guard keeps the client on the parameter the route actually reads.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = readFileSync(join(__dirname, '..', 'hooks', 'inventory-operations.ts'), 'utf8')
const hook = src.slice(src.indexOf('export function useCashForecast'), src.indexOf('// ─── N4'))

describe('the cash forecast asks for the horizon the route reads', () => {
  it('sends `horizon`, not `days`', () => {
    expect(hook).toContain('params: { horizon }')
    expect(hook).not.toContain('params: { days }')
  })

  it('keys the cache by the horizon so switching refetches', () => {
    expect(hook).toContain('inventoryOpsKeys.cashForecast(horizon)')
  })
})
