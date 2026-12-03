// ============================================
// backend/src/__tests__/helpers/embedded-postgres-with-roles.ts
//
// `embedded-postgres` starts an empty cluster, so the Supabase roles (`anon`,
// `authenticated`, `service_role`) are missing and the first migration that names one
// of them aborts with `role "anon" does not exist`. ~170 `*.pg.test.ts` files construct
// `new EmbeddedPostgres(...)` directly, so the fix belongs in the constructor they
// already use, not in each test.
//
// The vitest config aliases `embedded-postgres` to this class. It behaves exactly like
// the real one and additionally creates the roles as soon as the server is up.
//
// The real module is loaded through `createRequire` so the alias does not resolve to
// this file again.
// ============================================

import { createRequire } from 'node:module'
import type EmbeddedPostgresType from 'embedded-postgres'
import postgres from 'postgres'
import { ensureSupabaseRoles } from './pg-supabase-roles'

const require = createRequire(import.meta.url)
const loaded = require('embedded-postgres') as
  typeof EmbeddedPostgresType | { default: typeof EmbeddedPostgresType }
const RealEmbeddedPostgres: typeof EmbeddedPostgresType =
  'default' in loaded && typeof loaded.default === 'function'
    ? loaded.default
    : (loaded as typeof EmbeddedPostgresType)

type Options = NonNullable<ConstructorParameters<typeof EmbeddedPostgresType>[0]>

export default class EmbeddedPostgresWithRoles extends RealEmbeddedPostgres {
  readonly #port: number
  readonly #user: string
  readonly #password: string

  constructor(options?: Options) {
    const resolved: Options = options ?? ({} as Options)
    super(resolved)
    this.#port = resolved.port ?? 5432
    this.#user = resolved.user ?? 'postgres'
    this.#password = resolved.password ?? 'password'
  }

  override async start(): Promise<void> {
    await super.start()
    const url = `postgres://${encodeURIComponent(this.#user)}:${encodeURIComponent(
      this.#password,
    )}@localhost:${this.#port}/postgres`
    const sql = postgres(url, { max: 1, onnotice: () => undefined })
    try {
      await ensureSupabaseRoles(sql)
    } finally {
      await sql.end({ timeout: 2 }).catch(() => undefined)
    }
  }
}
