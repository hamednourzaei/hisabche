// ============================================
// apps/web/e2e/screenshots.capture.spec.ts
//
// Real screenshots of the running app for the owner's review: one jewellery
// owner's first day (signup → onboarding → product → paid sale), then the
// dashboard, warehouse, invoices and accounting screens at laptop, tablet and
// phone widths.
//
// LOCALHOST ONLY. The servers are started by playwright.screenshots.config.ts.
// Screenshots land OUTSIDE the repository (SCREENSHOT_DIR, default: the OS temp
// folder) so the working tree stays clean.
// ============================================

import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, test, type Page } from '@playwright/test'

const WEB = process.env.JOURNEY_WEB_URL ?? 'http://localhost:3039'
const API = process.env.JOURNEY_API_URL ?? 'http://127.0.0.1:4100'
const OUT = process.env.SCREENSHOT_DIR ?? join(tmpdir(), 'hisabche-screenshots')
const REPO = join(__dirname, '..', '..', '..')

const VIEWPORTS = [
  { name: 'laptop-1366x768', width: 1366, height: 768 },
  { name: 'tablet-768x1024', width: 768, height: 1024 },
  { name: 'phone-390x844', width: 390, height: 844 },
] as const

const PAGES = [
  { name: 'dashboard', path: '/fa/dashboard' },
  { name: 'warehouse', path: '/fa/warehouse' },
  { name: 'invoices', path: '/fa/invoices' },
  { name: 'accounting', path: '/fa/accounting' },
] as const

/** The tour's step ids, from the catalog the app itself reads. */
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

