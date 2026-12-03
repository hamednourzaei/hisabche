// ============================================
// packages/validation/src/__tests__/completeness-reports-sync.test.ts
//
// Guard: Phase 0 / Phase 1 / Phase 2 / 67-industry completeness reports under
// docs/architecture/industry/ are generated from live codebase facts and must
// stay byte-for-byte in sync with `pnpm industry:reports` / `pnpm code-intel update`.
// ============================================

import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '../../../..')

describe('100-completeness & Phase 0/1/2 reports stay synced with codebase', () => {
  it('all 13 generated report files match the live codebase (--check exits 0)', () => {
    const res = spawnSync(
      process.execPath,
      ['scripts/industry/generate-100-completeness-reports.mjs', '--check'],
      { cwd: ROOT, encoding: 'utf8' },
    )
    expect(res.stderr.trim()).toBe('')
    expect(res.status).toBe(0)
  })
})
