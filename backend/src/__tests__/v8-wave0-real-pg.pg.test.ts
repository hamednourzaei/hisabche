// ============================================
// backend/src/__tests__/v8-wave0-real-pg.pg.test.ts
//
// Wave 0 exit gate: the real-PostgreSQL harness opens, reports the exact engine
// and `SHOW server_version`, and runs a query. It SKIPS (never passes) when no
// engine is available, so a green line always means a real server answered.
// ============================================

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { engine, openRealDatabase, type RealDatabase } from './helpers/real-postgres'

const available = engine !== null
let db: RealDatabase | null = null

describe.skipIf(!available)('V8 Wave 0 — real PostgreSQL harness', () => {
  beforeAll(async () => {
    db = await openRealDatabase()
  })

  afterAll(async () => {
    await db?.close()
  })

  it('reports the engine that actually opened and an exact server version', () => {
    expect(db?.engine).toBe(engine)
    expect(db?.serverVersion).toMatch(/^\d+\.\d+/)
  })

  it('executes SQL on the real server', async () => {
    const rows = await db!.runner.query('SELECT 1 AS one')
    expect(rows[0]?.one).toBe(1)
  })
})
