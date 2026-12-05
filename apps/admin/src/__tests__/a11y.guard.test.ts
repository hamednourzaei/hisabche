// ============================================
// apps/admin/src/__tests__/a11y.guard.test.ts
//
// Three accessibility contracts that types cannot express and that a reader of
// the diff will not notice:
//
//   1. an image without `alt` — a screen reader announces the file name;
//   2. a `role="tablist"` without a name — "tab list" is all that is read, and
//      with eight hubs the person cannot tell which group they are in;
//   3. a `role="tab"` without `aria-selected` — the current tab is invisible to
//      anyone not looking at the colour.
// ============================================

import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const adminRoot = path.resolve(__dirname, '../..')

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

const lineOf = (source: string, index: number) => source.slice(0, index).split('\n').length

describe('admin accessibility contracts', () => {
  it('every image has alt text', () => {
    const violations: string[] = []
    for (const file of sources()) {
      const source = fs.readFileSync(file, 'utf-8')
      const relative = path.relative(adminRoot, file).replace(/\\/g, '/')
      for (const match of source.matchAll(/<(?:img|Image)\b[^>]*>/gs)) {
        if (!/\balt=/.test(match[0])) {
          violations.push(
            `${relative}:${lineOf(source, match.index ?? 0)}: <img>/<Image> without alt`,
          )
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('every tablist has an accessible name', () => {
    const violations: string[] = []
    for (const file of sources()) {
      const source = fs.readFileSync(file, 'utf-8')
      const relative = path.relative(adminRoot, file).replace(/\\/g, '/')
      for (const match of source.matchAll(/role="tablist"[^>]*>/g)) {
        if (!/aria-label=|aria-labelledby=/.test(match[0])) {
          violations.push(`${relative}:${lineOf(source, match.index ?? 0)}: tablist without a name`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('every tab reports whether it is selected', () => {
    const violations: string[] = []
    for (const file of sources()) {
      const source = fs.readFileSync(file, 'utf-8')
      const relative = path.relative(adminRoot, file).replace(/\\/g, '/')
      for (const match of source.matchAll(/role="tab"(?=[\s>])/g)) {
        // The attribute sits on the same opening tag; read to the end of it.
        const rest = source.slice(match.index ?? 0, (match.index ?? 0) + 600)
        const end = rest.indexOf('>')
        const tag = end === -1 ? rest : rest.slice(0, end)
        if (!/aria-selected=/.test(tag)) {
          violations.push(
            `${relative}:${lineOf(source, match.index ?? 0)}: role="tab" without aria-selected`,
          )
        }
      }
    }
    expect(violations).toEqual([])
  })
})
