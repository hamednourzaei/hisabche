// ============================================
// apps/admin/src/__tests__/subscription-trial-conversion.test.ts
//
// Two silent failures around a trial, pinned at source level:
//
//   1. WORKER RACE — `TrialExpirationWorker` expires any row with
//      `is_trial = true`, `trial_used = false` and a past `trial_ends_at`.
//      A renewal that extended the period but left those two columns alone
//      was undone by the next daily run: the operator saw «success», the
//      customer was back on «free» the next morning.
//   2. HONEST UI — an operator must be told that renewing a trial starts a
//      paid period, not «more trial», before confirming.
// ============================================

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = __dirname
const read = (relative: string) => fs.readFileSync(path.resolve(root, relative), 'utf8')

describe('a renewal ends the trial in the same write', () => {
  it('extendSubscriptionRow clears is_trial and sets trial_used', () => {
    const source = read('../../../../backend/src/services/billing.service.ts')
    const start = source.indexOf('async extendSubscriptionRow(')
    expect(start).toBeGreaterThan(-1)
    const body = source.slice(start, source.indexOf('async cancel(', start))

    expect(body).toContain('is_trial: false')
    expect(body).toContain('trial_used: true')
    // Why it matters is recorded next to the columns, not only in this test.
    expect(body).toMatch(/trial-expiration worker selects/i)
  })

  it('the worker only selects live trials', () => {
    const worker = read('../../../../backend/src/workers/trial-expiration.worker.ts')
    expect(worker).toContain(".eq('is_trial', true)")
    expect(worker).toContain(".eq('trial_used', false)")
    expect(worker).toContain(".lt('trial_ends_at', trialCutoff(now))")
  })
})

describe('the confirm dialog says a trial becomes a paid period', () => {
  it('shows the trial note from the workspace row', () => {
    const dialog = read('../../components/workspaces/subscription-change-dialog.tsx')
    expect(dialog).toContain('data-preview-trial')
    expect(dialog).toContain("t('admin.subscriptions.trialConversionHint'")
    expect(dialog).toContain('workspace.isTrial === true')
  })

  it('the key exists in fa, af and en with the date placeholder', () => {
    for (const locale of ['fa', 'af', 'en'] as const) {
      const bundle = JSON.parse(
        fs.readFileSync(
          path.resolve(root, `../../../../packages/i18n/messages/${locale}/common.json`),
          'utf8',
        ),
      )
      const value = bundle?.admin?.subscriptions?.trialConversionHint
      expect(typeof value, locale).toBe('string')
      expect(value, locale).toContain('{date}')
    }
  })
})
