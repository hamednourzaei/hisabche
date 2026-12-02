// ============================================
// backend/src/__tests__/helpers/external-postgres-shim.ts
//
// Wraps the real `postgres` driver in `pg` vitest runs ONLY when
// `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1` is active:
// 1. Rewrites localhost:<port> (URL string or { host, port } options) to the
//    isolated disposable database (`qa_m5_<random>`) registered for <port>.
// 2. Makes cluster-wide `CREATE ROLE anon|authenticated|service_role` idempotent
//    (preserving `service_role` BYPASSRLS) and routes `CREATE DATABASE <name>`
//    to `ensureMappedDatabase(port, name)` so parallel/sequential tests never
//    collide on cluster-global roles or database names.
// ============================================

import { createRequire } from 'node:module'
import type postgres from 'postgres'
import {
  ensureMappedDatabase,
  resolveMappedPgTarget,
  resolveMappedPgUrl,
} from './external-pg-bridge'

const require = createRequire(import.meta.url)
const realPostgres = require('postgres') as typeof postgres

function rewriteClusterRoleSql(sqlText: string): string {
  // Skip rewriting if the SQL already guards role creation with DO $$ / duplicate_object.
  if (/\bDO\s+\$\$/i.test(sqlText) || /\bduplicate_object\b/i.test(sqlText)) {
    return sqlText
  }
  // Replace bare `CREATE ROLE anon|authenticated|service_role ...;` statements
  // with idempotent DO blocks so a shared cluster does not fail with 42710.
  return sqlText.replace(
    /\bCREATE\s+ROLE\s+(anon|authenticated|service_role)\b([^;]*);/gi,
    (_full, role: string, rest: string) => {
      const safeRole = role.toLowerCase()
      const fullStmt = `CREATE ROLE ${safeRole}${rest}`
      const ensureBypass =
        safeRole === 'service_role' && /\bBYPASSRLS\b/i.test(rest)
          ? ` ALTER ROLE service_role WITH BYPASSRLS;`
          : ''
      return `DO $$ BEGIN ${fullStmt}; EXCEPTION WHEN duplicate_object THEN NULL; END $$;${ensureBypass}`
    },
  )
}

function wrapSqlClient(sql: postgres.Sql, mappedPort: number | null): postgres.Sql {
  if (mappedPort === null) return sql

  const origUnsafe = sql.unsafe.bind(sql)
  const wrappedUnsafe = (query: string, parameters?: unknown[], queryOptions?: unknown) => {
    const createDbMatch = /^\s*CREATE\s+DATABASE\s+([a-zA-Z0-9_"]+)\s*;?\s*$/i.exec(query)
    if (createDbMatch) {
      const dbName = createDbMatch[1]!.replace(/"/g, '')
      return ensureMappedDatabase(mappedPort, dbName).then(() => []) as ReturnType<
        typeof origUnsafe
      >
    }
    const rewritten = rewriteClusterRoleSql(query)
    return origUnsafe(rewritten, parameters as never, queryOptions as never)
  }

  const handler: ProxyHandler<postgres.Sql> = {
    apply(target, thisArg, argArray) {
      const strings = argArray[0] as TemplateStringsArray | undefined
      if (Array.isArray(strings) && strings.length === 1) {
        const raw = strings[0] ?? ''
        const createDbMatch = /^\s*CREATE\s+DATABASE\s+([a-zA-Z0-9_"]+)\s*;?\s*$/i.exec(raw)
        if (createDbMatch) {
          const dbName = createDbMatch[1]!.replace(/"/g, '')
          return ensureMappedDatabase(mappedPort, dbName).then(() => [])
        }
      }
      return Reflect.apply(target, thisArg, argArray)
    },
    get(target, prop, receiver) {
      if (prop === 'unsafe') return wrappedUnsafe
      const val = Reflect.get(target, prop, receiver)
      return typeof val === 'function' ? val.bind(target) : val
    },
  }

  return new Proxy(sql, handler)
}

function wrappedPostgres(
  urlOrOptions?: string | postgres.Options<Record<string, postgres.PostgresType>>,
  options?: postgres.Options<Record<string, postgres.PostgresType>>,
) {
  if (typeof urlOrOptions === 'string') {
    const resolved = resolveMappedPgUrl(urlOrOptions)
    return wrapSqlClient(realPostgres(resolved.url, options), resolved.port)
  }

  if (urlOrOptions && typeof urlOrOptions === 'object') {
    const opts = urlOrOptions as Record<string, unknown>
    const host = typeof opts.host === 'string' ? opts.host : 'localhost'
    const port = typeof opts.port === 'number' ? opts.port : Number(opts.port || 5432)
    const db = typeof opts.database === 'string' ? opts.database : undefined
    const resolved = resolveMappedPgTarget(host, port, db)
    if (resolved) {
      const cleanOpts: Record<string, unknown> = { ...opts }
      delete cleanOpts.host
      delete cleanOpts.port
      delete cleanOpts.database
      delete cleanOpts.user
      delete cleanOpts.username
      delete cleanOpts.password
      delete cleanOpts.pass
      return wrapSqlClient(
        realPostgres(
          resolved.url,
          cleanOpts as postgres.Options<Record<string, postgres.PostgresType>>,
        ),
        resolved.port,
      )
    }
  }

  return realPostgres(urlOrOptions as postgres.Options<Record<string, postgres.PostgresType>>)
}

Object.assign(wrappedPostgres, realPostgres)

export default wrappedPostgres as unknown as typeof postgres
