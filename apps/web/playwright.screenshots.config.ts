// ============================================
// apps/web/playwright.screenshots.config.ts
//
// A screenshot capture run against the REAL app: the app's own Fastify server
// on a real PostgreSQL (Docker, declared disposable) and `next dev`. LOCALHOST
// ONLY — nothing here can reach production.
//
//   HISABCHE_TEST_PG_URL=postgres://... HISABCHE_ALLOW_EXTERNAL_TEST_PG=1 \
//     npx playwright test -c playwright.screenshots.config.ts
// ============================================
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

const API_PORT = process.env.JOURNEY_API_PORT ?? '4100'

export default defineConfig({
  testDir: './e2e',
  testMatch: /screenshots\.capture\.spec\.ts$/,
  // Outside the repository: the working tree must stay clean after the run.
  outputDir: join(tmpdir(), 'hisabche-screenshot-results'),
  timeout: 1_800_000,
  retries: 0,
  workers: 1,
  reporter: [['line']],
  use: {
    channel: 'chrome',
    headless: true,
    locale: 'fa-IR',
    timezoneId: 'Asia/Kabul',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [{ name: 'chromium', use: { channel: 'chrome' } }],
  webServer: [
    {
      command: 'npx tsx src/__tests__/helpers/journey-server.ts',
      cwd: '../../backend',
      url: `http://127.0.0.1:${API_PORT}/health`,
      env: {
        JOURNEY_API_PORT: API_PORT,
        ...(process.env.HISABCHE_TEST_PG_URL
          ? { HISABCHE_TEST_PG_URL: process.env.HISABCHE_TEST_PG_URL }
          : {}),
        ...(process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG
          ? { HISABCHE_ALLOW_EXTERNAL_TEST_PG: process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG }
          : {}),
        ...(process.env.PGLITE_DIR ? { PGLITE_DIR: process.env.PGLITE_DIR } : {}),
      },
      timeout: 600_000,
      // A server left behind by an earlier run would serve a stale build to a
      // run that believes it started fresh. Refuse to reuse one.
      reuseExistingServer: false,
    },
    {
      // 0.0.0.0 so both `localhost` (which Windows may resolve to ::1) and
      // 127.0.0.1 reach it; the backend's CORS allowlist names localhost.
      command: 'npx next dev -p 3039 -H 0.0.0.0',
      url: 'http://localhost:3039/fa/signup',
      env: {
        NEXT_PUBLIC_API_URL: `http://127.0.0.1:${API_PORT}/api`,
        // `.env.local` names the production Supabase project. This run is
        // localhost-only, so the realtime client must not open a WebSocket to
        // it: empty values make `isSupabaseConfigured()` false and every read
        // goes through the local API above.
        NEXT_PUBLIC_SUPABASE_URL: '',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
      },
      timeout: 900_000,
      reuseExistingServer: false,
    },
  ],
})
