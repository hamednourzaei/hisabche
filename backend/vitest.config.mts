import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

const useExternalDisposablePg =
  Boolean(process.env.HISABCHE_TEST_PG_URL) &&
  (process.env.HISABCHE_ALLOW_EXTERNAL_TEST_PG === '1' ||
    process.env.HISABCHE_TEST_PG_DISPOSABLE === 'yes')

const pgExternalAliases = useExternalDisposablePg
  ? {
      'embedded-postgres': fileURLToPath(
        new URL('./src/__tests__/helpers/external-pg-bridge.ts', import.meta.url),
      ),
      postgres: fileURLToPath(
        new URL('./src/__tests__/helpers/external-postgres-shim.ts', import.meta.url),
      ),
    }
  : {
      // A bare embedded cluster has no Supabase roles; every migration that names
      // `anon`/`authenticated` would fail with "role … does not exist". The wrapper
      // creates them when the server starts, for every *.pg.test.ts at once.
      'embedded-postgres': fileURLToPath(
        new URL('./src/__tests__/helpers/embedded-postgres-with-roles.ts', import.meta.url),
      ),
    }

export default defineConfig({
  test: {
    // Placeholder credentials so `src/db.ts` can construct its client at import
    // time. No test performs a real query — the Supabase client is mocked in
    // the suites that would otherwise reach it — so these values are never
    // used to talk to anything.
    setupFiles: ['./src/__tests__/setup.ts'],
    // Building the whole Fastify app registers every route and plugin once.
    hookTimeout: 60_000,

    // ⚠️ THE REAL-POSTGRES SUITES RUN ONE AT A TIME.
    //
    // Each `*.pg.test.ts` boots its own embedded Postgres. Three of them
    // starting beside ~140 other files starved the machine, and unrelated
    // tests failed on timing — a different one each run, every one of them
    // green on its own. A flaky suite is a suite nobody believes, so the
    // Postgres files get their own project with file parallelism off.
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          exclude: [...configDefaults.exclude, '**/*.pg.test.ts'],
          sequence: { groupOrder: 0 },
        },
      },
      {
        extends: true,
        ...(pgExternalAliases ? { resolve: { alias: pgExternalAliases } } : {}),
        // Two Postgres files at a time (owner, 20 Oct 2026: the full suite took
        // ~10 min). Each pg file starts its OWN embedded Postgres in its own temp
        // dir on its own random port, so two never share state; more than two
        // made start-up fight for CPU and ports.
        //
        // The preflight runs after the shared placeholder setup and refuses the
        // file in milliseconds when this machine cannot start Postgres — the
        // executables are absent, the shell is elevated, or the logon token lacks
        // SeCreateGlobalPrivilege — instead of letting it wait out the timeout
        // (measured: 65.7 s per file, 166 files, every test skipped). See
        // src/__tests__/pg-preflight.setup.ts.
        test: {
          name: 'pg',
          include: ['src/**/*.pg.test.ts'],
          setupFiles: ['./src/__tests__/setup.ts', './src/__tests__/pg-preflight.setup.ts'],
          fileParallelism: !useExternalDisposablePg,
          maxWorkers: useExternalDisposablePg ? 1 : 2,
          sequence: { groupOrder: 1 },
        },
      },
    ],
  },
})
