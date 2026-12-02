import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..', '..')
const REFACTORED_FILES = [
  'packages/ui/src/components/ui/button.tsx',
  'packages/ui/src/components/ui/hub-tabs.tsx',
  'packages/ui/src/components/ui/ui-lab/ui-lab-container.tsx',
  'packages/ui/src/components/ui/dialog.tsx',
  'packages/ui/src/components/ui/alert-dialog.tsx',
  'packages/ui/src/components/ui/billing/UsageWidget.tsx',
  'packages/ui/src/components/ui/customers/customer-360-header.tsx',
  'packages/ui/src/components/ui/page-template.tsx',
  'packages/ui/src/components/ui/dashboard/dashboard-view.tsx',
  'packages/ui/src/components/ui/invoices/invoices-view.tsx',
  'packages/ui/src/components/ui/invoice-detail/invoice-installments-panel.tsx',
  'packages/ui/src/components/ui/invoice-detail/invoice-late-fee-panel.tsx',
  'packages/ui/src/components/ui/warehouse/containers/warehouse-tabs-container.tsx',
  'packages/ui/src/components/ui/accounting/AccountingPage.tsx',
  'packages/ui/src/components/ui/page-hub.tsx',
  'packages/ui/src/components/ui/crm/crm-view.tsx',
  'packages/ui/src/components/ui/team-and-payroll/team-and-payroll-view.tsx',
  'packages/ui/src/components/ui/human-resources/hr-view.tsx',
  'packages/ui/src/components/ui/settings/settings-page.tsx',
  'packages/ui/src/components/ui/billing/containers/BillingContainer.tsx',
]

describe('UI Contract Enforcement (DTCG tokens, logical CSS, no palette drift)', () => {
  it('provides valid DTCG token definitions', () => {
    const raw = readFileSync(join(ROOT, 'packages/design-tokens/src/dtcg.tokens.json'), 'utf8')
    const parsed = JSON.parse(raw) as Record<string, unknown>
    expect(parsed.brand).toBeDefined()
    expect(parsed.semantic).toBeDefined()
    expect(parsed.density).toBeDefined()
  })

  it.each(REFACTORED_FILES)(
    '%s has zero raw hex, zero Tailwind palette classes, and zero physical direction props',
    (rel) => {
      const src = readFileSync(join(ROOT, rel), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '')
      expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(src).not.toMatch(
        /\b(?:bg|text|border)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
      )
      expect(src).not.toMatch(/\b(?:ml|mr|pl|pr|text-left|text-right|border-l|border-r|right)-/)
      expect(src).not.toMatch(/\bleft-(?!1\/2\b)/)
    },
  )
})
