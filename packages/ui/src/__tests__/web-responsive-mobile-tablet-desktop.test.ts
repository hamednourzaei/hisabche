import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..', '..')
const read = (...parts: string[]) => readFileSync(join(ROOT, ...parts), 'utf8')
const stripComments = (source: string) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\/.*/g, '')
    .split(/\s+/)
    .join(' ')

const ui = (...parts: string[]) =>
  stripComments(read('packages', 'ui', 'src', 'components', 'ui', ...parts))

const web = (...parts: string[]) => stripComments(read('apps', 'web', 'app', '[lang]', ...parts))

describe('Web responsive layout and touch-target guards (Mobile, iPad, Computer)', () => {
  it('Drawer constrains width to viewport on narrow phones and enlarges close button below lg', () => {
    const src = ui('customers', 'datagrid', 'drawer.tsx')
    expect(src).toContain('w-full max-w-[480px]')
    expect(src).toContain('max-w-full')
    expect(src).toContain('min-h-[44px] min-w-[44px]')
  })

  it('NotificationBell caps floating panel inside narrow viewports and keeps >=44px touch trigger', () => {
    const src = ui('notification-bell.tsx')
    expect(src).toContain('w-[min(400px,calc(100vw-2rem))]')
    expect(src).toContain('min-h-[44px] min-w-[44px]')
  })

  it('DashboardHeader keeps >=44px touch targets below lg and caps IdentityMenu truncation on iPad/mobile', () => {
    const src = ui('dashboard-header.tsx')
    expect(src).toContain('max-w-[140px] sm:max-w-[185px] lg:max-w-[240px]')
    expect(src).toContain('min-h-[44px] items-center gap-2 rounded-lg')
    expect(src).toContain('min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-1.5')
    expect(src).toContain('min-h-[44px] items-center justify-center rounded-full px-4 py-2')
  })

  it('Public TopNav, PublicAuthActions, PageCustomizer, TableToolbar, AuthShell, and ResetPassword keep >=44px touch targets on touch screens', () => {
    expect(ui('navigation', 'top-nav.tsx')).toContain('size-11 items-center justify-center')
    expect(ui('navigation', 'public-auth-actions.tsx')).toContain('min-h-11')
    expect(ui('page-customizer.tsx')).toContain('size-11 lg:size-9')
    expect(ui('data-table', 'table-toolbar.tsx')).toContain('size-11 md:size-9')
    expect(ui('auth', 'AuthShell.tsx')).toContain('min-h-[44px] min-w-[44px]')
    expect(web('reset-password', 'ResetPasswordClient.tsx')).toContain('min-h-[44px] min-w-[44px]')
    expect(web('legal', 'LegalPageClient.tsx')).toContain('min-h-[44px]')
  })

  it('Modals and billing quota grids stack cleanly in 1 column on mobile phones', () => {
    expect(ui('billing', 'containers', 'BillingContainer.tsx')).toContain(
      'grid-cols-1 gap-4 sm:grid-cols-2',
    )
    expect(ui('add-product-modal.tsx')).toContain('grid-cols-1 gap-3 sm:grid-cols-2')
    expect(ui('customers', 'AddCustomerModal.tsx')).toContain('grid-cols-1 gap-2 sm:grid-cols-2')
  })

  it('InvoiceDocument allows multi-axis touch scroll without locking out horizontal drags', () => {
    const src = ui('invoice-detail', 'invoice-document.tsx')
    expect(src).toContain('[touch-action:pan-x_pan-y]')
    expect(src).not.toContain('touch-pan-y')
  })
})
