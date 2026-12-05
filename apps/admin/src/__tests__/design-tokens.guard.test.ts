// ============================================
// apps/admin/src/__tests__/design-tokens.guard.test.ts
//
// The console renders in fa, af (both RTL) and en (LTR) from one tree. Two
// classes of Tailwind utility break that contract silently:
//
//   - a physical one (`ml-4`, `text-left`, `border-r`, `space-x-2`) pushes the
//     layout to the left in every language, so Dari readers get a mirrored
//     screen the day the class lands;
//   - a raw palette colour (`text-blue-400`, `bg-emerald-500/15`, `#22c55e`)
//     ignores the design tokens, so it does not follow the theme — the reason
//     `--color-primary` was moved to a token in the first place.
//
// Both compile. This guard is the only thing that notices. Comments are
// stripped first so a note that names the old class is not a violation.
// ============================================

import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const adminRoot = path.resolve(__dirname, '../..')

const RULES: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: 'physical margin/padding', pattern: /\b(?:ml|mr|pl|pr)-(?!auto)\S/ },
  { name: 'physical text alignment', pattern: /\btext-(?:left|right)\b/ },
  { name: 'physical border/radius side', pattern: /\b(?:border|rounded)-(?:l|r)(?:-|\b)/ },
  { name: 'physical sibling spacing', pattern: /\bspace-x-/ },
  { name: 'physical offset', pattern: /\b(?:left|right)-(?!auto)\S/ },
  {
    name: 'raw palette colour',
    pattern:
      /\b(?:text|bg|border|ring|from|via|to|fill|stroke|outline|divide|placeholder|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)-\d/,
  },
  { name: 'hex colour', pattern: /#[0-9a-fA-F]{3,8}\b/ },
]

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
  for (const root of ['app', 'components']) {
    const dir = path.join(adminRoot, root)
    if (fs.existsSync(dir)) walk(dir)
  }
  return out
}

describe('admin styling follows direction and design tokens', () => {
  it('no component uses a physical direction utility', () => {
    const violations: string[] = []
    const directionRules = RULES.filter(
      (rule) => rule.name !== 'raw palette colour' && rule.name !== 'hex colour',
    )
    for (const file of sources()) {
      const relative = path.relative(adminRoot, file).replace(/\\/g, '/')
      const lines = stripComments(fs.readFileSync(file, 'utf-8')).split(/\r?\n/)
      lines.forEach((line, index) => {
        for (const rule of directionRules) {
          if (rule.pattern.test(line))
            violations.push(`${relative}:${index + 1}: ${rule.name} — ${line.trim()}`)
        }
      })
    }
    expect(violations).toEqual([])
  })

  it('no component uses a raw palette colour or a literal hex', () => {
    const violations: string[] = []
    const colourRules = RULES.filter(
      (rule) => rule.name === 'raw palette colour' || rule.name === 'hex colour',
    )
    for (const file of sources()) {
      const relative = path.relative(adminRoot, file).replace(/\\/g, '/')
      const lines = stripComments(fs.readFileSync(file, 'utf-8')).split(/\r?\n/)
      lines.forEach((line, index) => {
        for (const rule of colourRules) {
          if (rule.pattern.test(line))
            violations.push(`${relative}:${index + 1}: ${rule.name} — ${line.trim()}`)
        }
      })
    }
    expect(violations).toEqual([])
  })
})
