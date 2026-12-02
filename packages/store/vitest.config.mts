import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // The store persists through `localStorage`, and the staleness tests turn
    // on what survives a reload. A node environment has no storage at all, so
    // the persisted branch — the one that caused the outage — would not run.
    environment: 'jsdom',
    globals: false,
    // `onboarding-owner.test.ts` calls `vi.resetModules()` before every case so
    // the slice re-hydrates from localStorage exactly like a page reload. That
    // re-executes the slice's whole import graph (`@hisabche/validation` is the
    // large one): measured 2.1 s per case on an idle machine and over the 5 s
    // default under a full-suite run, which made the same two cases red on some
    // runs and green on others. A flaky suite is a suite nobody believes, so the
    // budget is raised here instead of deleting the reload path from the test.
    testTimeout: 30_000,
  },
})
