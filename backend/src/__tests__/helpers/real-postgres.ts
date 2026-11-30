// ============================================
// backend/src/__tests__/helpers/real-postgres.ts
//
// A REAL PostgreSQL for the journeys, whichever this machine can start:
//   external disposable  an opt-in throwaway server declared via HISABCHE_TEST_PG_URL +
//                        HISABCHE_ALLOW_EXTERNAL_TEST_PG=1 (legacy spelling:
//                        HISABCHE_TEST_PG_DISPOSABLE=yes; same guards as disposable-pg.ts:
//                        local-only host, own qa_m5_<random> database, dropped on close);
//   embedded-postgres  (CI, Ubuntu) — the binary the other *.pg.test.ts files use;
//   PGlite             real PostgreSQL compiled to WASM, where the embedded binary cannot
//                      start (an antivirus removed it on the owner's machine), when
//                      PGLITE_DIR names a folder with @electric-sql/pglite installed.
// Neither: `engine` is null and the caller SKIPS with SKIP_REASON — never passes.
//
// The exact engine and `SHOW server_version` are printed once when a database opens.
// PGlite is PostgreSQL compiled to WASM; it is reported as `pglite` with its own
// version string and is NEVER labelled as a PostgreSQL 17 server.
// ============================================

import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createDisposableDatabase, disposableEnabled } from './disposable-pg'
import type { Row } from './fake-supabase'
import { freePortSync } from './free-port'
import type { PgRunner } from './pg-mirror'
import { pgTempDir } from './pg-temp-dir'

const localRequire = createRequire(__filename)

/** The embedded binary, if this machine has it. */
function embeddedInitdb(): string | null {
  try {
    const entry = createRequire(localRequire.resolve('embedded-postgres')).resolve(
      `@embedded-postgres/${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch}`,
    )
    let dir = dirname(entry)
    for (let i = 0; i < 4 && !existsSync(join(dir, 'native')); i++) dir = dirname(dir)
    const bin = join(dir, 'native', 'bin', process.platform === 'win32' ? 'initdb.exe' : 'initdb')
    return existsSync(bin) ? bin : null
  } catch {
    return null
  }
}

const PGLITE_DIR = process.env.PGLITE_DIR
const PGLITE_PACKAGE = PGLITE_DIR ? join(PGLITE_DIR, 'node_modules', '@electric-sql', 'pglite') : ''

export const engine: 'external' | 'embedded' | 'pglite' | null = disposableEnabled()
  ? 'external'
  : PGLITE_PACKAGE && existsSync(PGLITE_PACKAGE)
    ? 'pglite'
    : embeddedInitdb()
      ? 'embedded'
      : null

export const SKIP_REASON =
  'BLOCKED_EXTERNAL: no embedded-postgres binary on this machine, PGLITE_DIR is not set, and HISABCHE_TEST_PG_URL + HISABCHE_ALLOW_EXTERNAL_TEST_PG=1 are not declared'

export interface RealDatabase {
  runner: PgRunner
  /** The engine that actually opened — never a guess. */
  engine: 'external' | 'embedded' | 'pglite'
  /** Exact `SHOW server_version` value reported by that engine. */
  serverVersion: string
  close: () => Promise<void>
}

interface PgliteInstance {
  exec: (text: string) => Promise<unknown>
  query: (text: string, params?: unknown[]) => Promise<{ rows: Row[] }>
  close: () => Promise<void>
}

function versionOf(rows: readonly Row[]): string {
  const value = rows[0]?.server_version
  return typeof value === 'string' && value.length > 0 ? value : 'unknown'
}

/** Print the engine and the exact version the server reports; no credential is included. */
function announce(engineName: 'external' | 'embedded' | 'pglite', version: string): void {
  console.log(`[real-postgres] engine=${engineName} server_version=${version}`)
}

export async function openRealDatabase(): Promise<RealDatabase> {
  if (engine === 'external') {
    // Own isolated database on the declared-disposable server; dropped on close.
    const disposable = await createDisposableDatabase()
    const sql = disposable.connect(1)
    const serverVersion = versionOf([...(await sql.unsafe('SHOW server_version'))] as Row[])
    announce('external', serverVersion)
    return {
      engine: 'external',
      serverVersion,
      runner: {
        exec: async (text) => {
          await sql.unsafe(text)
        },
        query: async (text, params) =>
          [...(await sql.unsafe(text, params ? ([...params] as never) : []))] as Row[],
      },
      close: () => disposable.drop(),
    }
  }

  if (engine === 'pglite') {
    const { PGlite } = createRequire(join(PGLITE_DIR ?? '', 'noop.js'))('@electric-sql/pglite') as {
      PGlite: new (options: { extensions: Record<string, unknown> }) => PgliteInstance
    }
    // btree_gist ships with PGlite as a contrib module; Supabase and embedded-postgres have it.
    const contrib = (await import(
      pathToFileURL(join(PGLITE_PACKAGE, 'dist', 'contrib', 'btree_gist.js')).href
    )) as { btree_gist: unknown }
    const db = new PGlite({ extensions: { btree_gist: contrib.btree_gist } })
    const serverVersion = versionOf((await db.query('SHOW server_version')).rows)
    announce('pglite', serverVersion)
    return {
      engine: 'pglite',
      serverVersion,
      runner: {
        exec: async (text) => {
          await db.exec(text)
        },
        query: async (text, params) => (await db.query(text, params ? [...params] : [])).rows,
      },
      close: () => db.close(),
    }
  }

  if (engine !== 'embedded') throw new Error(SKIP_REASON)
  const { default: EmbeddedPostgres } = await import('embedded-postgres')
  const { default: postgres } = await import('postgres')
  const port = freePortSync()
  const pg = new EmbeddedPostgres({
    databaseDir: pgTempDir('hisabche-pg-journey-'),
    port,
    user: 'postgres',
    password: 'test',
    persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    createPostgresUser: process.getuid?.() === 0,
  })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('journey')
  const sql = postgres(`postgres://postgres:test@localhost:${port}/journey`, {
    max: 1,
    onnotice: () => {},
  })
  const serverVersion = versionOf([...(await sql.unsafe('SHOW server_version'))] as Row[])
  announce('embedded', serverVersion)
  return {
    engine: 'embedded',
    serverVersion,
    runner: {
      exec: async (text) => {
        await sql.unsafe(text)
      },
      query: async (text, params) =>
        [...(await sql.unsafe(text, params ? ([...params] as never) : []))] as Row[],
    },
    close: async () => {
      await sql.end({ timeout: 2 })
      await pg.stop()
    },
  }
}
