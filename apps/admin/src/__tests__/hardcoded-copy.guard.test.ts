// ============================================
// apps/admin/src/__tests__/i18n-labels.guard.test.ts
//
// The console is served in fa, af and en from one component tree. A Persian
// sentence written straight into JSX compiles, looks fine to the person who
// wrote it, and is the one thing an English operator cannot read — and `t()`
// cannot fix it because it never reached the message files.
//
// This guard fails on Arabic-script LETTERS in admin `.tsx`. Comments are
// stripped first, and two places are allowed by name because the character is
// the content: the language picker shows each language in its own script, and
// the sidebar mark is the letter ح.
// ============================================

import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const adminRoot = path.resolve(__dirname, '../..')
const LETTERS = /[\u0621-\u064A\u066E-\u06D3]/

const ALLOWED: Record<string, string> = {
  'app/[lang]/i18n-config.ts':
    'The language picker must print each language in its own script (فارسی / دری).',
  'components/admin-shell/admin-sidebar.tsx':
    'The mark beside the product name is the decorative letter ح (aria-hidden), not copy.',
}

const stripComments = (source: string) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^\s*\/\/.*$/gm, '')

function sources(): string[] {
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
  for (const root of ['app', 'components', 'hooks', 'lib']) {
    const dir = path.join(adminRoot, root)
    if (fs.existsSync(dir)) walk(dir)
  }
  return out
}

describe('admin copy lives in the message files', () => {
  it('no screen, panel or hook hard-codes Arabic-script copy', () => {
    const violations: string[] = []
    for (const file of sources()) {
      const relative = path.relative(adminRoot, file).replace(/\\/g, '/')
      if (ALLOWED[relative]) continue
      const lines = stripComments(fs.readFileSync(file, 'utf-8')).split(/\r?\n/)
      lines.forEach((line, index) => {
        if (LETTERS.test(line)) violations.push(`${relative}:${index + 1}: ${line.trim()}`)
      })
    }
    expect(violations).toEqual([])
  })

  it('the allow-list is short and each entry says why it is content', () => {
    expect(Object.keys(ALLOWED).length).toBeLessThanOrEqual(2)
    for (const [file, reason] of Object.entries(ALLOWED)) {
      expect(fs.existsSync(path.join(adminRoot, file)), file).toBe(true)
      expect(reason.length, file).toBeGreaterThan(40)
    }
  })
})
