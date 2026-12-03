import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..', '..')

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (
      ['node_modules', '__tests__', '.next', 'dist', 'out', 'build', 'android', 'ios'].includes(
        entry,
      )
    )
      continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.(ts|tsx)$/.test(entry) && !/\.test\./.test(entry)) out.push(full)
  }
  return out
}

const INFRA_ONLY_HOOKS: Record<string, string> = {
  useAuthReady: 'Internal React Query auth-readiness helper hook',
  useLogin: 'Served by packages/auth login flow',
  useSignUp: 'Served by packages/auth signup flow',
  useLogout: 'Served by packages/auth logout flow',
  useTransactions: 'Superseded by useLedger in financial screens',
}

describe('All exported API hooks have a consumer screen or documented INFRA_ONLY exception', () => {
  it('leaves zero unexplained orphan hooks across packages/api/src/hooks', () => {
    const hookFiles = walk(join(ROOT, 'packages/api/src/hooks'))
    const hooks: string[] = []
    for (const f of hookFiles) {
      const src = readFileSync(f, 'utf8')
      for (const m of src.matchAll(/^export function (use[A-Za-z0-9_]+)/gm)) {
        hooks.push(m[1]!)
      }
    }

    const consumerSources = [
      ...walk(join(ROOT, 'packages/ui/src')),
      ...walk(join(ROOT, 'packages/app-shell/src')),
      ...walk(join(ROOT, 'apps/web')),
      ...walk(join(ROOT, 'apps/desktop/src')),
      ...walk(join(ROOT, 'apps/admin')),
    ].map((f) => readFileSync(f, 'utf8'))

    const unexplained: string[] = []
    for (const h of hooks) {
      if (Object.prototype.hasOwnProperty.call(INFRA_ONLY_HOOKS, h)) continue
      const re = new RegExp(`\\b${h}\\b`)
      if (!consumerSources.some((src) => re.test(src))) {
        unexplained.push(h)
      }
    }

    expect(unexplained).toEqual([])
  })
})
