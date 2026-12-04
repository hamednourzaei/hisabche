import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const WEB = process.env.JOURNEY_WEB_URL ?? 'http://localhost:3039'
const API = process.env.JOURNEY_API_URL ?? 'http://127.0.0.1:4100'
const REPO = join(__dirname, '..', '..', '..')
const OUT = process.env.SHOT_DIR ?? join(REPO, 'e2e-evidence')

const GUIDE_STEPS: Array<{ stepId: string; routeId: string }> = (() => {
  const source = readFileSync(
    join(REPO, 'packages', 'ui-contract', 'src', 'guide-catalog.ts'),
    'utf8',
  )
  const steps: Array<{ stepId: string; routeId: string }> = []
  for (const block of source.matchAll(/steps\('([a-z-]+)', \[([\s\S]*?)\n {2}\]\)/g)) {
    for (const id of (block[2] ?? '').matchAll(/^ {6}id: '([^']+)'/gm)) {
      steps.push({ stepId: id[1] ?? '', routeId: block[1] ?? '' })
    }
  }
  return steps
})()

function pacer(page: Page) {
  const calls: number[] = []
  page.on('request', (r) => {
    if (r.url().startsWith(API) && r.method() !== 'OPTIONS') calls.push(Date.now())
  })
  return async () => {
    for (;;) {
      const now = Date.now()
      while (calls.length && now - (calls[0] ?? now) > 60_000) calls.shift()
      if (calls.length < 50) return
      await page.waitForTimeout(2_000)
    }
  }
}

test.setTimeout(300_000)

test('capture desktop + mobile screenshots in fa/af/en', async ({ page }) => {
  const pace = pacer(page)
  const address = '10.99.0.7'
  await page.route(`${API}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': address } }),
  )
  await page.addLocatorHandler(page.locator('[data-guide-layer]'), async () => {
    await page.keyboard.press('Escape')
  })

  // Signup
  await page.goto(`${WEB}/fa/signup`, { waitUntil: 'networkidle', timeout: 180_000 })
  await page.fill('#signup-fullName', 'مالک نمایش')
  await page.fill('#signup-businessName', 'دکان نمایش')
  await page.fill('#signup-email', `shots-${Date.now()}@journey.test`)
  await page.fill('#signup-password', 'Journey-Pass-1234')
  const signedUp = page.waitForResponse(
    (r) => r.url().endsWith('/api/auth/signup') && r.request().method() === 'POST',
  )
  await page.locator('form:has(#signup-email) button[type=submit]').click()
  const session = (await (await signedUp).json()) as { token?: string }
  expect(session.token).toBeTruthy()
  for (let at = 0; at < GUIDE_STEPS.length; at += 100) {
    let status = 0
    for (let attempt = 0; attempt < 6; attempt++) {
      const seen = await page.request.post(`${API}/api/me/guide-progress`, {
        headers: { authorization: `Bearer ${session.token}`, 'x-forwarded-for': address },
        data: { steps: GUIDE_STEPS.slice(at, at + 100) },
      })
      status = seen.status()
      if (status !== 429) break
      await page.waitForTimeout(10_000)
    }
    expect(status).toBeLessThan(300)
  }
  await page.waitForURL(/\/fa\/onboarding/, { timeout: 60_000 })

  // Onboarding: mechanic (has a specialised dashboard part), solo, AFN
  await page.getByRole('button', { name: 'شروع' }).click()
  const tradeOption = page.locator('[data-option-key="mechanic"]').first()
  await tradeOption.scrollIntoViewIfNeeded()
  await tradeOption.click()
  for (let step = 0; step < 12 && /\/onboarding/.test(page.url()); step++) {
    for (const key of ['solo', 'AFN']) {
      const option = page.locator(`[data-option-key="${key}"]`).first()
      if ((await option.count()) && (await option.getAttribute('aria-checked')) !== 'true') {
        await option.click()
      }
    }
    const note = page.locator('#onboarding-business-note')
    if ((await note.count()) && !(await note.inputValue())) {
      await note.fill('تست کسب‌وکار نمایش')
    }
    const next = page.getByRole('button', { name: /^(بعدی|ورود به حسابچه)/ }).last()
    if ((await next.count()) && (await next.isEnabled())) await next.click()
    await page.waitForTimeout(1_500)
  }
  await page.waitForURL(/\/fa\/dashboard/, { timeout: 60_000 })
  await page.waitForLoadState('networkidle')
  await pace()

  // Desktop fa
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.waitForTimeout(2_500)
  await page.screenshot({ path: join(OUT, 'web-dashboard-fa-desktop.png'), fullPage: false })

  // Desktop af
  await pace()
  await page.goto(`${WEB}/af/dashboard`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2_500)
  await page.screenshot({ path: join(OUT, 'web-dashboard-af-desktop.png') })

  // Desktop en (LTR)
  await pace()
  await page.goto(`${WEB}/en/dashboard`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2_500)
  await page.screenshot({ path: join(OUT, 'web-dashboard-en-desktop.png') })

  // Invoices screen fa desktop
  await pace()
  await page.goto(`${WEB}/fa/invoices`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2_500)
  await page.screenshot({ path: join(OUT, 'web-invoices-fa-desktop.png') })

  // Warehouse screen fa desktop
  await pace()
  await page.goto(`${WEB}/fa/warehouse`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2_500)
  await page.screenshot({ path: join(OUT, 'web-warehouse-fa-desktop.png') })

  // Mobile fa (375x812)
  await page.setViewportSize({ width: 375, height: 812 })
  await pace()
  await page.goto(`${WEB}/fa/dashboard`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2_500)
  await page.screenshot({ path: join(OUT, 'web-dashboard-fa-mobile.png') })

  // Mobile en
  await pace()
  await page.goto(`${WEB}/en/dashboard`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2_500)
  await page.screenshot({ path: join(OUT, 'web-dashboard-en-mobile.png') })
})
