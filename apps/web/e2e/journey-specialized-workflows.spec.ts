// ============================================
// apps/web/e2e/journey-specialized-workflows.spec.ts
//
// V2 SPECIALIZED WORKFLOW E2E (docs/prompts/HISABCHE-V2-SPECIALIZED-WORKFLOW-E2E.md):
// POSITIVE, browser-driven domain workflows for the specialized capabilities that exist in
// source — the main business operation is performed through the REAL product UI; API calls
// are used only for setup (customer/workspace), independent verification, and explicit
// negative probes. Persisted state is verified against the app's own read endpoints.
//
// Against the SAME journey infrastructure as journey-industries.spec.ts: real Chrome, the
// real Fastify app (journey-server.ts) write-through to a REAL disposable PostgreSQL, real
// capability middleware. Nothing here may reach Production.
//
// Pacing + error classification follow journey-isolation-locales.spec.ts: ~50 API calls/min,
// a 403 is expected ONLY when the canonical profile gate says the active declared trade
// lacks that capability, a 428 ONLY before onboarding completes with ONBOARDING_REQUIRED.
// Unexpected 403/428/429/5xx remain failures. No assertion is weakened or skipped.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import {
  convertAtRate,
  parseRate,
  profileAllowsCapability,
  resolveBusinessProfile,
  type CapabilityKey,
  type IndustryKey,
} from '../../../packages/validation/src/index'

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
  if (steps.length < 50) throw new Error(`guide-catalog.ts: read ${steps.length} steps`)
  return steps
})()

test.describe.configure({ mode: 'default' })
test.use({ actionTimeout: 20_000 })
test.setTimeout(900_000)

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

/** A person, not a script: no more than ~50 API calls in any minute (same pacer as the
 *  generic journey; signed-in budget 300/min, anonymous 100/min stay untouched). */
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

/** Strict API-error guard (same contract as journey-isolation-locales.spec.ts). */
function errorGuard(page: Page, state: { types: IndustryKey[]; onboardedAt: number }) {
  const apiErrors: string[] = []
  const expectedDenials: string[] = []
  const requestStartedAt = new WeakMap<object, number>()
  const onRequest = (request: { url: () => string }) => {
    if (request.url().startsWith(API)) requestStartedAt.set(request, Date.now())
  }
  const onResponse = async (res: {
    url: () => string
    status: () => number
    request: () => { method: () => string; headers: () => Record<string, string> }
    json: () => Promise<unknown>
  }) => {
    if (!res.url().startsWith(API) || res.status() < 400) return
    const label = `${res.status()} ${res.request().method()} ${res.url().slice(API.length)}`
    const body = (await res.json().catch(() => null)) as {
      code?: string
      capability?: string
    } | null
    const startedAt = requestStartedAt.get(res.request()) ?? Date.now()
    if (res.status() === 428) {
      if (body?.code === 'ONBOARDING_REQUIRED' && startedAt < state.onboardedAt) return
      apiErrors.push(label)
      return
    }
    if (res.status() === 403 && body?.code === 'CAPABILITY_NOT_ENABLED' && body.capability) {
      const types = state.types
      if (
        types.length > 0 &&
        !profileAllowsCapability(
          resolveBusinessProfile(types, types[0]),
          body.capability as CapabilityKey,
          { declared: true, businessTypes: types },
        )
      ) {
        expectedDenials.push(`${label} capability=${body.capability} types=${types.join(',')}`)
        return
      }
      apiErrors.push(label)
      return
    }
    apiErrors.push(label)
  }
  page.on('request', onRequest)
  page.on('response', onResponse)
  return {
    apiErrors,
    expectedDenials,
    verdict: (where: string) => {
      expect(
        apiErrors,
        `${where}: unexpected >=400 API responses: ${apiErrors.join(', ')}`,
      ).toEqual([])
    },
  }
}

let ipSeq = 0

