// ============================================
// backend/src/__tests__/helpers/external-pg-bridge.ts
//
// Opt-in bridge that backs `new EmbeddedPostgres({ port })` with an isolated
// disposable database (`qa_m5_<random>`) on `HISABCHE_TEST_PG_URL` when
// `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1` is explicitly declared.
// ============================================

import { randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import type postgres from 'postgres'
import { assertDisposablePgTarget } from './disposable-pg'
import { ensureSupabaseRoles } from './pg-supabase-roles'

const require = createRequire(import.meta.url)
const realPostgres = require('postgres') as typeof postgres

interface PortMapping {
  defaultDbName: string
  defaultUrl: string
  dbsByName: Map<string, { dbName: string; url: string }>
}

const PORT_MAP_KEY = Symbol.for('hisabche.externalPgPortMap')
const g = globalThis as Record<symbol, Map<number, PortMapping> | undefined>
const portMap: Map<number, PortMapping> =
  g[PORT_MAP_KEY] ?? (g[PORT_MAP_KEY] = new Map<number, PortMapping>())

function getAdminUrl(): URL {
  const raw = process.env.HISABCHE_TEST_PG_URL
  if (!raw) {
    throw new Error('HISABCHE_TEST_PG_URL is not set')
  }
  assertDisposablePgTarget(raw)
  return new URL(raw)
}

async function createIsolatedDb(adminUrl: URL): Promise<{ dbName: string; url: string }> {
  const admin = realPostgres(adminUrl.toString(), { max: 1, onnotice: () => undefined })
  const dbName = `qa_m5_${randomBytes(6).toString('hex')}`
  try {
    await admin.unsafe(`CREATE DATABASE ${dbName}`)
  } finally {
    await admin.end({ timeout: 1 }).catch(() => undefined)
  }
  const target = new URL(adminUrl.toString())
  target.pathname = `/${dbName}`
  return { dbName, url: target.toString() }
}

/** Create the Supabase roles on the isolated database (cluster-global, idempotent). */
async function ensureIsolatedRoles(url: string): Promise<void> {
  const sql = realPostgres(url, { max: 1, onnotice: () => undefined })
  try {
    await ensureSupabaseRoles(sql)
  } finally {
    await sql.end({ timeout: 1 }).catch(() => undefined)
  }
}

async function dropIsolatedDb(adminUrl: URL, dbName: string): Promise<void> {
  const admin = realPostgres(adminUrl.toString(), { max: 1, onnotice: () => undefined })
  try {
    await admin.unsafe(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`)
  } finally {
    await admin.end({ timeout: 1 }).catch(() => undefined)
  }
}

export function resolveMappedPgTarget(
  host: string,
  port: number,
  database?: string,
): { url: string; port: number } | null {
  const normHost = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (normHost !== 'localhost' && normHost !== '127.0.0.1' && normHost !== '::1') {
    return null
  }
  const mapping = portMap.get(port)
  if (!mapping) return null

  const requestedDb = (database ?? '').replace(/^\//, '')
  if (requestedDb && mapping.dbsByName.has(requestedDb)) {
    return { url: mapping.dbsByName.get(requestedDb)!.url, port }
  }
  return { url: mapping.defaultUrl, port }
}

export function resolveMappedPgUrl(rawUrl: string): { url: string; port: number | null } {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return { url: rawUrl, port: null }
  }
  const port = Number(parsed.port || '5432')
  const resolved = resolveMappedPgTarget(parsed.hostname, port, parsed.pathname)
  if (!resolved) return { url: rawUrl, port: null }
  return resolved
}

export async function ensureMappedDatabase(port: number, name: string): Promise<void> {
  const mapping = portMap.get(port)
  if (!mapping) return
  if (mapping.dbsByName.size === 1 && mapping.dbsByName.has('postgres') && name !== 'postgres') {
    mapping.dbsByName.set(name, {
      dbName: mapping.defaultDbName,
      url: mapping.defaultUrl,
    })
    return
  }
  if (!mapping.dbsByName.has(name)) {
    const created = await createIsolatedDb(getAdminUrl())
    mapping.dbsByName.set(name, created)
  }
}

export default class ExternalEmbeddedPostgres {
  private readonly port: number
  private adminUrl: URL | null = null

  constructor(options: { port?: number } = {}) {
    this.port = options.port ?? 5432
  }

  async initialise(): Promise<void> {
    this.adminUrl = getAdminUrl()
    const created = await createIsolatedDb(this.adminUrl)
    await ensureIsolatedRoles(created.url)
    portMap.set(this.port, {
      defaultDbName: created.dbName,
      defaultUrl: created.url,
      dbsByName: new Map([['postgres', created]]),
    })
  }

  async start(): Promise<void> {
    // External PostgreSQL server is already running.
  }

  async createDatabase(name: string): Promise<void> {
    await ensureMappedDatabase(this.port, name)
  }

  async stop(): Promise<void> {
    const mapping = portMap.get(this.port)
    if (!mapping || !this.adminUrl) return
    portMap.delete(this.port)
    const uniqueDbNames = new Set<string>([
      mapping.defaultDbName,
      ...Array.from(mapping.dbsByName.values()).map((entry) => entry.dbName),
    ])
    for (const dbName of uniqueDbNames) {
      await dropIsolatedDb(this.adminUrl, dbName).catch(() => undefined)
    }
  }
}