/** A person, not a script: no more than ~50 API calls in any minute. */
function pacer(page: Page) {
  const calls: number[] = []
  page.on('request', (request) => {
    if (request.url().startsWith(API) && request.method() !== 'OPTIONS') calls.push(Date.now())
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

/** The document that arrived is the app, not its 404 page. */
async function isAppPage(page: Page): Promise<boolean> {
  const text = await page
    .locator('body')
    .innerText()
    .catch(() => '')
  return !/صفحه پیدا نشد|This page could not be found/.test(text)
}

/**
 * Navigate, and retry when the dev server answers with the app's 404 page.
 *
 * Turbopack compiles a route on its first request; a document navigation that
 * lands while a route is being (re)built can be answered with the not-found
 * page. A person would reload, so the run reloads — and fails loudly if four
 * reloads do not produce the page.
 */
async function gotoReady(page: Page, url: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await page.waitForTimeout(1_200)
    if (await isAppPage(page)) {
      await page.locator('main').first().waitFor({ state: 'visible', timeout: 90_000 })
      return
    }
    console.log(`retry ${attempt} after the app's 404 page: ${url}`)
  }
  throw new Error(`the app answered with its 404 page four times for ${url}`)
}

test.describe.configure({ mode: 'serial' })
test.setTimeout(1_800_000)

test.beforeAll(async ({ request }) => {
  const web = await request.get(`${WEB}/fa/signup`).then(
    (response) => response.status() < 500,
    () => false,
  )
  const api = await request.get(`${API}/health`).then(
    (response) => response.status() < 500,
    () => false,
  )
  test.skip(
    !web || !api,
    `BLOCKED_EXTERNAL: the web app (${web}) or the journey API (${api}) is not reachable`,
  )
  mkdirSync(OUT, { recursive: true })
})

test('a jewellery owner’s first day, captured at three widths', async ({ page }) => {
  const address = '10.88.0.7'
  const pace = pacer(page)
  await page.route(`${API}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': address } }),
  )
  // The first-visit guide may open and cover the page; a person closes it.
  await page.addLocatorHandler(page.locator('[data-guide-layer]'), async () => {
    await page.keyboard.press('Escape')
  })
  page.on('response', async (response) => {
    if (!response.url().startsWith(API) || response.status() < 400) return
    const body = await response.text().catch(() => '')
    console.log(
      `api ${response.status()} ${response.request().method()} ${response.url().slice(API.length)} ${body.slice(0, 200)}`,
    )
  })

  // 1. Signup.
  await gotoReady(page, `${WEB}/fa/signup`)
  await page.fill('#signup-fullName', 'محمد کریمی')
  await page.fill('#signup-businessName', 'کریمی جواهری')
  await page.fill('#signup-email', `screens-${Date.now()}@journey.test`)
  await page.fill('#signup-password', 'Journey-Pass-1234')
  const signedUp = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/auth/signup') && response.request().method() === 'POST',
  )
  await page.locator('form:has(#signup-email) button[type=submit]').click()
  const session = (await (await signedUp).json()) as { token?: string }
  expect(session.token, 'signup answered a session').toBeTruthy()

  // The tour is recorded as seen through the app's own route.
  for (let at = 0; at < GUIDE_STEPS.length; at += 100) {
    const seen = await page.request.post(`${API}/api/me/guide-progress`, {
      headers: { authorization: `Bearer ${session.token}`, 'x-forwarded-for': address },
      data: { steps: GUIDE_STEPS.slice(at, at + 100) },
    })
    expect(seen.status(), 'tour recorded as seen').toBeLessThan(300)
  }
  await page.waitForURL(/\/fa\//, { timeout: 60_000 })

  // 2. Onboarding: jewellery, solo, AFN. The signup redirect to the wizard is
  //    client-side and can land a beat later, so ask for the wizard directly.
  await pace()
  await gotoReady(page, `${WEB}/fa/onboarding`)
  console.log('after signup:', page.url())
  {
    const start = page.getByRole('button', { name: 'شروع' })
    if ((await start.count()) && (await start.first().isVisible())) {
      await start.first().click()
      const tradeOption = page.locator('[data-option-key="jewellery"]').first()
      if (await tradeOption.count()) {
        await tradeOption.scrollIntoViewIfNeeded()
        await tradeOption.click()
      }
      for (let step = 0; step < 12 && /\/onboarding/.test(page.url()); step++) {
        for (const key of ['solo', 'AFN']) {
          const option = page.locator(`[data-option-key="${key}"]`).first()
          if ((await option.count()) && (await option.getAttribute('aria-checked')) !== 'true') {
            await option.click()
          }
        }
        const note = page.locator('#onboarding-business-note')
        if ((await note.count()) && !(await note.inputValue())) {
          await note.fill('تست کسب‌وکار طلافروشی')
        }
        const next = page.getByRole('button', { name: /^(بعدی|ورود به حسابچه)/ }).last()
        if ((await next.count()) && (await next.isEnabled())) await next.click()
        await page.waitForTimeout(1_500)
      }
    }
  }
  await pace()
  await gotoReady(page, `${WEB}/fa/dashboard`)
  await page.waitForURL(/\/fa\/dashboard/, { timeout: 60_000 })
  console.log('dashboard ready')

  // 3. A product with an opening stock.
  await pace()
  await gotoReady(page, `${WEB}/fa/warehouse?add=true`)
  console.log('step: warehouse')
  const dialog = page.getByRole('dialog').filter({ has: page.locator('#product-name') })
  await expect(dialog).toBeVisible({ timeout: 90_000 })
  await dialog.locator('#product-name').fill('انگشتر طلا ۲۱ عیار')
  await dialog.locator('#product-quantity').fill('20')
  await dialog.locator('#product-buy-price').fill('8000')
  await dialog.locator('#product-sell-price').fill('9500')
  await dialog.getByRole('button', { name: 'ذخیره' }).click()
  await expect(dialog).toBeHidden({ timeout: 60_000 })
  console.log('product saved')

  // 4. A sale of 2, settled on the spot.
  await pace()
  await gotoReady(page, `${WEB}/fa/invoices/new`)
  console.log('step: invoice')
  await page.getByRole('button', { name: 'انتخاب از انبار' }).first().click({ timeout: 90_000 })
  await page
    .getByRole('option', { name: /انگشتر طلا/ })
    .first()
    .click()
  await page.getByRole('textbox', { name: 'تعداد' }).first().fill('2')
  await page.getByRole('button', { name: /مرحله بعدی/ }).click()
  await page.getByRole('button', { name: 'تأیید و ثبت فاکتور' }).click({ timeout: 60_000 })
  await page.waitForURL(/\/fa\/invoices\/[0-9a-f-]{36}/, { timeout: 90_000 })
  console.log('invoice created:', page.url())

  // 5. Capture every page at every width.
  //    NOT `networkidle`: realtime is disabled for this run, but the app still
  //    polls and the network can stay busy; `domcontentloaded` + `main` visible
  //    is what a screenshot needs.
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    for (const target of PAGES) {
      await pace()
      console.log(`shot: ${viewport.name} ${target.name}`)
      await gotoReady(page, `${WEB}${target.path}`)
      await page.waitForTimeout(2_500)
      await page.screenshot({
        path: join(OUT, `${viewport.name}--${target.name}.png`),
        fullPage: false,
      })
    }
  }
})
