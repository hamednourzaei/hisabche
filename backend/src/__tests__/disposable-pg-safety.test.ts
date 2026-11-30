import { afterEach, describe, expect, it } from 'vitest'
import {
  assertDisposablePgTarget,
  assertSafeTestSupabaseUrl,
  createDisposableDatabase,
  disposableEnabled,
} from './helpers/disposable-pg'

describe('R0 production-target protection (disposable-pg)', () => {
  const prevUrl = process.env.HISABCHE_TEST_PG_URL
  const prevFlag = process.env.HISABCHE_TEST_PG_DISPOSABLE
  const prevAllow = process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG

  afterEach(() => {
    if (prevUrl === undefined) delete process.env.HISABCHE_TEST_PG_URL
    else process.env.HISABCHE_TEST_PG_URL = prevUrl
    if (prevFlag === undefined) delete process.env.HISABCHE_TEST_PG_DISPOSABLE
    else process.env.HISABCHE_TEST_PG_DISPOSABLE = prevFlag
    if (prevAllow === undefined) delete process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG
    else process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG = prevAllow
  })

  it('rejects production-looking Supabase URLs and never leaks credentials', () => {
    const secretUrl =
      'postgresql://postgres:super-secret-pass@db.prodref123.supabase.co:5432/postgres'
    let caught: Error | undefined
    try {
      assertDisposablePgTarget(secretUrl)
    } catch (err) {
      caught = err as Error
    }
    expect(caught).toBeDefined()
    expect(caught?.message).toContain('REFUSED:')
    expect(caught?.message).toContain('supabase.co')
    expect(caught?.message).not.toContain('super-secret-pass')
  })

  it('rejects Supabase pooler and non-local hosts (fail-closed)', () => {
    expect(() =>
      assertDisposablePgTarget(
        'postgresql://u:p@aws-0-eu-central-1.pooler.supabase.com:6543/postgres',
      ),
    ).toThrow(/REFUSED:/)
    expect(() => assertDisposablePgTarget('postgresql://u:p@10.0.0.42:5432/postgres')).toThrow(
      /REFUSED:/,
    )
    expect(() =>
      assertDisposablePgTarget('postgresql://u:p@staging-db.internal:5432/postgres'),
    ).toThrow(/REFUSED:/)
  })

  it('rejects malformed URLs and non-postgres protocols', () => {
    expect(() => assertDisposablePgTarget('not-a-valid-url')).toThrow(/REFUSED:/)
    expect(() => assertDisposablePgTarget('https://localhost:5432/postgres')).toThrow(/REFUSED:/)
    expect(() => assertDisposablePgTarget('postgresql://')).toThrow(/REFUSED:/)
  })

  it('allows localhost-only targets', () => {
    expect(assertDisposablePgTarget('postgresql://pg:pw@127.0.0.1:5432/postgres').host).toBe(
      '127.0.0.1',
    )
    expect(assertDisposablePgTarget('postgres://pg:pw@localhost:5432/postgres').host).toBe(
      'localhost',
    )
    expect(assertDisposablePgTarget('postgresql://pg:pw@[::1]:5432/postgres').host).toBe('::1')
  })

  it('disposableEnabled returns false and createDisposableDatabase aborts on unsafe host even if DISPOSABLE=yes', async () => {
    process.env.HISABCHE_TEST_PG_URL =
      'postgresql://postgres:secret-pw@db.prod.supabase.co:5432/postgres'
    process.env.HISABCHE_TEST_PG_DISPOSABLE = 'yes'
    expect(disposableEnabled()).toBe(false)
    await expect(createDisposableDatabase()).rejects.toThrow(/REFUSED:/)
  })

  it('accepts the V8 external opt-in flag and refuses when it is absent', () => {
    process.env.HISABCHE_TEST_PG_URL = 'postgresql://pg:pw@127.0.0.1:5432/postgres'
    delete process.env.HISABCHE_TEST_PG_DISPOSABLE
    delete process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG
    expect(disposableEnabled()).toBe(false)
    process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG = '1'
    expect(disposableEnabled()).toBe(true)
  })

  it('assertSafeTestSupabaseUrl allows placeholder and localhost, rejects real Supabase hosts', () => {
    expect(() => assertSafeTestSupabaseUrl('https://test.supabase.example.com')).not.toThrow()
    expect(() => assertSafeTestSupabaseUrl('http://127.0.0.1:54321')).not.toThrow()
    expect(() => assertSafeTestSupabaseUrl('https://xyzabc.supabase.co')).toThrow(/REFUSED:/)
    expect(() => assertSafeTestSupabaseUrl('invalid-url')).toThrow(/REFUSED:/)
  })
})
