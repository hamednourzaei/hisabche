// ============================================
// apps/admin/src/__tests__/component-size.guard.test.ts
//
// A file size is not a quality metric — but a 1600-line component is a place
// where state, fetching and presentation have inevitably been mixed, and every
// later edit pays for it. This guard keeps the console from growing new ones.
//
//   TARGET 300 lines  — where a component should land after a decomposition.
//   HARD   400 lines  — nothing new may cross it.
//
// Files already over the hard line are listed in EXCEPTIONS with the reason
// they are still whole. The list is SELF-SHRINKING: an exception whose file is
// gone, or which has come down to the target, fails the suite until it is
// removed. So the list can only get shorter, and the reason can never be «it
// was easier this way».
// ============================================

import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const adminRoot = path.resolve(__dirname, '../../')
const TARGET = 300
const HARD = 400

/**
 * Still-whole components, each with the concrete next cut. Adding a line here
 * is a decision to keep the debt, not to hide it.
 */
const EXCEPTIONS: Record<string, string> = {}

function lines(file: string): number {
  return fs.readFileSync(file, 'utf-8').split('\n').length
}

function components(): string[] {
  const skip = new Set(['node_modules', '.next', '.git', '__tests__', 'dist'])
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.tsx')) out.push(full)
    }
  }
  walk(adminRoot)
  return out
}

const relative = (file: string) => path.relative(adminRoot, file).replace(/\\/g, '/')

describe('component size', () => {
  it(`no component file exceeds ${HARD} lines without a tracked exception`, () => {
    const offenders = components()
      .map((file) => ({ file: relative(file), lines: lines(file) }))
      .filter((entry) => entry.lines > HARD && !EXCEPTIONS[entry.file])
      .map((entry) => `${entry.file} (${entry.lines})`)

    expect(offenders).toEqual([])
  })

  it('every exception still exists, is still over the target, and says why', () => {
    const stale: string[] = []
    for (const [file, reason] of Object.entries(EXCEPTIONS)) {
      const full = path.join(adminRoot, file)
      if (!fs.existsSync(full)) {
        stale.push(`${file}: file is gone — remove the exception`)
        continue
      }
      if (lines(full) <= TARGET)
        stale.push(`${file}: now within ${TARGET} lines — remove the exception`)
      if (reason.trim().length < 40) stale.push(`${file}: the reason does not name the next cut`)
    }
    expect(stale).toEqual([])
  })

  it('the exception list is not growing silently', () => {
    // A new oversized component has to be added here in a reviewed diff; this
    // asserts the list stayed at the size it was when the guard landed.
    expect(Object.keys(EXCEPTIONS).length).toBeLessThanOrEqual(0)
  })
})
