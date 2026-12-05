// Part A phases 4, 5, 12 (5 Dec 2026): the evidence ledger is generated from
// backend/src and must stay current — every endpoint, its guard, its writes,
// its tests. A new route without a visible guard must be explained or guarded.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..', '..')

describe('docs/registry/EVIDENCE-LEDGER.md', () => {
  it('is current (node scripts/registry/evidence-ledger.mjs --check)', () => {
    const run = spawnSync(
      process.execPath,
      [join(ROOT, 'scripts', 'registry', 'evidence-ledger.mjs'), '--check'],
      { encoding: 'utf8' },
    )
    expect(run.stderr.trim(), 'run node scripts/registry/evidence-ledger.mjs').toBe('')
    expect(run.status).toBe(0)
    // Reads ~1,400 source files: slow under a full parallel run.
  }, 120_000)

  it('has no endpoint without a guard or a written reason', () => {
    const doc = readFileSync(join(ROOT, 'docs', 'registry', 'EVIDENCE-LEDGER.md'), 'utf8')
    expect(doc).toContain('| No guard visible in the route declaration | 0 |')
  })
})
