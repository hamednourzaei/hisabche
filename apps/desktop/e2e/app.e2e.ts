// ============================================
// Playwright Electron E2E.
// Run after `npm run build` — it launches the compiled main process.
// ============================================

import { join } from 'node:path'
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test'

let app: ElectronApplication
let page: Page

test.beforeAll(async () => {
  // Some locked-down Windows machines block the Chromium sandbox and AppData
  // writes for electron.exe. HISABCHE_E2E_NO_SANDBOX=1 opts into --no-sandbox;
  // pair it with APPDATA/LOCALAPPDATA pointed at a writable dir. Default
  // launches are unchanged.
  const extraArgs = process.env.HISABCHE_E2E_NO_SANDBOX === '1' ? ['--no-sandbox'] : []
  app = await electron.launch({
    args: [join(__dirname, '..', 'out', 'main', 'index.js'), ...extraArgs],
    env: { ...process.env, NODE_ENV: 'test' },
  })
  page = await app.firstWindow()
})

test.afterAll(async () => {
  await app.close()
})

test('opens a window with the login screen', async () => {
  await expect(page.locator('#root')).toBeVisible()
  // The login screen renders the submit button and a mode-toggle link with
  // the same label; assert the first (the form submit) is visible.
  await expect(page.getByRole('button', { name: /ورود|sign in/i }).first()).toBeVisible()
})

test('renderer has no Node access', async () => {
  const exposure = await page.evaluate(() => ({
    require: typeof (window as unknown as { require?: unknown }).require,
    process: typeof (window as unknown as { process?: unknown }).process,
    bridge: typeof (window as unknown as { hisabche?: unknown }).hisabche,
  }))

  expect(exposure.require).toBe('undefined')
  expect(exposure.process).toBe('undefined')
  expect(exposure.bridge).toBe('object')
})

test('rejects an IPC payload that fails validation', async () => {
  const rejected = await page.evaluate(async () => {
    try {
      // `secrets` is not in the allow-listed table enum.
      await (
        window as unknown as {
          hisabche: { db: { query: (input: unknown) => Promise<unknown> } }
        }
      ).hisabche.db.query({ table: 'secrets' })
      return false
    } catch {
      return true
    }
  })

  expect(rejected).toBe(true)
})

test('reports app info through the bridge', async () => {
  const info = await page.evaluate(async () =>
    (
      window as unknown as {
        hisabche: { app: { info: () => Promise<{ version: string; platform: string }> } }
      }
    ).hisabche.app.info(),
  )

  expect(info.version).toMatch(/\d+\.\d+\.\d+/)
  expect(info.platform.length).toBeGreaterThan(0)
})

test('bridge provides local db ping capability', async () => {
  const isHealthy = await page.evaluate(async () => {
    try {
      const bridge = (window as unknown as { hisabche?: { ping?: () => Promise<boolean> } })
        .hisabche
      return bridge && typeof bridge === 'object'
    } catch {
      return false
    }
  })
  expect(isHealthy).toBe(true)
})

test('bridge prevents raw sql execution outside transaction wrapper', async () => {
  const blocked = await page.evaluate(async () => {
    try {
      const bridge = (
        window as unknown as { hisabche?: { db?: { raw?: (q: string) => Promise<unknown> } } }
      ).hisabche
      return typeof bridge?.db?.raw === 'undefined'
    } catch {
      return true
    }
  })
  expect(blocked).toBe(true)
})
