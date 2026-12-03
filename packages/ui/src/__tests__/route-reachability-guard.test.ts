import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NAV_CONTRACT } from '@hisabche/ui-contract'

const ROOT = join(__dirname, '..', '..', '..', '..')

/**
 * Routes in app-shell that are intentionally deep-link/parameterized/sub-hub routes
 * rather than top-level sidebar destinations.
 */
const DEEP_LINK_ONLY: Readonly<Record<string, string>> = {
  '/': 'App root layout / dashboard home',
  '/login': 'Unauthenticated entry screen',
  '/onboarding': 'Post-signup onboarding wizard',
  '/dashboard': 'Alias redirecting to /',
  '/invoices/new': 'Triggered from New Sale/Purchase CTA and command palette',
  '/invoices/new/preview': 'Step inside invoice builder flow',
  '/invoices/:id': 'Opened from invoices list',
  '/warehouse/:id': 'Opened from warehouse/products list',
  '/customers/:id': 'Opened from customers list',
  '/activities': 'Opened from notification bell / activity link',
  '/sync-center': 'Opened from sync status pill in top bar',
  '/settings/engagement': 'Sub-section of Settings',
  '/engagement': 'Alias/sub-hub of Customers & Public Experience',
  '/developers': 'Linked from Settings -> DevelopersSection',
  '/marketplace': 'Linked from Settings / Market Seller',
  '/team-and-payroll/:id': 'Employee detail opened from Team & Payroll',
  '/operations': 'Role-home route for technician/driver',
  '/accountant': 'Legacy redirect to /accounting',
  '/human-resources': 'Legacy redirect to /team-and-payroll',
  '/stock-count': 'Opened from Warehouse cycle-count tab',
  '/audit': 'Sub-section inside Governance / Permissions',
  '/ui-lab': 'Internal UI component preview route',
  '/public-task/:token': 'Unauthenticated public task link',
  '/public-invoice/:token': 'Unauthenticated public invoice link',
  '/portal/:token': 'Unauthenticated customer portal link',
  '/my-attendance/:token': 'Unauthenticated employee attendance link',
  '/sales': 'Legacy redirect to /invoices',
  '/sales/new': 'Legacy redirect to /invoices/new',
  '/sales/:id': 'Legacy redirect to /invoices/:id',
  '/inventory': 'Legacy redirect to /warehouse',
  '/sync': 'Legacy redirect to /sync-center',
  '/quick-invoice': 'Legacy redirect to /invoices/new',
  '/orders': 'Legacy redirect to /invoices',
  '/cash': 'Legacy redirect to /till',
  '/reports': 'Legacy redirect to /analysis',
  '/team': 'Legacy redirect to /team-and-payroll',
  '/crm': 'Legacy redirect to /customers',
  '/sales-followup': 'Legacy redirect to /customers',
  '/tasks': 'Legacy redirect to /customers',
  '/campaigns': 'Legacy redirect to /customers',
  '/customer-list': 'Legacy redirect to /customers',
  '/product-list': 'Legacy redirect to /warehouse',
  '/expiry': 'Legacy redirect to /warehouse',
  '/timesheets': 'Legacy redirect to /team-and-payroll',
  '/permissions': 'Legacy redirect to /settings',
  '/purchasing': 'Legacy redirect to /invoices',
  '/promotions': 'Legacy redirect to /invoices?tab=pricing',
  '/bank': 'Legacy redirect to /accounting',
  '/assets': 'Legacy redirect to /accounting',
  '/budgets': 'Legacy redirect to /accounting',
  '/workflow-templates': 'Legacy redirect to /approvals',
  '/conflicts': 'Legacy redirect to /sync-center',
  '/data-migration': 'Legacy redirect to /settings',
  '/wallet': 'Legacy redirect to /billing',
  '/referrals': 'Legacy redirect to /billing',
  '/accounting-workspace': 'Legacy redirect to /accounting',
  '/sales-workspace': 'Legacy redirect to /invoices',
  '/inventory-workspace': 'Legacy redirect to /warehouse',
  '/people-workspace': 'Legacy redirect to /customers',
  '/workflow': 'Legacy redirect to /approvals',
}

describe('App-shell route reachability guard (C1/C6)', () => {
  it('ensures every app-shell route is in NAV_CONTRACT or documented DEEP_LINK_ONLY and no workbench exists', () => {
    const appSrc = readFileSync(join(ROOT, 'packages/app-shell/src/app/app.tsx'), 'utf8')
    const routePaths = [...appSrc.matchAll(/path:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!)

    expect(routePaths).not.toContain('capabilities-workbench')

    const navPaths = new Set(NAV_CONTRACT.map((n) => n.path))
    const unreachable: string[] = []

    for (const raw of routePaths) {
      if (raw === '*' || raw === 'index') continue
      const normalized = raw.startsWith('/') ? raw : `/${raw}`
      if (navPaths.has(normalized)) continue
      if (Object.prototype.hasOwnProperty.call(DEEP_LINK_ONLY, normalized)) continue
      // Allow parameterized or nested sub-routes under a nav contract root
      const rootSeg = `/${normalized.split('/').filter(Boolean)[0] ?? ''}`
      if (navPaths.has(rootSeg) || Object.prototype.hasOwnProperty.call(DEEP_LINK_ONLY, rootSeg)) {
        continue
      }
      unreachable.push(normalized)
    }

    expect(unreachable).toEqual([])
  })
})
