import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const WEB = process.env.JOURNEY_WEB_URL ?? 'http://localhost:3039'
const API = process.env.JOURNEY_API_URL ?? 'http://127.0.0.1:4100'
const REPO = join(__dirname, '..', '..', '..')

const NAMESPACES: string[] = Object.keys(
  JSON.parse(
    readFileSync(join(REPO, 'packages', 'i18n', 'messages', 'fa', 'common.json'), 'utf8'),
  ) as Record<string, unknown>,
)
const RAW_KEY = new RegExp(`\\b(?:${NAMESPACES.join('|')})\\.[a-z][a-zA-Z]+(?:\\.[a-zA-Z]+)*\\b`)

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

const SCREENSHOT_DIR = process.env.JOURNEY_SCREENSHOT_DIR ?? ''

test.use({ actionTimeout: 20_000 })
test.setTimeout(300_000)

test.beforeAll(async ({ request }) => {
  const web = await request.get(`${WEB}/fa/signup`).then(
    (r) => r.status() < 500,
    () => false,
  )
  const api = await request.get(`${API}/health`).then(
    (r) => r.status() < 500,
    () => false,
  )
  test.skip(!web || !api, `BLOCKED_EXTERNAL: start local web (${web}) + journey api (${api}) first`)
})

async function expectHealthy(page: Page, where: string, expectedDir?: 'rtl' | 'ltr') {
  await expect(
    page.getByText(/مشکلی پیش آمد|Element type is invalid|Something went wrong/),
    `${where}: error boundary`,
  ).toHaveCount(0)
  const text = await page.locator('body').innerText()
  const raw = RAW_KEY.exec(text)
  expect(raw?.[0] ?? null, `${where}: raw i18n key rendered`).toBeNull()

  if (expectedDir) {
    const dir = await page.evaluate(
      () => document.documentElement.dir || getComputedStyle(document.body).direction,
    )
    expect(dir, `${where}: expected dir=${expectedDir}`).toBe(expectedDir)
  }

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow, `${where}: horizontal overflow px=${overflow}`).toBeLessThanOrEqual(4)
}

async function dismissGuideLayer(page: Page) {
  await page.addLocatorHandler(page.locator('[data-guide-layer]'), async () => {
    await page.keyboard.press('Escape')
  })
}

async function switchActiveWorkspaceInBrowser(page: Page, id: string, name: string) {
  await page.evaluate(
    ({ wsId, wsName }) => {
      const raw = window.localStorage.getItem('hisabche-workspace')
      const parsed = raw
        ? (JSON.parse(raw) as { state?: Record<string, unknown>; version?: number })
        : { state: {}, version: 0 }
      parsed.state = {
        ...(parsed.state ?? {}),
        workspaceId: wsId,
        workspaceName: wsName,
        members: [],
      }
      window.localStorage.setItem('hisabche-workspace', JSON.stringify(parsed))
    },
    { wsId: id, wsName: name },
  )
}

