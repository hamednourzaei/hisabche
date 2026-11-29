import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3039'
const REPO = join(__dirname, '..', '..', '..')

const NAMESPACES: string[] = Object.keys(
  JSON.parse(
    readFileSync(join(REPO, 'packages', 'i18n', 'messages', 'fa', 'common.json'), 'utf8'),
  ) as Record<string, unknown>,
)
const RAW_KEY = new RegExp(`\\b(?:${NAMESPACES.join('|')})\\.[a-z][a-zA-Z]+(?:\\.[a-zA-Z]+)*\\b`)

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'desktop-1920', width: 1920, height: 1080 },
] as const

const LOCALES = [
  { prefix: 'fa', dir: 'rtl' },
  { prefix: 'af', dir: 'rtl' },
  { prefix: 'en', dir: 'ltr' },
] as const

test.describe('V101 Web Runtime Verification — Entry, Auth, Locale, RTL & Responsive Matrix', () => {
  test.beforeAll(async ({ request }) => {
    const up = await request.get(`${BASE}/fa/login`).then(
      (r) => r.status() < 500,
      () => false,
    )
    test.skip(!up, `BLOCKED_LOCAL_SERVER: Next.js dev server not reachable at ${BASE}`)
  })

  for (const loc of LOCALES) {
    test(`Landing (${loc.prefix}): loads clean, dir=${loc.dir}, hreflang>=3, zero raw keys`, async ({
      page,
    }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })

      const resp = await page.goto(`${BASE}/${loc.prefix}`, {
        waitUntil: 'domcontentloaded',
        timeout: 60_000,
      })
      expect(resp?.status()).toBe(200)
      await expect(page.locator('html')).toHaveAttribute('dir', loc.dir)
      const alternates = await page.locator('link[rel="alternate"]').count()
      expect(alternates).toBeGreaterThanOrEqual(3)
      const bodyText = await page.locator('body').innerText()
      expect(RAW_KEY.exec(bodyText)?.[0] ?? null).toBeNull()
      await expect(page.getByText(/مشکلی پیش آمد|Element type is invalid/i)).toHaveCount(0)
      expect(errors).toEqual([])
    })

    test(`Auth forms (${loc.prefix}): login & signup inputs, client validation & zero raw keys`, async ({
      page,
    }) => {
      await page.goto(`${BASE}/${loc.prefix}/login`, { waitUntil: 'networkidle', timeout: 60_000 })
      await expect(page.locator('#login-email')).toBeVisible({ timeout: 20_000 })
      await expect(page.locator('#login-password')).toBeVisible()
      const loginText = await page.locator('body').innerText()
      expect(RAW_KEY.exec(loginText)?.[0] ?? null).toBeNull()

      await page.goto(`${BASE}/${loc.prefix}/signup`, { waitUntil: 'networkidle', timeout: 60_000 })
      await expect(page.locator('#signup-fullName')).toBeVisible({ timeout: 20_000 })
      await expect(page.locator('#signup-businessName')).toBeVisible()
      await expect(page.locator('#signup-email')).toBeVisible()
      await expect(page.locator('#signup-password')).toBeVisible()

      await page.fill('#signup-fullName', 'تست حسابچه')
      await page.fill('#signup-businessName', 'فروشگاه تست')
      await page.fill('#signup-email', 'test-invalid')
      await page.fill('#signup-password', '123')
      await page.locator('form:has(#signup-email) button[type=submit]').click()
      const signupText = await page.locator('body').innerText()
      expect(RAW_KEY.exec(signupText)?.[0] ?? null).toBeNull()
    })
  }

  test('Protected route gate: unauthenticated /fa/dashboard redirects fail-closed to /fa/login', async ({
    page,
  }) => {
    await page.goto(`${BASE}/fa/dashboard`, { waitUntil: 'networkidle', timeout: 60_000 })
    await expect(page).toHaveURL(/\/(fa\/)?login/, { timeout: 20_000 })
  })

  for (const vp of VIEWPORTS) {
    for (const path of ['/fa', '/af', '/en', '/fa/login', '/fa/signup', '/fa/forgot-password']) {
      test(`Viewport ${vp.width}x${vp.height} zero horizontal overflow on ${path}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height })
        await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
        await page.waitForTimeout(300)
        const box = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }))
        expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
      })
    }
  }
})

test.describe('V102 locale preservation on auth and recovery links', () => {
  for (const [locale, dir] of [
    ['af', 'rtl'],
    ['en', 'ltr'],
  ] as const) {
    test(`/${locale}/login preserves /${locale} prefix across forgot-password and back links at 1366x768`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1366, height: 768 })
      await page.goto(`${BASE}/${locale}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
      await expect(page.locator('html')).toHaveAttribute('dir', dir)
      const forgotLink = page.locator(`a[href="/${locale}/forgot-password"]`).first()
      await expect(forgotLink).toBeVisible()
      await forgotLink.click()
      await expect(page).toHaveURL(new RegExp(`/${locale}/forgot-password$`))
      await page.locator('p > button[type="button"]').last().click()
      await expect(page).toHaveURL(new RegExp(`/${locale}/login$`))
      await page.getByRole('button', { name: 'Back to home' }).first().click()
      await expect(page).toHaveURL(new RegExp(`/${locale}(?:$|#)`))
      const box = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
    })
  }
})
