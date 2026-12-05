import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { ADMIN_NAV } from '../../components/admin-shell/admin-nav'

describe('Admin 8 Hubs & Redirects', () => {
  const monorepoRoot = path.resolve(__dirname, '../../../../')
  const adminRoot = path.resolve(__dirname, '../..')
  const expectedHubs = [
    'dashboard',
    'customers',
    'revenue',
    'offline',
    'product',
    'operations',
    'content',
    'security',
  ]

  it('ADMIN_NAV defines exactly the 8 target hubs in order', () => {
    const hubIds = ADMIN_NAV.map((item) => item.id)
    expect(hubIds).toEqual(expectedHubs)
  })

  it('every hub has localized title and description in fa, af, and en', () => {
    const locales = ['fa', 'af', 'en'] as const

    for (const locale of locales) {
      const messagesPath = path.join(monorepoRoot, `packages/i18n/messages/${locale}/common.json`)
      const messages = JSON.parse(fs.readFileSync(messagesPath, 'utf-8'))

      for (const hub of expectedHubs) {
        expect(messages.admin?.nav?.[hub], `Missing admin.nav.${hub} in ${locale}`).toBeTruthy()
        expect(
          messages.admin?.nav?.[`${hub}Desc`],
          `Missing admin.nav.${hub}Desc in ${locale}`,
        ).toBeTruthy()
        expect(
          messages.admin?.hubs?.[hub]?.title,
          `Missing admin.hubs.${hub}.title in ${locale}`,
        ).toBeTruthy()
      }
    }
  })

  it('all 8 hub pages exist under apps/admin/app/[lang]/(admin)/', () => {
    const adminAppDir = path.resolve(__dirname, '../../app/[lang]/(admin)')

    for (const hub of expectedHubs) {
      const pagePath = path.join(adminAppDir, hub, 'page.tsx')
      expect(fs.existsSync(pagePath), `Page for hub ${hub} must exist at ${pagePath}`).toBe(true)
    }
  })

  it('redirects table covers all legacy routes in next.config.js and proxy.ts', () => {
    const nextConfigPath = path.resolve(__dirname, '../../next.config.js')
    const nextConfigContent = fs.readFileSync(nextConfigPath, 'utf-8')

    const legacyRoutes = [
      'workspaces',
      'users',
      'subscriptions',
      'wallet',
      'ai',
      'oauth-apps',
      'market',
      'servers',
      'blog',
      'audit-logs',
    ]

    for (const route of legacyRoutes) {
      expect(nextConfigContent).toContain(`/${route}`)
    }

    const proxyPath = path.resolve(__dirname, '../../proxy.ts')
    const proxyContent = fs.readFileSync(proxyPath, 'utf-8')

    for (const route of legacyRoutes) {
      expect(proxyContent).toContain(`'/${route}'`)
    }
  })

  // ── A redirect is only correct if it lands somewhere that still exists ────
  //
  // `source: '/fa/workspaces'` → `destination: '/fa/customers?tab=workspaces'`
  // breaks silently in two ways: the hub page is renamed, or the hub stops
  // declaring the tab the address names. Neither is a type error, and both are
  // a 404 / a wrong tab for whoever bookmarked the old address.

  const nextConfigContent = fs.readFileSync(path.resolve(adminRoot, 'next.config.js'), 'utf-8')
  const redirects = [
    ...nextConfigContent.matchAll(
      /source:\s*'\/:lang\(fa\|af\|en\)\/([^']+)',\s*destination:\s*'\/:lang\/([^']+)'/g,
    ),
  ].map((match) => ({ from: match[1]!, to: match[2]! }))

  const SCREEN: Record<string, string> = {
    customers: 'app/[lang]/(admin)/customers/customers-client.tsx',
    revenue: 'app/[lang]/(admin)/revenue/revenue-client.tsx',
    product: 'app/[lang]/(admin)/product/product-client.tsx',
    operations: 'app/[lang]/(admin)/operations/operations-client.tsx',
    content: 'app/[lang]/(admin)/content/content-client.tsx',
    security: 'app/[lang]/(admin)/security/security-client.tsx',
  }

  /** A decomposed screen lives in its file plus its `sections/` folder. */
  const readScreen = (relative: string) => {
    const full = path.join(adminRoot, relative)
    let source = fs.readFileSync(full, 'utf-8')
    const sections = path.join(path.dirname(full), 'sections')
    if (fs.existsSync(sections)) {
      source += fs
        .readdirSync(sections)
        .map((file) => fs.readFileSync(path.join(sections, file), 'utf-8'))
        .join('')
    }
    return source
  }

  const tabOf = (to: string) => {
    const query = to.split('?')[1]
    return query ? new URLSearchParams(query).get('tab') : null
  }

  it('every legacy address is redirected permanently to an existing hub', () => {
    expect(redirects.length).toBeGreaterThanOrEqual(10)
    const broken: string[] = []
    for (const redirect of redirects) {
      const hub = redirect.to.split('?')[0]!
      const page = path.join(adminRoot, 'app/[lang]/(admin)', hub, 'page.tsx')
      if (!fs.existsSync(page)) broken.push(`${redirect.from}: no page for hub "${hub}"`)
    }
    expect(broken).toEqual([])

    const permanent = [...nextConfigContent.matchAll(/permanent:\s*(true|false)/g)].map((m) => m[1])
    expect(permanent.filter((value) => value !== 'true')).toEqual([])
  })

  it('every redirected tab is declared by the hub that receives it', () => {
    const broken: string[] = []
    for (const redirect of redirects) {
      const hub = redirect.to.split('?')[0]!
      const tab = tabOf(redirect.to)
      if (!tab) continue
      const screen = SCREEN[hub]
      if (!screen) {
        broken.push(`${redirect.from}: no screen mapped for hub "${hub}"`)
        continue
      }
      const source = readScreen(screen)
      // Tab ids are string literals in the hub's TABS list.
      if (!source.includes(`'${tab}'`) && !source.includes(`"${tab}"`)) {
        broken.push(`${redirect.from}: hub "${hub}" does not declare tab "${tab}"`)
      }
    }
    expect(broken).toEqual([])
  })
})
