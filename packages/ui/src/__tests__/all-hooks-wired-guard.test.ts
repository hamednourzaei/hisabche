import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..', '..')
const MAX_API_HOOKS_PER_CONTAINER = 12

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

describe('All exported API hooks have a real domain consumer (no catch-all dump pages)', () => {
  it('leaves zero unexplained orphan hooks across packages/api/src/hooks', () => {
    const hookFiles = walk(join(ROOT, 'packages/api/src/hooks'))
    const hooks: string[] = []
    for (const f of hookFiles) {
      const src = readFileSync(f, 'utf8')
      for (const m of src.matchAll(/^export function (use[A-Za-z0-9_]+)/gm)) {
        hooks.push(m[1]!)
      }
    }

    const consumerFiles = [
      ...walk(join(ROOT, 'packages/ui/src')),
      ...walk(join(ROOT, 'packages/app-shell/src')),
      ...walk(join(ROOT, 'apps/web')),
      ...walk(join(ROOT, 'apps/desktop/src')),
      ...walk(join(ROOT, 'apps/admin')),
    ].filter((f) => !f.includes('capabilities-workbench'))

    const consumerSources = consumerFiles.map((f) => readFileSync(f, 'utf8'))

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

  it(`enforces <= ${MAX_API_HOOKS_PER_CONTAINER} distinct @hisabche/api hooks in new/unwired panels`, () => {
    const unwiredDir = join(ROOT, 'packages/ui/src/components/ui/unwired')
    const domainPanelDirs = [
      unwiredDir,
      join(ROOT, 'packages/ui/src/components/ui/permissions'),
      join(ROOT, 'packages/ui/src/components/ui/analysis'),
      join(ROOT, 'packages/ui/src/components/ui/workflow'),
      join(ROOT, 'packages/ui/src/components/ui/accounting'),
    ]
    const violations: Array<{ file: string; count: number }> = []
    for (const d of domainPanelDirs) {
      for (const f of walk(d)) {
        if (!f.endsWith('-panel.tsx') && !f.includes('unwired')) continue
        const src = readFileSync(f, 'utf8')
        const m = src.match(/import\s*\{([\s\S]*?)\}\s*from\s*['"]@hisabche\/api['"]/)
        if (!m) continue
        const apiHooks = m[1]!
          .split(',')
          .map((s) => s.trim())
          .filter((s) => /^use[A-Z]/.test(s))
        if (apiHooks.length > MAX_API_HOOKS_PER_CONTAINER) {
          violations.push({ file: f, count: apiHooks.length })
        }
      }
    }
    expect(violations).toEqual([])
  })
})
