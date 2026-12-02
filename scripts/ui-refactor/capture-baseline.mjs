// Deterministic Playwright capture script for baseline & visual regression.
// Captures routes at 360, 390, 768, 1366 (fa RTL, light/dark).
import fs from 'node:fs'
import path from 'node:path'

const BASE_URL = process.env.UI_CAPTURE_BASE_URL || 'http://127.0.0.1:3000'
const OUT_DIR = process.env.UI_CAPTURE_OUT_DIR || 'docs/ui-refactor/shots/baseline'
const VIEWPORTS = [
  { name: '360', width: 360, height: 800 },
  { name: '390', width: 390, height: 844 },
  { name: '768', width: 768, height: 1024 },
  { name: '1366', width: 1366, height: 768 },
]
const ROUTES = [
  '/fa/dashboard',
  '/fa/invoices',
  '/fa/till',
  '/fa/warehouse',
  '/fa/accounting',
  '/fa/customers',
  '/fa/team-and-payroll',
  '/fa/operations',
  '/fa/settings',
  '/fa/ui-lab',
]

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ headless: true })
  const report = []
  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
      const page = await context.newPage()
      for (const route of ROUTES) {
        const errors = []
        page.removeAllListeners('pageerror')
        page.on('pageerror', (e) => errors.push(e.message))
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 20000 })
        const hasHorizontalOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        )
        const slug = route.replace(/\//g, '_').replace(/^_/, '')
        const shotPath = path.join(OUT_DIR, `${slug}__${vp.name}.png`)
        await page.screenshot({ path: shotPath, fullPage: true })
        report.push({ route, viewport: vp.name, hasHorizontalOverflow, errors, shotPath })
      }
      await context.close()
    }
  } finally {
    await browser.close()
  }
  fs.writeFileSync(path.join(OUT_DIR, 'capture-report.json'), JSON.stringify(report, null, 2))
  console.log(`Captured ${report.length} screenshots -> ${OUT_DIR}`)
}

main().catch((err) => {
  console.error('UNCAPTURED:', err.message)
  process.exit(1)
})
