import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Guard: the admin panel must never carry a translation fallback literal.
 *
 * `TableColumn.labelFallback` was required and filled with Persian text in ~30
 * admin tables. `useAdminTableT` ignores the argument, so none of those strings
 * were ever rendered — the panel *looked* translated in every locale because the
 * real label came from the key, while the dead literal made reviewers believe
 * `af`/`en` were covered. The contract now makes the fallback optional and the
 * admin passes only `labelKey`; this test keeps it that way.
 */
describe('Admin tables use translation keys only (guard)', () => {
  const adminRoot = path.resolve(__dirname, '../../')

  function sourceFiles(dir: string, out: string[] = []): string[] {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.next') continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) sourceFiles(full, out)
      else if (full.endsWith('.ts') || full.endsWith('.tsx')) out.push(full)
    }
    return out
  }

  it('no admin column declares labelFallback', () => {
    const offenders = sourceFiles(adminRoot)
      .filter((file) => !file.includes(`${path.sep}__tests__${path.sep}`))
      .filter((file) => fs.readFileSync(file, 'utf-8').includes('labelFallback'))
      .map((file) => path.relative(adminRoot, file).replaceAll('\\', '/'))

    expect(offenders).toEqual([])
  })

  it('the shared table contract makes labelFallback optional', () => {
    const contract = fs.readFileSync(
      path.resolve(adminRoot, '../../packages/ui/src/components/ui/data-table/table-types.ts'),
      'utf-8',
    )
    expect(contract).toContain('labelFallback?: string')
    expect(contract).not.toContain('labelFallback: string;')
  })
})