test('Real Browser Cross-Industry Isolation, Workspace Switch, Reload Persistence, and fa/af/en Visual Layout', async ({
  page,
}) => {
  await dismissGuideLayer(page)

  const address = '10.88.0.10'
  await page.route(`${API}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': address } }),
  )

  const apiErrors: string[] = []
  page.on('response', async (res) => {
    if (!res.url().startsWith(API) || res.status() < 400) return
    // Ignore intentional probe checks triggered explicitly inside tests via page.request
    apiErrors.push(`${res.status()} ${res.request().method()} ${res.url().slice(API.length)}`)
  })

  // 1. Real signup + onboarding as `mechanic`
  console.log('[ISO] 1. visiting /fa/signup')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(`${WEB}/fa/signup`, { waitUntil: 'networkidle', timeout: 120_000 })
  const email = `iso-${Date.now()}@journey.test`
  await page.fill('#signup-fullName', 'مالک ایزوله')
  await page.fill('#signup-businessName', 'ورکشاپ مکانیک تست')
  await page.fill('#signup-email', email)
  await page.fill('#signup-password', 'Journey-Pass-1234')
  const signedUp = page.waitForResponse(
    (r) => r.url().endsWith('/api/auth/signup') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.locator('form:has(#signup-email) button[type=submit]').click()
  console.log('[ISO] 2. clicked signup submit, awaiting response')
  const signupResp = await signedUp
  const session = (await signupResp.json()) as { token?: string; workspace?: { id?: string } }
  console.log('[ISO] 3. signup json parsed, hasToken=' + Boolean(session.token))
  expect(session.token).toBeTruthy()
  const authHeaders = { authorization: `Bearer ${session.token}`, 'x-forwarded-for': address }

  // Mark tour seen so overlays never intercept clicks
  if (GUIDE_STEPS.length > 0) {
    const gpRes = await page.request.post(`${API}/api/me/guide-progress`, {
      headers: authHeaders,
      data: { steps: GUIDE_STEPS.slice(0, 100) },
      timeout: 15_000,
    })
    console.log('[ISO] 4. guide-progress status=' + gpRes.status())
  }

  console.log('[ISO] 5. current url=' + page.url() + ', waiting for /fa/onboarding')
  await page.waitForURL(/\/fa\/onboarding/, { timeout: 60_000 })
  console.log('[ISO] 6. arrived /fa/onboarding')
  await page.getByRole('button', { name: 'شروع' }).click()
  await page.locator('[data-option-key="mechanic"]').first().click()
  for (let step = 0; step < 12 && /\/onboarding/.test(page.url()); step++) {
    for (const key of ['solo', 'AFN']) {
      const opt = page.locator(`[data-option-key="${key}"]`).first()
      if ((await opt.count()) && (await opt.getAttribute('aria-checked')) !== 'true') {
        await opt.click()
      }
    }
    const next = page.getByRole('button', { name: /^(بعدی|ورود به حسابچه)/ }).last()
    if ((await next.count()) && (await next.isEnabled())) await next.click()
    await page.waitForTimeout(1_200)
  }

  await page.waitForURL(/\/fa\/dashboard/, { timeout: 60_000 })
  await page.waitForLoadState('networkidle')
  await expectHealthy(page, 'mechanic dashboard (initial)', 'rtl')
  await expect(page.locator('[data-dashboard-part="openRepairTickets"]')).toBeVisible({
    timeout: 30_000,
  })

  // Discover Workspace A id
  const wsListRes = await page.request.get(`${API}/api/workspaces`, { headers: authHeaders })
  const wsList = (await wsListRes.json()) as Array<{ id: string; name: string }>
  expect(wsList.length).toBeGreaterThanOrEqual(1)
  const wsMechanic = wsList[0]!

  // Reload persistence in mechanic
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('[data-dashboard-part="openRepairTickets"]')).toBeVisible({
    timeout: 30_000,
  })
  await expectHealthy(page, 'mechanic dashboard after reload', 'rtl')

  if (SCREENSHOT_DIR) {
    mkdirSync(SCREENSHOT_DIR, { recursive: true })
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'e2e-mechanic-dashboard-fa.png') })
  }

  // Mechanic Till: MUST NOT render exchange tab even on direct ?tab=exchange URL
  await page.goto(`${WEB}/fa/till?tab=exchange`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'mechanic till (?tab=exchange)', 'rtl')
  await expect(page.locator('[data-guide-tab="exchange"]')).toHaveCount(0)

  // Mechanic direct /manufacturing URL: MUST show NoAccessNotice
  await page.goto(`${WEB}/fa/manufacturing`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'mechanic direct /manufacturing', 'rtl')
  await expect(page.locator('[data-no-access]')).toBeVisible({ timeout: 20_000 })

  // Mechanic Customers Sessions: repair tickets shown, salon/contracts absent
  await page.goto(`${WEB}/fa/customers?tab=sessions`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'mechanic customers?tab=sessions', 'rtl')
  await expect(page.locator('[data-guide-tab="sessions"]')).toBeVisible()

  // Mechanic Operations: VerticalOpsPanel absent
  await page.goto(`${WEB}/fa/operations`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'mechanic operations', 'rtl')
  await expect(page.locator('[data-extended-panel="vertical-ops"]')).toHaveCount(0)

  // Direct API negative check against real Fastify + PGlite PostgreSQL
  const mechFxDeny = await page.request.get(`${API}/api/fx/rates`, {
    headers: { ...authHeaders, 'x-workspace-id': wsMechanic.id },
  })
  expect(mechFxDeny.status(), 'mechanic -> GET /api/fx/rates must be 403').toBe(403)
  expect(await mechFxDeny.json()).toMatchObject({
    code: 'CAPABILITY_NOT_ENABLED',
    capability: 'currency_exchange',
  })

  // 2. Create Workspace B (`currencyExchange`) and Workspace C (`clinic`) under SAME owner
  const wsFxRes = await page.request.post(`${API}/api/workspaces`, {
    headers: authHeaders,
    data: { name: 'صرافی تست ایزوله', baseCurrency: 'AFN' },
  })
  expect(wsFxRes.status()).toBeLessThan(300)
  const wsFx = (await wsFxRes.json()) as { id: string; name: string }

  const putFxProf = await page.request.put(`${API}/api/workspace/profile`, {
    headers: { ...authHeaders, 'x-workspace-id': wsFx.id },
    data: { businessTypes: ['currencyExchange'] },
  })
  expect(putFxProf.status()).toBe(200)

  // Switch active workspace in browser to `currencyExchange` & reload
  await switchActiveWorkspaceInBrowser(page, wsFx.id, wsFx.name)
  await page.goto(`${WEB}/fa/till`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'currencyExchange till', 'rtl')
  await expect(page.locator('[data-guide-tab="exchange"]')).toBeVisible({ timeout: 20_000 })

  if (SCREENSHOT_DIR) {
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'e2e-fx-till-fa.png') })
  }

  await page.goto(`${WEB}/fa/customers?tab=sessions`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'currencyExchange customers', 'rtl')
  await expect(page.locator('[data-guide-tab="sessions"]')).toHaveCount(0)

  await page.goto(`${WEB}/fa/manufacturing`, { waitUntil: 'networkidle' })
  await expect(page.locator('[data-no-access]')).toBeVisible({ timeout: 20_000 })

  const fxRepairDeny = await page.request.get(`${API}/api/repair-tickets`, {
    headers: { ...authHeaders, 'x-workspace-id': wsFx.id },
  })
  expect(fxRepairDeny.status(), 'currencyExchange -> GET /api/repair-tickets must be 403').toBe(403)
  expect(await fxRepairDeny.json()).toMatchObject({
    code: 'CAPABILITY_NOT_ENABLED',
    capability: 'work_queue_sla',
  })

  // Switch back to Workspace A (`mechanic`) + reload -> verify no stale currencyExchange leak
  await switchActiveWorkspaceInBrowser(page, wsMechanic.id, wsMechanic.name)
  await page.goto(`${WEB}/fa/till`, { waitUntil: 'networkidle' })
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('[data-guide-tab="exchange"]')).toHaveCount(0)

  // 3. Switch Workspace B -> `clinic` & check non-salon + vertical ops + fa/af/en locales & viewports
  const putClinic = await page.request.put(`${API}/api/workspace/profile`, {
    headers: { ...authHeaders, 'x-workspace-id': wsFx.id },
    data: { businessTypes: ['clinic'] },
  })
  expect(putClinic.status()).toBe(200)

  await switchActiveWorkspaceInBrowser(page, wsFx.id, wsFx.name)
  await page.goto(`${WEB}/fa/operations`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'clinic operations (fa)', 'rtl')
  const vertOps = page.locator('[data-extended-panel="vertical-ops"]')
  await expect(vertOps).toBeVisible({ timeout: 20_000 })
  // Open CompactTrigger dialog if compact
  const openBtn = vertOps.getByRole('button')
  if (await openBtn.count()) {
    await openBtn.first().click()
    await expect(
      page.locator(
        '[data-extended-panel="vertical-ops"][data-active-capabilities*="clinical_record"]',
      ),
    ).toBeVisible({ timeout: 20_000 })
    const capsAttr = await page
      .locator('[data-extended-panel="vertical-ops"][data-active-capabilities]')
      .getAttribute('data-active-capabilities')
    expect(capsAttr).toContain('clinical_record')
    expect(capsAttr).toContain('health_data_access')
    expect(capsAttr).not.toContain('room_nights')
    await page.keyboard.press('Escape')
  }

  // Verify fa, af (RTL), and en (LTR) across Desktop 1366x768 & Mobile 375x812
  for (const [locale, expectedDir] of [
    ['fa', 'rtl'],
    ['af', 'rtl'],
    ['en', 'ltr'],
  ] as const) {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(`${WEB}/${locale}/dashboard`, { waitUntil: 'networkidle' })
    await expectHealthy(page, `clinic desktop ${locale}`, expectedDir)
    if (SCREENSHOT_DIR && locale === 'en') {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'e2e-clinic-dashboard-en-ltr.png') })
    }

    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto(`${WEB}/${locale}/till`, { waitUntil: 'networkidle' })
    await expectHealthy(page, `clinic mobile ${locale} till`, expectedDir)
    if (SCREENSHOT_DIR && locale === 'af') {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'e2e-clinic-mobile-af-rtl.png') })
    }
  }

  expect(
    apiErrors,
    `Unexpected >=400 API responses during UI browsing: ${apiErrors.join(', ')}`,
  ).toEqual([])
})