/** Real signup + onboarding through the UI (same steps as journey-industries.spec.ts). */
async function signupOnboard(page: Page, trade: IndustryKey, label: string) {
  const pace = pacer(page)
  const address = `10.99.${Math.floor(ipSeq / 250)}.${(ipSeq % 250) + 1}`
  ipSeq += 1
  await page.route(`${API}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': address } }),
  )
  await page.addLocatorHandler(page.locator('[data-guide-layer]'), async () => {
    await page.keyboard.press('Escape')
  })
  await page.setViewportSize({ width: 1366, height: 768 })
  await pace()
  await page.goto(`${WEB}/fa/signup`, { waitUntil: 'networkidle', timeout: 180_000 })
  await page.fill('#signup-fullName', `مالک ${label}`)
  await page.fill('#signup-businessName', `کسب‌وکار ${label}`)
  await page.fill(
    '#signup-email',
    `${trade.toLowerCase()}-spec-${Date.now()}-${ipSeq}@journey.test`,
  )
  await page.fill('#signup-password', 'Journey-Pass-1234')
  const signedUp = page.waitForResponse(
    (r) => r.url().endsWith('/api/auth/signup') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.locator('form:has(#signup-email) button[type=submit]').click()
  const session = (await (await signedUp).json()) as { token?: string }
  expect(session.token, `${label}: signup answered a session`).toBeTruthy()
  const headers = {
    authorization: `Bearer ${session.token}`,
    'x-forwarded-for': address,
  }
  for (let at = 0; at < GUIDE_STEPS.length; at += 100) {
    let status = 0
    for (let attempt = 0; attempt < 6; attempt++) {
      const seen = await page.request.post(`${API}/api/me/guide-progress`, {
        headers,
        data: { steps: GUIDE_STEPS.slice(at, at + 100) },
      })
      status = seen.status()
      if (status !== 429) break
      await page.waitForTimeout(10_000)
    }
    expect(status, `${label}: tour recorded as seen`).toBeLessThan(300)
  }
  await page.waitForURL(/\/fa\/onboarding/, { timeout: 60_000 })
  await page.getByRole('button', { name: 'شروع' }).click()
  const tradeOption = page.locator(`[data-option-key="${trade}"]`).first()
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
      await note.fill(`تست تخصصی ${label}`)
    }
    const next = page.getByRole('button', { name: /^(بعدی|ورود به حسابچه)/ }).last()
    if ((await next.count()) && (await next.isEnabled())) await next.click()
    await page.waitForTimeout(1_500)
  }
  await page.waitForURL(/\/fa\/dashboard/, { timeout: 60_000 })
  await page.waitForLoadState('networkidle')
  const wsListRes = await page.request.get(`${API}/api/workspaces`, { headers })
  const wsList = (await wsListRes.json()) as Array<{ id: string; name: string }>
  expect(wsList.length, `${label}: owner has a workspace`).toBeGreaterThanOrEqual(1)
  const ws = wsList[0]!
  return {
    pace,
    headers,
    ws,
    wsHeaders: { ...headers, 'x-workspace-id': ws.id },
  }
}

/** A second workspace under the same owner, profile declared via the app's own route
 *  (same pattern as journey-isolation-locales.spec.ts). */
async function createWorkspace(
  page: Page,
  headers: Record<string, string>,
  name: string,
  types: IndustryKey[],
) {
  const created = await page.request.post(`${API}/api/workspaces`, {
    headers,
    data: { name, baseCurrency: 'AFN' },
  })
  expect(created.status(), `workspace ${name} created`).toBeLessThan(300)
  const ws = (await created.json()) as { id: string; name: string }
  const profile = await page.request.put(`${API}/api/workspace/profile`, {
    headers: { ...headers, 'x-workspace-id': ws.id },
    data: { businessTypes: types },
  })
  expect(profile.status(), `workspace ${name} profile declared`).toBe(200)
  return ws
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

interface RepairTicketRow {
  id: string
  number: number
  status: string
  deviceLabel: string
  customerId: string
  invoiceId: string | null
  parts?: Array<{ id: string; status: string; quantity: number }>
}

// =====================================================================
// A. MECHANIC — repair ticket lifecycle (work_queue_sla), full positive
// =====================================================================
test('mechanic: repair ticket create → diagnose → repair → parts → QA → bill → delivered (real UI)', async ({
  page,
}) => {
  const state = { types: ['mechanic'] as IndustryKey[], onboardedAt: Number.POSITIVE_INFINITY }
  const guard = errorGuard(page, state)
  const { pace, headers, ws, wsHeaders } = await signupOnboard(page, 'mechanic', 'مکانیکی تخصصی')
  state.onboardedAt = Date.now()
  console.log('[SPEC-M] 1. mechanic onboarded, workspace=' + ws.id)

  // Profile proof: the mechanic dashboard mounts its repair board card.
  await expect(page.locator('[data-dashboard-part="openRepairTickets"]')).toBeVisible({
    timeout: 30_000,
  })

  // Setup (API is allowed for setup): a synthetic customer for the ticket.
  const customerRes = await page.request.post(`${API}/api/customers`, {
    headers: wsHeaders,
    data: { fullName: 'مشتری تست تعمیر' },
  })
  expect(customerRes.status(), 'customer setup').toBeLessThan(300)
  const customerJson = (await customerRes.json()) as { data?: { id?: string }; id?: string }
  const customerId = customerJson.data?.id ?? customerJson.id
  expect(customerId, 'customer setup answered an id').toBeTruthy()

  // Setup (API): a warehouse — solo onboarding creates none.
  const whCreate = await page.request.post(`${API}/api/warehouses`, {
    headers: wsHeaders,
    data: { name: 'انبار مرکزی' },
  })
  expect(whCreate.status(), 'warehouse setup').toBeLessThan(300)
  const whJson = (await whCreate.json()) as { data?: { id?: string }; id?: string }
  const warehouseId = whJson.data?.id ?? whJson.id
  expect(warehouseId, 'warehouse setup answered an id').toBeTruthy()
  // A spare part whose opening stock lands IN that warehouse, through the real
  // «کالای تازه» form (add-to-warehouse-modal.tsx: createProduct with warehouseId).
  await pace()
  await page.goto(`${WEB}/fa/warehouse?warehouse=${warehouseId}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'کالای تازه' }).first().click()
  const productDialog = page.getByRole('dialog').filter({ has: page.locator('#wh-product-name') })
  await expect(productDialog).toBeVisible({ timeout: 60_000 })
  await productDialog.locator('#wh-product-name').fill('قطعه تست مکانیک')
  await productDialog.locator('#wh-product-quantity').fill('50')
  await productDialog.locator('#wh-product-buy').fill('1000')
  await productDialog.locator('#wh-product-sell').fill('1400')
  await productDialog.getByRole('button', { name: 'کالای تازه' }).click()
  await expect(productDialog).toBeHidden({ timeout: 30_000 })
  const warehousesRes = await page.request.get(`${API}/api/warehouses`, { headers: wsHeaders })
  const warehouses = (await warehousesRes.json()) as Array<{ id: string; name: string }>
  expect(warehouses.length, 'a warehouse exists').toBeGreaterThanOrEqual(1)
  console.log('[SPEC-M] 2. customer + part product created')

  // 3. The repair board, through its real deep link.
  await pace()
  await page.goto(`${WEB}/fa/customers?tab=sessions&view=repairs`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'mechanic repair board', 'rtl')
  const board = page.locator('section[data-guide="repair-tickets"]')
  await expect(board).toBeVisible({ timeout: 30_000 })

  // 4. Create the ticket through the UI.
  await board.getByRole('button', { name: 'رسید تعمیر تازه' }).click()
  const ticketDialog = page.getByRole('dialog')
  await expect(ticketDialog).toBeVisible()
  await ticketDialog.getByRole('combobox', { name: 'مشتری' }).click()
  await page.getByRole('option', { name: 'مشتری تست تعمیر' }).first().click()
  await ticketDialog.locator('input[name="deviceLabel"]').fill('موتور تستی A54')
  await ticketDialog.locator('input[name="problem"]').fill('لرزش غیرعادی موتور در دور آرام')
  await ticketDialog.locator('input[name="estimate"]').fill('500')
  await ticketDialog.getByRole('button', { name: 'ثبت رسید تعمیر' }).click()
  await expect(ticketDialog).toBeHidden({ timeout: 30_000 })
  const row = page.getByRole('row', { name: /موتور تستی A54/ }).first()
  await expect(row).toBeVisible({ timeout: 30_000 })
  await expect(row.getByText('دریافت شد', { exact: true })).toBeVisible()
  console.log('[SPEC-M] 3. ticket created through UI')

  // Independent verification: persisted ticket, correct customer relationship.
  const listRes = await page.request.get(`${API}/api/repair-tickets`, { headers: wsHeaders })
  expect(listRes.status()).toBe(200)
  const listJson = (await listRes.json()) as {
    data: { ready: boolean; tickets: RepairTicketRow[] }
  }
  expect(listJson.data.ready).toBe(true)
  const ticket = listJson.data.tickets.find((t) => t.deviceLabel === 'موتور تستی A54')
  expect(ticket, 'persisted ticket found').toBeTruthy()
  expect(ticket!.customerId, 'ticket belongs to the created customer').toBe(customerId)
  expect(ticket!.status, 'initial state is received').toBe('received')
  expect(ticket!.id).toMatch(/^[0-9a-f-]{36}$/)
  const ticketId = ticket!.id

  // 5. Valid state transitions through the actual row actions.
  await row.getByRole('button', { name: 'در حال عیب‌یابی' }).click()
  await expect(row.getByText('در حال عیب‌یابی', { exact: true })).toBeVisible({ timeout: 15_000 })
  await row.getByRole('button', { name: 'در حال تعمیر' }).click()
  await expect(row.getByText('در حال تعمیر', { exact: true })).toBeVisible({ timeout: 15_000 })
  // The UI must not offer an invalid move (repairing → delivered is not a legal move).
  await expect(row.getByRole('button', { name: 'تحویل شد', exact: true })).toHaveCount(0)
  // Invalid transition probe (explicit negative, API): repairing → delivered.
  const invalidMove = await page.request.post(`${API}/api/repair-tickets/${ticketId}/status`, {
    headers: wsHeaders,
    data: { status: 'delivered' },
  })
  expect(invalidMove.status(), 'invalid move rejected').toBe(400)
  expect(await invalidMove.json()).toMatchObject({ code: 'REPAIR_MOVE_NOT_ALLOWED' })
  console.log('[SPEC-M] 4. received→diagnosing→repairing via UI; invalid move rejected')

  // 6. Parts: reserve → customer approval → consume, all through the work panel UI.
  await row.getByRole('button', { name: 'قطعات و فاکتور' }).click()
  const panel = page.locator('[data-guide="repair-parts-work"]')
  await expect(panel).toBeVisible({ timeout: 15_000 })
  await panel.getByRole('combobox', { name: 'انبار' }).click()
  await page.getByRole('option', { name: warehouses[0]!.name }).first().click()
  await panel.getByRole('combobox', { name: 'قطعه یدکی' }).click()
  await page.getByRole('option', { name: 'قطعه تست مکانیک' }).first().click()
  await panel.locator('input[name="partQuantity"]').fill('2')
  await panel.locator('input[name="partPrice"]').fill('1400')
  await panel.getByRole('button', { name: 'رزرو قطعه' }).click()
  await expect(panel.getByText('reserved', { exact: true })).toBeVisible({ timeout: 15_000 })
  // Consume before approval must be refused (explicit negative probe, API).
  const partsRes = await page.request.get(`${API}/api/repair-tickets/${ticketId}`, {
    headers: wsHeaders,
  })
  const partsJson = (await partsRes.json()) as { data: RepairTicketRow }
  const partId = partsJson.data.parts?.[0]?.id
  expect(partId, 'reserved part persisted').toBeTruthy()
  const earlyConsume = await page.request.post(
    `${API}/api/repair-tickets/${ticketId}/parts/${partId}/consume`,
    { headers: wsHeaders },
  )
  expect(earlyConsume.status(), 'consume before approval rejected').toBe(400)
  expect(await earlyConsume.json()).toMatchObject({ code: 'REPAIR_APPROVAL_REQUIRED' })
  // Approval + consumption through the UI.
  await panel.getByRole('button', { name: 'تایید مشتری' }).click()
  await expect(panel.getByText('تایید مشتری ثبت شده است')).toBeVisible({ timeout: 15_000 })
  await panel.getByRole('button', { name: 'مصرف قطعه' }).click()
  await expect(panel.getByText('consumed', { exact: true })).toBeVisible({ timeout: 15_000 })
  console.log('[SPEC-M] 5. part reserved → approved → consumed via UI')

  // 7. repairing → ready, then the QA gate.
  await row.getByRole('button', { name: 'آماده‌ی تحویل' }).click()
  await expect(row.getByText('آماده‌ی تحویل', { exact: true })).toBeVisible({ timeout: 15_000 })
  // Delivery before a passing quality check must be refused (explicit negative probe).
  const earlyDelivery = await page.request.post(`${API}/api/repair-tickets/${ticketId}/status`, {
    headers: wsHeaders,
    data: { status: 'delivered' },
  })
  expect(earlyDelivery.status(), 'delivery before QA rejected').toBe(400)
  expect(await earlyDelivery.json()).toMatchObject({ code: 'REPAIR_QA_REQUIRED' })
  // The actual QA pass action in the work panel.
  await panel.getByRole('button', { name: 'تایید آزمایش' }).click()
  await page.waitForTimeout(1_000)
  console.log('[SPEC-M] 6. ready; QA gate enforced then passed via UI')

  // 8. Final bill through the UI: labor + cash → real invoice + payment, auto-delivery.
  await panel.locator('input[name="laborFee"]').fill('500')
  await panel.getByRole('button', { name: 'صدور صورت‌حساب نهایی' }).click()
  await expect(panel.getByText('فاکتور صادر شده')).toBeVisible({ timeout: 30_000 })
  const billedRes = await page.request.get(`${API}/api/repair-tickets/${ticketId}`, {
    headers: wsHeaders,
  })
  const billed = (await billedRes.json()) as { data: RepairTicketRow }
  expect(billed.data.status, 'billing auto-delivers the ticket').toBe('delivered')
  expect(billed.data.invoiceId, 'a real invoice is linked').toBeTruthy()
  expect(billed.data.parts?.[0]?.status, 'part stays consumed').toBe('consumed')
  const invoiceId = billed.data.invoiceId!
  // Duplicate billing must not create a second financial effect (idempotency guard).
  const duplicateBill = await page.request.post(`${API}/api/repair-tickets/${ticketId}/bill`, {
    headers: wsHeaders,
    data: { laborFeeMinor: 500, paymentMethod: 'cash' },
  })
  expect(duplicateBill.status(), 'duplicate bill rejected').toBe(409)
  expect(await duplicateBill.json()).toMatchObject({ code: 'REPAIR_ALREADY_BILLED' })
  console.log('[SPEC-M] 7. billed via UI; invoice=' + invoiceId + '; duplicate bill 409')

  // 9. The bill creates an UNPAID invoice — source truth: the repair bill sends no
  // paidAmount, and creationPaymentTranches (invoice.schema.ts) only books money
  // when paidAmount > 0. The real user settles it through the invoice page's own
  // record-payment form; the test performs that actual UI workflow.
  await pace()
  await page.goto(`${WEB}/fa/invoices/${invoiceId}`, { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: /جزئیات فاکتور/ })).toBeVisible({
    timeout: 30_000,
  })
  await expect(
    page.getByText('هنوز پرداختی برای این فاکتور ثبت نشده است.'),
    'bill alone books no money',
  ).toBeVisible({ timeout: 15_000 })
  const invRes = await page.request.get(`${API}/api/invoices/${invoiceId}`, { headers: wsHeaders })
  expect(invRes.status()).toBe(200)
  const inv = (await invRes.json()) as { total: number; paid_amount: number }
  expect(inv.total, 'parts 2×1400 + labor 500').toBe(3300)
  expect(inv.paid_amount, 'unpaid right after billing').toBe(0)
  // Pay the full outstanding through the actual form (cash, amount pre-filled).
  await page.getByRole('button', { name: 'افزودن پرداخت' }).click()
  const payForm = page.locator('form').filter({ has: page.locator('#payment-amount') })
  await expect(payForm).toBeVisible({ timeout: 15_000 })
  await expect(payForm.locator('#payment-amount'), 'pre-filled with the full balance').toHaveValue(
    /۳[٬،,]۳۰۰/,
  )
  await payForm.getByRole('button', { name: 'ثبت پرداخت' }).click()
  await expect(page.getByText('پرداخت شده').first(), 'repair invoice is paid').toBeVisible({
    timeout: 30_000,
  })
  // Independent verification: paid_amount is a projection of the allocations,
  // exactly one payment, no duplicate financial posting.
  const paidRes = await page.request.get(`${API}/api/invoices/${invoiceId}`, { headers: wsHeaders })
  const paid = (await paidRes.json()) as { total: number; paid_amount: number }
  expect(paid.paid_amount, 'full amount settled').toBe(3300)
  const relRes = await page.request.get(`${API}/api/invoices/${invoiceId}/related`, {
    headers: wsHeaders,
  })
  expect(relRes.status()).toBe(200)
  const rel = (await relRes.json()) as {
    payments: Array<{ amount: number }>
    allocatedTotal: number
  }
  expect(rel.payments.length, 'exactly one payment, no duplicate').toBe(1)
  expect(rel.allocatedTotal, 'allocation matches the invoice total').toBe(3300)
  await expectHealthy(page, 'repair invoice page', 'rtl')
  console.log('[SPEC-M] 7b. invoice settled via real payment UI; paid_amount=3300, 1 allocation')

  // 10. Reload persistence: the delivered ticket survives a full reload.
  // The board's default filter is «باز» (open work); a delivered ticket is
  // shown through the board's own status filter, exactly as a user would.
  await pace()
  await page.goto(`${WEB}/fa/customers?tab=sessions&view=repairs`, { waitUntil: 'networkidle' })
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('combobox', { name: 'وضعیت' }).click()
  await page.getByRole('option', { name: 'تحویل شد', exact: true }).first().click()
  const reloadedRow = page.getByRole('row', { name: /موتور تستی A54/ }).first()
  await expect(reloadedRow).toBeVisible({ timeout: 30_000 })
  await expect(reloadedRow.getByText('تحویل شد', { exact: true })).toBeVisible()
  console.log('[SPEC-M] 8. delivered state persists after reload')

  // 11. Known gap, recorded honestly: ticket CREATE has no idempotency in source
  // (repair.routes.ts POST reads no client request id). Two identical creates → two rows.
  const dupBody = {
    customerId,
    deviceLabel: 'دستگاه تکراری تست',
    problem: 'ایراد تکراری',
  }
  const dup1 = await page.request.post(`${API}/api/repair-tickets`, {
    headers: wsHeaders,
    data: dupBody,
  })
  const dup2 = await page.request.post(`${API}/api/repair-tickets`, {
    headers: wsHeaders,
    data: dupBody,
  })
  expect(dup1.status()).toBe(201)
  expect(dup2.status()).toBe(201)
  const dupId1 = ((await dup1.json()) as { data: { id: string } }).data.id
  const dupId2 = ((await dup2.json()) as { data: { id: string } }).data.id
  expect(dupId1, 'GAP evidence: create is not idempotent (distinct ids)').not.toBe(dupId2)
  console.log('[SPEC-M] 9. GAP recorded: repair create has no idempotency (2 distinct rows)')

  // 12. Locale + responsive coverage on the persisted board (no duplicate data creation).
  for (const [locale, dir] of [
    ['fa', 'rtl'],
    ['af', 'rtl'],
    ['en', 'ltr'],
  ] as const) {
    await page.setViewportSize({ width: 1366, height: 768 })
    await pace()
    await page.goto(`${WEB}/${locale}/customers?tab=sessions&view=repairs`, {
      waitUntil: 'networkidle',
    })
    await expectHealthy(page, `mechanic board ${locale} desktop`, dir)
    await page.setViewportSize({ width: 375, height: 812 })
    await pace()
    await page.reload({ waitUntil: 'networkidle' })
    await expectHealthy(page, `mechanic board ${locale} mobile`, dir)
  }
  await page.setViewportSize({ width: 1366, height: 768 })

  // 13. Cross-industry isolation: a currencyExchange workspace under the same owner.
  const wsFx = await createWorkspace(page, headers, 'صرافی منفی مکانیک', ['currencyExchange'])
  state.types = ['currencyExchange']
  await switchActiveWorkspaceInBrowser(page, wsFx.id, wsFx.name)
  await pace()
  await page.goto(`${WEB}/fa/customers?tab=sessions`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'fx customers (negative)', 'rtl')
  await expect(page.locator('[data-guide-tab="sessions"]')).toHaveCount(0)
  const fxHeaders = { ...headers, 'x-workspace-id': wsFx.id }
  const denyRead = await page.request.get(`${API}/api/repair-tickets`, { headers: fxHeaders })
  expect(denyRead.status(), 'non-owner read denied').toBe(403)
  expect(await denyRead.json()).toMatchObject({
    code: 'CAPABILITY_NOT_ENABLED',
    capability: 'work_queue_sla',
  })
  const denyWrite = await page.request.post(`${API}/api/repair-tickets`, {
    headers: fxHeaders,
    data: dupBody,
  })
  expect(denyWrite.status(), 'non-owner mutation denied').toBe(403)
  expect(await denyWrite.json()).toMatchObject({ code: 'CAPABILITY_NOT_ENABLED' })
  // No mutation happened in the owner workspace: ticket count is unchanged.
  const afterDeny = await page.request.get(`${API}/api/repair-tickets`, { headers: wsHeaders })
  const afterJson = (await afterDeny.json()) as { data: { tickets: RepairTicketRow[] } }
  expect(afterJson.data.tickets.length, 'denied mutation created nothing').toBe(3)
  console.log('[SPEC-M] 10. cross-industry denial verified (UI hidden + API 403 + no mutation)')

  guard.verdict('mechanic specialized workflow')
  console.log(
    `[SPEC-M] verdict: unexpected=0 expectedCapabilityDenials=${guard.expectedDenials.length}`,
  )
})

