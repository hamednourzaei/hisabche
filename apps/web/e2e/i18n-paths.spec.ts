// apps/web/e2e/i18n-paths.spec.ts
import { expect, test } from '@playwright/test'

const locales = ['fa', 'af', 'en'] as const
type Locale = (typeof locales)[number]

const EXPECTED_DIR: Record<Locale, 'rtl' | 'ltr'> = {
  fa: 'rtl',
  af: 'rtl',
  en: 'ltr',
}

function path(locale: Locale, route: string): string {
  return route === '/' ? `/${locale}` : `/${locale}${route}`
}

test('root / redirects to default /fa when no browser locale preference and resolves locale prefix in browser', async ({
  page,
  request,
}) => {
  const raw = await request.get('/', { maxRedirects: 0 })
  expect(raw.status()).toBe(307)
  expect(raw.headers()['location']).toMatch(/^\/fa\/?$/)

  await page.goto('/')
  await expect(page).toHaveURL(/\/(fa|af|en)(?:[/?#].*)?$/)
})

for (const locale of locales) {
  test.describe(`Landing — ${locale}`, () => {
    test('page loads with expected direction and status', async ({ page }) => {
      const resp = await page.goto(path(locale, '/'))
      expect(resp?.status()).toBe(200)
      await expect(page.locator('html')).toHaveAttribute('dir', EXPECTED_DIR[locale])
    })

    test('hreflang tags exist', async ({ page }) => {
      await page.goto(path(locale, '/'))
      const count = await page.locator('link[rel="alternate"]').count()
      expect(count).toBeGreaterThanOrEqual(3)
    })

    test('has CTA button or link', async ({ page }) => {
      await page.goto(path(locale, '/'))
      await page.waitForLoadState('domcontentloaded')
      const cta = page
        .getByRole('button')
        .filter({ hasText: /شروع|Start|Get Started|Free|ثبت/i })
        .first()
      await expect(cta)
        .toBeVisible({ timeout: 5000 })
        .catch(() =>
          expect(
            page
              .getByRole('link')
              .filter({ hasText: /login|sign|ورود|ثبت|شروع/i })
              .first(),
          ).toBeVisible({ timeout: 5000 }),
        )
    })
  })

  test.describe(`Auth & Protected Gates — ${locale}`, () => {
    test('login form loads', async ({ page }) => {
      await page.goto(path(locale, '/login'))
      await expect(page.locator('#login-email')).toBeVisible({ timeout: 15000 })
      await expect(page.locator('#login-password')).toBeVisible({ timeout: 15000 })
    })

    test('signup form loads', async ({ page }) => {
      await page.goto(path(locale, '/signup'))
      await expect(
        page.locator('#signup-fullName').or(page.locator('input[name="fullName"]')).first(),
      ).toBeVisible({ timeout: 15000 })
    })

    test('unauthenticated dashboard redirects fail-closed to login', async ({ page }) => {
      await page.goto(path(locale, '/dashboard'))
      await expect(page).toHaveURL(new RegExp(`/${locale}/login`), { timeout: 15000 })
    })

    test('disabled marketplace route redirects away from marketplace', async ({ page }) => {
      await page.goto(path(locale, '/marketplace'))
      await expect(page).not.toHaveURL(/\/marketplace(?:\?|$)/)
    })

    test('legal privacy page loads', async ({ page }) => {
      const resp = await page.goto(path(locale, '/legal/privacy'))
      expect(resp?.status()).toBe(200)
    })
  })
}

test('language alternate links map to /fa, /af, /en prefixes', async ({ page }) => {
  await page.goto('/en')
  const hrefs = await page
    .locator('link[rel="alternate"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''))
  expect(hrefs.some((h) => h.includes('/fa'))).toBe(true)
  expect(hrefs.some((h) => h.includes('/af'))).toBe(true)
  expect(hrefs.some((h) => h.includes('/en'))).toBe(true)
})

test('sitemap.xml returns XML', async ({ page }) => {
  const response = await page.goto('/sitemap.xml')
  expect(response?.headers()['content-type']).toContain('xml')
})

test('robots.txt returns 200', async ({ page }) => {
  const response = await page.goto('/robots.txt')
  expect(response?.status()).toBe(200)
})

test('404 and dotted unknown paths do not leak landing page', async ({ page }) => {
  const resp = await page.goto('/en/nonexistent-page-xyz')
  expect(resp?.status()).toBe(404)
  await expect(page.locator('body')).not.toBeEmpty()

  const dotted = await page.goto('/wp-login.php')
  expect(dotted?.status()).toBe(404)
})
