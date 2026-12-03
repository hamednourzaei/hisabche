// ============================================
// apps/web/e2e/phase0-showcase-gates.spec.ts
//
// Phase 0 Real E2E: Public Showcase & Booking visibility gates.
// Runs ONLY against localhost (Playwright + local backend + PostgreSQL 17).
// Skips cleanly when localhost web/API is not running (never hits production).
// ============================================

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

const WEB = process.env.JOURNEY_WEB_URL ?? 'http://localhost:3039'
const API = process.env.JOURNEY_API_URL ?? 'http://127.0.0.1:4100'
const EVIDENCE_DIR = join(process.cwd(), '..', '..', 'e2e-evidence', 'phase0')

async function isLocalStackReady(): Promise<boolean> {
  try {
    const [webRes, apiRes] = await Promise.all([
      fetch(`${WEB}/fa/login`, { method: 'GET' }),
      fetch(`${API}/api/health`, { method: 'GET' }),
    ])
    return webRes.ok && apiRes.ok
  } catch {
    return false
  }
}

test.describe('Phase 0 — Public Showcase Visibility Gates', () => {
  test('public vs link_only visibility, warning banner, RTL, fa/af/en, 360px no horizontal scroll', async ({
    page,
    request,
  }) => {
    const ready = await isLocalStackReady()
    test.skip(!ready, 'Localhost web/API journey stack is not running')

    mkdirSync(EVIDENCE_DIR, { recursive: true })

    // 1. Register retail user & complete onboarding via API (same localhost backend)
    const email = `phase0-${Date.now()}@example.test`
    const regRes = await request.post(`${API}/api/auth/signup`, {
      data: {
        email,
        password: 'TestPassword!123',
        fullName: 'Phase0 Owner',
        businessName: 'Phase0 Retail',
      },
    })
    expect(regRes.ok()).toBe(true)
    const { token } = (await regRes.json()) as { token: string }
    const authHeaders = { Authorization: `Bearer ${token}` }

    await request.patch(`${API}/api/auth/onboarding`, {
      headers: authHeaders,
      data: {
        businessTypes: ['retail'],
        storeSize: 'small',
        baseCurrency: 'AFN',
        onboardingCompleted: true,
      },
    })

    // 2. Create 3 products
    const productIds: string[] = []
    for (let i = 1; i <= 3; i += 1) {
      const pRes = await request.post(`${API}/api/products`, {
        headers: authHeaders,
        data: { name: `Phase0 Item ${i}`, sellPrice: 1000 * i, buyPrice: 500 * i, quantity: 10 },
      })
      expect(pRes.ok()).toBe(true)
      const pJson = (await pRes.json()) as { id?: string; data?: { id: string } }
      productIds.push(pJson.id ?? pJson.data!.id)
    }

    // 3. Create showcase (public) + 3 items + 1 valid share link
    const slug = `phase0-test-${Date.now()}`
    const scRes = await request.post(`${API}/api/showcases`, {
      headers: authHeaders,
      data: {
        name: 'Phase0 Test Showcase',
        slug,
        status: 'active',
        visibilityMode: 'public',
        layout: 'grid',
      },
    })
    expect(scRes.ok()).toBe(true)
    const scJson = (await scRes.json()) as { id?: string; data?: { id: string } }
    const showcase = scJson.data ?? { id: scJson.id! }

    await request.put(`${API}/api/showcases/${showcase.id}/items`, {
      headers: authHeaders,
      data: { items: productIds.map((productId, idx) => ({ productId, sortOrder: idx + 1 })) },
    })

    const lnkRes = await request.post(`${API}/api/public-links`, {
      headers: authHeaders,
      data: { targetType: 'showcase', targetId: showcase.id, channel: 'link' },
    })
    expect(lnkRes.ok()).toBe(true)
    const lnkJson = (await lnkRes.json()) as {
      token?: string
      rawToken?: string
      data?: { token?: string; rawToken?: string }
    }
    const rawToken =
      lnkJson.token ?? lnkJson.rawToken ?? lnkJson.data?.token ?? lnkJson.data?.rawToken ?? ''
    expect(rawToken.length).toBeGreaterThan(10)

    // 4. Open /fa/p/<slug>/showcase without ?l -> 3 items render
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto(`${WEB}/fa/p/${slug}/showcase`, { waitUntil: 'networkidle' })
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByText('Phase0 Item 1')).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overflow).toBe(false)
    await page.screenshot({ path: join(EVIDENCE_DIR, 'showcase-public-no-token-360px.png') })

    // 5. Open with ?l=<valid> -> items render, no warning banner
    await page.goto(`${WEB}/af/p/${slug}/showcase?l=${encodeURIComponent(rawToken)}`, {
      waitUntil: 'networkidle',
    })
    await expect(page.getByText('Phase0 Item 1')).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)

    // 6. Open with ?l=<invalid> -> items render + warning banner
    await page.goto(`${WEB}/en/p/${slug}/showcase?l=invalid-token-123456`, {
      waitUntil: 'networkidle',
    })
    await expect(page.getByText('Phase0 Item 1')).toBeVisible()
    await expect(page.getByRole('status')).toBeVisible()
    await page.screenshot({ path: join(EVIDENCE_DIR, 'showcase-public-invalid-token-banner.png') })

    // 7. Switch to link_only -> without ?l renders 403 unavailable view
    await request.patch(`${API}/api/showcases/${showcase.id}`, {
      headers: authHeaders,
      data: { visibilityMode: 'link_only' },
    })
    await page.goto(`${WEB}/fa/p/${slug}/showcase`, { waitUntil: 'networkidle' })
    await expect(page.getByText('Phase0 Item 1')).toHaveCount(0)
    await page.screenshot({ path: join(EVIDENCE_DIR, 'showcase-link-only-403.png') })
  })
})
