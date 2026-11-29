import { test, expect, type Page } from '@playwright/test'

const VIEWPORTS = [
  { width: 360, height: 800, name: 'mobile-360', touchHeader: true },
  { width: 390, height: 844, name: 'mobile-390', touchHeader: true },
  { width: 768, height: 1024, name: 'ipad-portrait-768', touchHeader: true },
  { width: 1024, height: 1366, name: 'ipad-landscape-1024', touchHeader: false },
  { width: 1366, height: 768, name: 'laptop-1366', touchHeader: false },
  { width: 1920, height: 1080, name: 'desktop-1920', touchHeader: false },
] as const

const ROUTE_GROUPS: Array<{ name: string; routes: readonly string[] }> = [
  {
    name: 'landing locales (fa, af, en)',
    routes: ['/fa', '/af', '/en'],
  },
  {
    name: 'content, docs, features, and legal pages',
    routes: ['/fa/about', '/fa/docs', '/fa/features/invoicing', '/fa/legal/privacy'],
  },
  {
    name: 'market pages (fa, en)',
    routes: ['/fa/market', '/en/market'],
  },
  {
    name: 'auth flows (login, signup, reset-password)',
    routes: ['/fa/login', '/fa/signup', '/fa/reset-password'],
  },
]

async function assertCleanLayout(page: Page, route: string, touchHeader: boolean) {
  const pageErrors: string[] = []
  const onPageError = (err: Error) => pageErrors.push(err.message)
  page.on('pageerror', onPageError)

  try {
    const resp = await page.goto(route, { waitUntil: 'domcontentloaded' })
    expect(resp?.status() ?? 0, `${route} returned unexpected 5xx`).toBeLessThan(500)

    await page.waitForTimeout(250)

    const metrics = await page.evaluate(() => {
      const vw = window.innerWidth
      const docW = document.documentElement.scrollWidth
      const bodyW = document.body ? document.body.scrollWidth : 0
      const overflowEls: Array<{ tag: string; left: number; right: number; cls: string }> = []

      for (const el of Array.from(document.querySelectorAll('body *'))) {
        const style = getComputedStyle(el)
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
          continue
        }
        const rect = el.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) continue
        if (rect.right > vw + 2 || rect.left < -2) {
          if (!el.closest('[class*="overflow-x-auto"], [class*="overflow-hidden"]')) {
            overflowEls.push({
              tag: el.tagName.toLowerCase(),
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              cls: String(el.className || '').slice(0, 60),
            })
            if (overflowEls.length >= 5) break
          }
        }
      }

      const touchTargets: Array<{ label: string; w: number; h: number }> = []
      const headerControls = document.querySelectorAll(
        'header button, header a[href*="/signup"], button[aria-label*="رمز"], button[aria-label*="منو"]',
      )
      for (const node of Array.from(headerControls)) {
        const s = getComputedStyle(node)
        if (s.display === 'none' || s.visibility === 'hidden') continue
        const r = node.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        // Skip header logo text link (not an icon/action button)
        if (node.tagName === 'A' && !node.getAttribute('href')?.includes('/signup')) continue
        touchTargets.push({
          label: (node.getAttribute('aria-label') || node.textContent || '').trim().slice(0, 30),
          w: Math.round(r.width),
          h: Math.round(r.height),
        })
      }

      return {
        vw,
        docW,
        bodyW,
        overflowEls,
        touchTargets,
      }
    })

    expect(pageErrors, `Uncaught page errors on ${route}`).toEqual([])
    expect(
      metrics.docW,
      `Document horizontal overflow on ${route}: ${metrics.docW} > ${metrics.vw}`,
    ).toBeLessThanOrEqual(metrics.vw)
    expect(
      metrics.bodyW,
      `Body horizontal overflow on ${route}: ${metrics.bodyW} > ${metrics.vw}`,
    ).toBeLessThanOrEqual(metrics.vw)
    expect(
      metrics.overflowEls,
      `Unclipped horizontal overflow elements on ${route}: ${JSON.stringify(metrics.overflowEls)}`,
    ).toEqual([])

    if (touchHeader) {
      for (const ctrl of metrics.touchTargets) {
        expect(
          ctrl.h,
          `Touch target "${ctrl.label}" too short on ${route}: ${ctrl.h}px < 40px`,
        ).toBeGreaterThanOrEqual(40)
      }
    }
  } finally {
    page.off('pageerror', onPageError)
  }
}

test.describe('Responsive Mobile, iPad, and Computer Web Layout Matrix', () => {
  for (const viewport of VIEWPORTS) {
    for (const group of ROUTE_GROUPS) {
      test(`${viewport.name} (${viewport.width}x${viewport.height}) — ${group.name}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        for (const route of group.routes) {
          await assertCleanLayout(page, route, viewport.touchHeader)
        }
      })
    }

    test(`${viewport.name} (${viewport.width}x${viewport.height}) — protected /fa/dashboard gate redirects cleanly to login`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto('/fa/dashboard')
      await expect(page).toHaveURL(/\/fa\/login/, { timeout: 15000 })
      const widthCheck = await page.evaluate(() => ({
        docW: document.documentElement.scrollWidth,
        vw: window.innerWidth,
      }))
      expect(widthCheck.docW).toBeLessThanOrEqual(widthCheck.vw)
    })
  }
})
