import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const REPO = join(__dirname, '..', '..', '..', '..')

function walkTsx(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue
      out.push(...walkTsx(full))
    } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

describe('R2 guard: no native browser blocking dialogs (window.alert/confirm/prompt)', () => {
  const files = [
    ...walkTsx(join(REPO, 'packages', 'ui', 'src', 'components', 'ui')),
    ...walkTsx(join(REPO, 'apps', 'web', 'app', '[lang]')),
  ]

  it('zero UI or Web files call window.confirm, window.alert, or window.prompt', () => {
    const violations: string[] = []
    for (const file of files) {
      const cleaned = stripComments(readFileSync(file, 'utf8'))
      if (/\bwindow\.(alert|confirm|prompt)\s*\(/.test(cleaned)) {
        violations.push(file.replace(REPO, ''))
      }
    }
    expect(violations).toEqual([])
  })
})
