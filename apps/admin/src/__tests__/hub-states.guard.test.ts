// ============================================
// apps/admin/src/__tests__/hub-states.guard.test.ts
//
// Four states are not optional on a screen that reads a server: loading, error,
// empty and data. A hub that lost one of them does not crash — it shows a blank
// card on a slow network, or an empty table after a 500, which reads as «no
// data» rather than «could not read». That is the failure this guard names.
//
// Each hub is read as a SURFACE: the hub screen plus every directory it composes
// (the workspaces/users tabs under customers, the CMS and blog clients under
// content, the servers panel under operations). A decomposed file still counts.
// ============================================

import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const adminRoot = path.resolve(__dirname, '../..')

const HUBS: Record<string, string[]> = {
  dashboard: ['app/[lang]/(admin)/dashboard'],
  customers: [
    'app/[lang]/(admin)/customers',
    'app/[lang]/(admin)/users',
    'app/[lang]/(admin)/workspaces',
    'app/[lang]/(admin)/subscriptions',
    'components/customers',
  ],
  revenue: ['app/[lang]/(admin)/revenue', 'app/[lang]/(admin)/wallet'],
  offline: ['app/[lang]/(admin)/offline'],
  product: [
    'app/[lang]/(admin)/product',
    'app/[lang]/(admin)/ai',
    'app/[lang]/(admin)/oauth-apps',
    'app/[lang]/(admin)/market',
  ],
  operations: ['app/[lang]/(admin)/operations', 'app/[lang]/(admin)/servers'],
  content: ['app/[lang]/(admin)/content', 'components/blog', 'components/cms'],
  security: ['app/[lang]/(admin)/security', 'app/[lang]/(admin)/audit-logs'],
}

function surface(roots: string[]): string {
  const skip = new Set(['node_modules', '.next', '__tests__', 'dist'])
  let source = ''
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.tsx')) source += fs.readFileSync(full, 'utf-8')
    }
  }
  for (const root of roots) {
    const dir = path.join(adminRoot, root)
    expect(fs.existsSync(dir), `hub surface ${root} must exist`).toBe(true)
    if (fs.existsSync(dir)) walk(dir)
  }
  return source
}

describe('every hub draws loading, error and empty states', () => {
  for (const [hub, roots] of Object.entries(HUBS)) {
    it(`${hub}: loading, error and empty are all rendered by the hub surface`, () => {
      const source = surface(roots)
      const loading = source.includes('<Skeleton') || source.includes('aria-busy="true"')
      const error = source.includes('<ErrorState') || source.includes('role="alert"')
      const empty =
        source.includes('<EmptyState') ||
        source.includes('emptyState=') ||
        source.includes('emptyMessage=')
      expect({ hub, loading, error, empty }).toEqual({
        hub,
        loading: true,
        error: true,
        empty: true,
      })
    })
  }

  it('the hub list is the frozen eight', () => {
    expect(Object.keys(HUBS)).toEqual([
      'dashboard',
      'customers',
      'revenue',
      'offline',
      'product',
      'operations',
      'content',
      'security',
    ])
  })
})
