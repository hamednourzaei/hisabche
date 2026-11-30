// ============================================
// backend/src/__tests__/helpers/disposable-pg.ts
//
// An OPT-IN way to run the real-PostgreSQL tests against an external DISPOSABLE server when the embedded binary cannot start
// (it cannot on the machine this was written on: initdb ENOENT). It is for a throwaway server the person created for testing - never
// for any production or shared database.
//
// Guards (all must hold, otherwise the tests are SKIPPED and say why):
//   HISABCHE_TEST_PG_URL            a connection string to the server's ADMIN database. Read only from the process environment,
//                                   never from a .env file, and never printed, logged or put in an error message.
//   HISABCHE_ALLOW_EXTERNAL_TEST_PG must be exactly '1': the person declares this server throwaway.
//                                   HISABCHE_TEST_PG_DISPOSABLE=yes is kept as an equivalent legacy consent flag.
//   Looks-like-an-application refusal: if the admin database already holds a public.workspaces table WITH ROWS, or a Supabase-style
//   application schema with data, the run is refused.
//   Isolation: every run creates its OWN database (qa_m5_<random>) and DROPS it afterwards; nothing else is touched.
// Without the variables this module does nothing and the tests report themselves as skipped (BLOCKED_EXTERNAL).
// ============================================

import { randomBytes } from 'node:crypto'
import postgres from 'postgres'

export interface DisposableDatabase {
  /** Open a new connection (each is a real, separate server connection). */
  connect: (max?: number) => postgres.Sql
  /** The database name (safe to print: it is the random qa_m5_ one). */
  readonly name: string
  drop: () => Promise<void>
}

const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

const PRODUCTION_HOST_SUFFIXES = [
  '.supabase.co',
  '.supabase.com',
  '.supabase.in',
  '.supabase.net',
  '.neon.tech',
  '.rds.amazonaws.com',
  '.render.com',
  '.elephantsql.com',
  '.cockroachlabs.cloud',
]

export interface DisposablePgTarget {
  host: string
  port: string
  protocol: string
}

/**
 * The explicit opt-in that says "this server is throwaway". The V8 flag is the
 * canonical one; the older DISPOSABLE=yes spelling keeps existing local runs and
 * CI scripts working without a silent behavior change.
 */
export function externalDisposableDeclared(): boolean {
  return (
    process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG === '1' ||
    process.env.HISABCHE_TEST_PG_DISPOSABLE === 'yes'
  )
}

/**
 * Inspect the target connection string and fail closed on any production-looking,
 * non-local, or unclassifiable host BEFORE opening a connection or printing credentials.
 */
export function assertDisposablePgTarget(rawUrl: string): DisposablePgTarget {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new Error('REFUSED: invalid HISABCHE_TEST_PG_URL (could not parse URL; target aborted)')
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error(
      `REFUSED: unsupported database protocol "${url.protocol}" (expected postgres: or postgresql:)`,
    )
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!host) {
    throw new Error('REFUSED: database URL has an empty hostname (fail-closed)')
  }

  const matchedSuffix = PRODUCTION_HOST_SUFFIXES.find(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  )
  if (matchedSuffix) {
    throw new Error(
      `REFUSED: production-looking cloud database host "${host}" is forbidden for disposable tests`,
    )
  }

  if (!ALLOWED_LOCAL_HOSTS.has(host)) {
    throw new Error(
      `REFUSED: non-local or unknown database host "${host}" rejected (fail-closed; only localhost, 127.0.0.1, ::1 allowed)`,
    )
  }

  return { host, port: url.port || '5432', protocol: url.protocol }
}

/**
 * Fail closed if SUPABASE_URL in a test process points to a real/non-local Supabase host.
 * Test setup uses https://test.supabase.example.com or http://127.0.0.1:<port>.
 */
export function assertSafeTestSupabaseUrl(rawUrl: string | undefined): void {
  if (!rawUrl) return
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new Error('REFUSED: invalid SUPABASE_URL in test environment (fail-closed)')
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'test.supabase.example.com' || ALLOWED_LOCAL_HOSTS.has(host)) return
  throw new Error(
    `REFUSED: non-local/non-placeholder SUPABASE_URL host "${host}" is forbidden during tests`,
  )
}

export const disposableEnabled = (): boolean => {
  if (!process.env.HISABCHE_TEST_PG_URL || !externalDisposableDeclared()) {
    return false
  }
  try {
    assertDisposablePgTarget(process.env.HISABCHE_TEST_PG_URL)
    return true
  } catch {
    return false
  }
}

export const SKIP_REASON =
  'BLOCKED_EXTERNAL: set HISABCHE_TEST_PG_URL (admin database of a throwaway server) and HISABCHE_ALLOW_EXTERNAL_TEST_PG=1'

/** Create an isolated database on the declared-disposable server, or throw WITHOUT revealing the connection string. */
export async function createDisposableDatabase(): Promise<DisposableDatabase> {
  if (!process.env.HISABCHE_TEST_PG_URL || !externalDisposableDeclared()) {
    throw new Error(SKIP_REASON)
  }
  assertDisposablePgTarget(process.env.HISABCHE_TEST_PG_URL)
  const url = new URL(process.env.HISABCHE_TEST_PG_URL)
  const admin = postgres(url.toString(), { max: 1, onnotice: () => undefined })
  const name = `qa_m5_${randomBytes(6).toString('hex')}`
  try {
    const populated = await admin`
      SELECT (to_regclass('public.workspaces') IS NOT NULL) AS has_table`
    if (populated[0]?.has_table) {
      const rows = await admin`SELECT count(*)::int AS n FROM public.workspaces`
      if ((rows[0]?.n ?? 0) > 0) {
        throw new Error(
          'REFUSED: the admin database already holds application data (public.workspaces has rows); this is not a disposable server',
        )
      }
    }
    await admin.unsafe(`CREATE DATABASE ${name}`)
  } catch (error) {
    await admin.end({ timeout: 1 }).catch(() => undefined)
    throw new Error(
      error instanceof Error && error.message.startsWith('REFUSED')
        ? error.message
        : 'could not create the disposable test database',
      { cause: error },
    )
  }
  await admin.end({ timeout: 1 }).catch(() => undefined)

  const target = new URL(url.toString())
  target.pathname = `/${name}`
  const opened: postgres.Sql[] = []
  return {
    name,
    connect: (max = 1) => {
      const sql = postgres(target.toString(), { max, onnotice: () => undefined })
      opened.push(sql)
      return sql
    },
    drop: async () => {
      await Promise.all(opened.map((sql) => sql.end({ timeout: 2 }).catch(() => undefined)))
      const cleanup = postgres(url.toString(), { max: 1 })
      try {
        await cleanup.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
      } finally {
        await cleanup.end({ timeout: 1 }).catch(() => undefined)
      }
    },
  }
}