// =====================================================================
// B. CURRENCY EXCHANGE — real FX trades (currency_exchange), full positive
// =====================================================================
test('currencyExchange: rates → buy → sell → ledger/positions → idempotency (real UI)', async ({
  page,
}) => {
  const state = {
    types: ['currencyExchange'] as IndustryKey[],
    onboardedAt: Number.POSITIVE_INFINITY,
  }
  const guard = errorGuard(page, state)
  const { pace, headers, ws, wsHeaders } = await signupOnboard(
    page,
    'currencyExchange',
    'صرافی تخصصی',
  )
  state.onboardedAt = Date.now()
  console.log('[SPEC-FX] 1. currencyExchange onboarded, workspace=' + ws.id)

  // 2. Configure the rate board through the real rates UI.
  await pace()
  await page.goto(`${WEB}/fa/till?tab=exchange&view=rates`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'fx rates view', 'rtl')
  await expect(page.locator('section[data-guide="exchange"]')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'ثبت نرخ' }).first().click()
  const rateDialog = page.getByRole('dialog')
  await expect(rateDialog).toBeVisible()
  await rateDialog.getByRole('combobox').first().click()
  await page.getByRole('option', { name: 'USD', exact: true }).first().click()
  await rateDialog.locator('input[name="buyRate"]').fill('70')
  await rateDialog.locator('input[name="sellRate"]').fill('71')
  await rateDialog.getByRole('button', { name: 'ثبت نرخ' }).click()
  await expect(rateDialog).toBeHidden({ timeout: 30_000 })
  const ratesRes = await page.request.get(`${API}/api/fx/rates`, { headers: wsHeaders })
  expect(ratesRes.status()).toBe(200)
  const ratesJson = (await ratesRes.json()) as {
    data: { ready: boolean; rates: Array<{ currency: string }> }
  }
  expect(
    ratesJson.data.rates.some((r) => r.currency === 'USD'),
    'USD rate persisted on the board',
  ).toBe(true)
  console.log('[SPEC-FX] 2. USD buy=70 sell=71 configured via UI')

  // 3. A BUY of 100 USD @70 through the trade dialog; conversion checked against the
  // domain's own rounding function (convertAtRate, half away from zero).
  await pace()
  await page.goto(`${WEB}/fa/till?tab=exchange&view=trades`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'ثبت معامله' }).first().click()
  const tradeDialog = page.getByRole('dialog')
  await expect(tradeDialog).toBeVisible()
  await tradeDialog.getByRole('combobox').first().click()
  await page.getByRole('option', { name: 'USD', exact: true }).first().click()
  await tradeDialog.locator('input[name="amountMinor"]').fill('100')
  await tradeDialog.locator('input[name="rate"]').fill('70')
  const expectedBuyBook = convertAtRate(10000, parseRate('70')!, 'USD', 'AFN')
  expect(expectedBuyBook, 'domain rounding sanity').toBe(7000)
  await expect(tradeDialog.getByText(/معادل/)).toContainText('۷٬۰۰۰')
  await tradeDialog.getByRole('button', { name: 'ثبت معامله' }).click()
  await expect(tradeDialog).toBeHidden({ timeout: 30_000 })
  // The board renders the currency SYMBOL ($), not the ISO code; the row is
  // identified by its book amount, which the domain rounding already fixed.
  await expect(page.getByRole('row', { name: /۷٬۰۰۰/ }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('ثبت دفتر کل').first(), 'GL posting badge').toBeVisible({
    timeout: 15_000,
  })
  console.log('[SPEC-FX] 3. buy 100 USD @70 posted via UI; conversion ۷٬۰۰۰ AFN')

  // Independent verification of the persisted trade.
  const tradesRes = await page.request.get(`${API}/api/fx/trades`, { headers: wsHeaders })
  expect(tradesRes.status()).toBe(200)
  interface FxTradeRow {
    id: string
    side: string
    currency: string
    amountMinor: number
    rate: string
    bookAmountMinor: number
    status: string
  }
  const tradesJson = (await tradesRes.json()) as {
    data: { ready: boolean; trades: FxTradeRow[] }
  }
  const buy = tradesJson.data.trades.find((t) => t.side === 'buy' && t.currency === 'USD')
  expect(buy, 'persisted buy trade').toBeTruthy()
  expect(buy!.amountMinor).toBe(10000)
  // The API returns the domain's own formatted rate; parse it back with the
  // domain's own parser instead of assuming a raw micro column.
  expect(parseRate(buy!.rate), 'persisted rate is exactly 70').toBe(BigInt(70_000_000))
  expect(buy!.bookAmountMinor).toBe(7000)
  expect(buy!.status, 'online trade posts immediately').toBe('posted')

  // 4. A SELL of 100 USD @71: realized gain 100 AFN, position flat, book cash +100.
  await pace()
  await page.getByRole('button', { name: 'ثبت معامله' }).first().click()
  const sellDialog = page.getByRole('dialog')
  await expect(sellDialog).toBeVisible()
  await sellDialog.locator('[data-guide-view="sell"]').click()
  await sellDialog.getByRole('combobox').first().click()
  await page.getByRole('option', { name: 'USD', exact: true }).first().click()
  await sellDialog.locator('input[name="amountMinor"]').fill('100')
  await sellDialog.locator('input[name="rate"]').fill('71')
  const expectedSellBook = convertAtRate(10000, parseRate('71')!, 'USD', 'AFN')
  expect(expectedSellBook).toBe(7100)
  await expect(sellDialog.getByText(/معادل/)).toContainText('۷٬۱۰۰')
  await sellDialog.getByRole('button', { name: 'ثبت معامله' }).click()
  await expect(sellDialog).toBeHidden({ timeout: 30_000 })
  console.log('[SPEC-FX] 4. sell 100 USD @71 posted via UI')

  // Ledger/balance effects through the domain's own positions read model.
  const positionsRes = await page.request.get(`${API}/api/fx/positions`, { headers: wsHeaders })
  expect(positionsRes.status()).toBe(200)
  const positionsJson = (await positionsRes.json()) as {
    data: {
      ready: boolean
      bookCurrency: string
      bookCashMinor: number
      positions: Array<{ currency: string; heldMinor: number; realizedMinor: number }>
    }
  }
  expect(positionsJson.data.ready).toBe(true)
  expect(positionsJson.data.bookCurrency).toBe('AFN')
  expect(positionsJson.data.bookCashMinor, 'book cash: -7000 + 7100').toBe(100)
  const usd = positionsJson.data.positions.find((p) => p.currency === 'USD')
  expect(usd, 'USD position exists').toBeTruthy()
  expect(usd!.heldMinor, 'position flat after buy+sell').toBe(0)
  expect(usd!.realizedMinor, 'realized gain 100').toBe(100)
  console.log('[SPEC-FX] 5. positions verified: held=0 realized=100 bookCash=+100')

  // 5. Idempotency: the same Idempotency-Key replays the SAME trade, no duplicate posting.
  const idemKey = `spec-fx-replay-${Date.now()}`
  const idemBody = { side: 'buy', currency: 'USD', amountMinor: 10000, rate: '70' }
  const first = await page.request.post(`${API}/api/fx/trades`, {
    headers: { ...wsHeaders, 'idempotency-key': idemKey },
    data: idemBody,
  })
  expect(first.status()).toBe(201)
  const firstId = ((await first.json()) as { data: { id: string } }).data.id
  const replay = await page.request.post(`${API}/api/fx/trades`, {
    headers: { ...wsHeaders, 'idempotency-key': idemKey },
    data: idemBody,
  })
  expect(replay.status()).toBe(201)
  const replayId = ((await replay.json()) as { data: { id: string } }).data.id
  expect(replayId, 'replay returns the same trade').toBe(firstId)
  const countRes = await page.request.get(`${API}/api/fx/trades`, { headers: wsHeaders })
  const countJson = (await countRes.json()) as { data: { trades: FxTradeRow[] } }
  expect(countJson.data.trades.length, 'no duplicate row from replay').toBe(3)
  console.log('[SPEC-FX] 6. idempotent replay verified (same id, 3 rows total)')

  // 6. Short sell must be refused (domain validation, explicit negative probe).
  const shortSell = await page.request.post(`${API}/api/fx/trades`, {
    headers: wsHeaders,
    data: { side: 'sell', currency: 'USD', amountMinor: 99_999_900, rate: '71' },
  })
  expect(shortSell.status(), 'short sell refused').toBe(409)
  expect(await shortSell.json()).toMatchObject({ code: 'FX_POSITION_SHORT' })

  // 7. Reload persistence.
  await pace()
  await page.reload({ waitUntil: 'networkidle' })
  await expect(
    page.getByRole('row', { name: /افغانی/ }),
    'all 3 trades survive reload',
  ).toHaveCount(3, { timeout: 30_000 })
  const afterReload = await page.request.get(`${API}/api/fx/trades`, { headers: wsHeaders })
  expect(
    ((await afterReload.json()) as { data: { trades: FxTradeRow[] } }).data.trades.length,
  ).toBe(3)
  console.log('[SPEC-FX] 7. trades persist after reload')

  // 8. Locale + responsive on the persisted exchange views.
  for (const [locale, dir] of [
    ['fa', 'rtl'],
    ['af', 'rtl'],
    ['en', 'ltr'],
  ] as const) {
    await page.setViewportSize({ width: 1366, height: 768 })
    await pace()
    await page.goto(`${WEB}/${locale}/till?tab=exchange&view=trades`, {
      waitUntil: 'networkidle',
    })
    await expectHealthy(page, `fx trades ${locale} desktop`, dir)
    await page.setViewportSize({ width: 375, height: 812 })
    await pace()
    await page.reload({ waitUntil: 'networkidle' })
    await expectHealthy(page, `fx trades ${locale} mobile`, dir)
  }
  await page.setViewportSize({ width: 1366, height: 768 })

  // 9. Cross-industry isolation: a mechanic workspace cannot see or execute FX.
  const wsMech = await createWorkspace(page, headers, 'مکانیکی منفی صرافی', ['mechanic'])
  state.types = ['mechanic']
  await switchActiveWorkspaceInBrowser(page, wsMech.id, wsMech.name)
  await pace()
  await page.goto(`${WEB}/fa/till?tab=exchange`, { waitUntil: 'networkidle' })
  await expectHealthy(page, 'mechanic till (negative)', 'rtl')
  await expect(page.locator('[data-guide-tab="exchange"]')).toHaveCount(0)
  const mechHeaders = { ...headers, 'x-workspace-id': wsMech.id }
  const denyTrade = await page.request.post(`${API}/api/fx/trades`, {
    headers: mechHeaders,
    data: idemBody,
  })
  expect(denyTrade.status(), 'non-owner FX mutation denied').toBe(403)
  expect(await denyTrade.json()).toMatchObject({
    code: 'CAPABILITY_NOT_ENABLED',
    capability: 'currency_exchange',
  })
  const denyRates = await page.request.get(`${API}/api/fx/rates`, { headers: mechHeaders })
  expect(denyRates.status(), 'non-owner FX read denied').toBe(403)
  // No mutation in the owner workspace.
  const ownerCount = await page.request.get(`${API}/api/fx/trades`, { headers: wsHeaders })
  expect(((await ownerCount.json()) as { data: { trades: FxTradeRow[] } }).data.trades.length).toBe(
    3,
  )
  console.log('[SPEC-FX] 8. cross-industry denial verified (tab hidden + API 403 + no mutation)')

  guard.verdict('currencyExchange specialized workflow')
  console.log(
    `[SPEC-FX] verdict: unexpected=0 expectedCapabilityDenials=${guard.expectedDenials.length}`,
  )
})
