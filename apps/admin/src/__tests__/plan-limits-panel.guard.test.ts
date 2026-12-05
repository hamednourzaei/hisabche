// ============================================
// apps/admin/src/__tests__/plan-limits-panel.guard.test.ts
//
// The plan-limits panel is the ONLY place a platform administrator can change
// what a plan allows. Every rule below is one that fails silently:
//
//   DRIFT      a limit the server enforces but the panel does not list can
//              never be changed (`invoicesDaily` was in exactly that state).
//   INHERIT    an empty field must be LEFT OUT of the request; sending it as 0
//              turns «inherit from the plan» into «this plan allows none».
//   AI         AI questions cost money and cannot be unlimited; the server
//              refuses `null`, so the panel must not offer the toggle.
//   MODE       `publicLinksEnabled` is 0/1/2 (disabled/enabled/enterprise), not
//              a count — a number field would let a typo become a mode.
//   I18N       every key the panel asks for must exist in fa, af and en; `t()`
//              on a missing key throws and takes the page down.
//
// Source assertions, not a rendered DOM: the console needs an authenticated
// AAL2 platform-admin session that CI does not have (same reason as
// admin-redesign.guard.test.ts).
// ============================================

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const adminRoot = path.resolve(__dirname, '../../')
const repoRoot = path.resolve(adminRoot, '../..')

const PANEL = 'app/[lang]/(admin)/subscriptions/plan-limits-panel.tsx'

const panel = fs.readFileSync(path.join(adminRoot, PANEL), 'utf8')
const defaults = fs.readFileSync(
  path.join(repoRoot, 'backend/src/services/plan-limit-defaults.ts'),
  'utf8',
)

/** The quoted keys inside `name = [ … ]`. */
function quotedKeys(source: string, pattern: RegExp): string[] {
  const body = source.match(pattern)?.[1]
  expect(body, `no match for ${pattern}`).toBeDefined()
  return [...(body ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]!)
}

/** The panel's slice between two named functions. */
function section(from: string, to: string): string {
  const start = panel.indexOf(from)
  const end = panel.indexOf(to)
  expect(start, `${from} not found`).toBeGreaterThan(-1)
  expect(end, `${to} not found`).toBeGreaterThan(start)
  return panel.slice(start, end)
}

describe('the plan-limits panel cannot drift from the limits the server enforces', () => {
  const serverKeys = quotedKeys(defaults, /export const LIMIT_KEYS = \[([\s\S]*?)\] as const/)
  const panelKeys = quotedKeys(panel, /const KEYS: Key\[\] = \[([\s\S]*?)\]/)

  it('lists exactly the keys of LIMIT_KEYS, in the same order', () => {
    expect(panelKeys).toEqual(serverKeys)
  })

  it('renders every numeric ceiling through a number input', () => {
    const numericKeys = quotedKeys(panel, /const numericKeys: Key\[\] = \[([\s\S]*?)\]/)
    expect(numericKeys).toEqual(serverKeys.filter((key) => key !== 'publicLinksEnabled'))

    const fields = section('function LimitFields(', 'function PlanRowEditor(')
    expect(fields).toContain('{numericKeys.map(')
    expect(fields).toContain('type="number"')
    expect(fields).toContain('min={0}')
    expect(fields).toContain('step={1}')
  })

  it('leaves an empty field out of the request instead of sending zero', () => {
    const toPatch = section('function toPatch(', 'function LimitFields(')
    // Empty = inherit: the key is not sent at all.
    expect(toPatch).toContain("if (f === '') continue")
    // «Unlimited» is null, and a typed value is a number.
    expect(toPatch).toContain("out[key] = f === 'unlimited' ? null : Number(f)")
  })

  it('never offers «unlimited» for AI questions', () => {
    const fields = section('function LimitFields(', 'function PlanRowEditor(')
    const guard = fields.indexOf("key !== 'aiMonthly' ? (")
    expect(guard).toBeGreaterThan(-1)

    // The checkbox must sit INSIDE the truthy branch, and the other branch must
    // render nothing — an unlimited AI plan is refused by the server.
    const branching = fields.slice(guard)
    const checkbox = branching.indexOf("checked={fields[key] === 'unlimited'}")
    const fallback = branching.indexOf(') : null}')
    expect(checkbox).toBeGreaterThan(-1)
    expect(fallback).toBeGreaterThan(checkbox)
  })

  it('treats public-link access as a mode, not a count', () => {
    const fields = section('function LimitFields(', 'function PlanRowEditor(')
    const selectAt = fields.indexOf('fields.publicLinksEnabled')
    expect(selectAt).toBeGreaterThan(-1)

    // The shared Select (never a native <select>) carries the mode.
    expect(fields).toContain('<Select')
    expect(fields).not.toMatch(/<select[\s>]/)

    for (const mode of ['value="1"', 'value="0"', 'value="2"']) {
      expect(fields).toContain(mode)
    }
    // Empty is «inherit»; Radix forbids "" as an item value, so a sentinel maps.
    expect(fields).toContain('value="inherit"')
    expect(fields).toContain("value === 'inherit' ? '' : value")
  })

  it('warns that nothing is configured instead of showing defaults as saved intent', () => {
    expect(panel).toContain('data && !data.configured')
    expect(panel).toContain("t('admin.limits.notConfigured')")
  })

  it('writes through the two documented endpoints and the plan row', () => {
    expect(panel).toContain("apiClient.get('/admin/plan-limits'")
    expect(panel).toContain('apiClient.put(`/admin/plan-limits/${row.plan}`')
    expect(panel).toContain('apiClient.get(`/admin/workspace-limits/${id}`')
    expect(panel).toContain('apiClient.put(`/admin/workspace-limits/${loaded}`')
  })
})

describe('every limit the panel renders has a label in fa, af and en', () => {
  function messages(locale: 'fa' | 'af' | 'en'): Record<string, unknown> {
    const file = path.resolve(repoRoot, `packages/i18n/messages/${locale}/common.json`)
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as Record<string, unknown>
  }

  const panelKeys = quotedKeys(panel, /const KEYS: Key\[\] = \[([\s\S]*?)\]/)

  for (const locale of ['fa', 'af', 'en'] as const) {
    it(`${locale} labels every key, plus the unlimited and mode copy`, () => {
      const limits = (messages(locale).admin as Record<string, unknown>).limits as Record<
        string,
        unknown
      >
      expect(limits).toBeDefined()

      for (const key of panelKeys) {
        expect(limits[key], `admin.limits.${key} missing in ${locale}`).toBeTypeOf('string')
        expect((limits[key] as string).trim().length).toBeGreaterThan(0)
      }

      for (const shared of [
        'title',
        'hint',
        'unlimited',
        'default',
        'unlimitedValue',
        'save',
        'saved',
        'notConfigured',
        'inherit',
        'publicLinksModeEnabled',
        'publicLinksModeDisabled',
        'publicLinksModeEnterprise',
      ]) {
        expect(limits[shared], `admin.limits.${shared} missing in ${locale}`).toBeTypeOf('string')
      }
    })
  }
})
