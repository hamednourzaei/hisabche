// Each industry's home (5 Dec 2026): every one of the 68 gets a main action and
// at least three daily tiles; every tile leads to a page that exists; a tile
// the trade cannot use (no capability, or excluded by its pack) is not shown.

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  DELIVERABLE_JOB_INDUSTRIES,
  INDUSTRY_HOME_OVERRIDES,
  OPERATOR_HOME_TILES,
  industryHomeFor,
} from '../schemas/industry-home'
import { INDUSTRY_PACKS } from '../schemas/industry-packs'
import { INDUSTRY_KEYS } from '../schemas/industry-profiles'

const PAGES = join(__dirname, '..', '..', '..', '..', 'apps', 'web', 'app', '[lang]', '(dashboard)')

describe('industry home', () => {
  it('every industry has a main action and at least three tiles', () => {
    for (const key of INDUSTRY_KEYS) {
      const home = industryHomeFor(key)
      expect(home.primaryRoute.startsWith('/'), key).toBe(true)
      expect(home.tiles.length, key).toBeGreaterThanOrEqual(3)
      expect(new Set(home.tiles.map((t) => t.id)).size, key).toBe(home.tiles.length)
    }
  })

  it('every tile leads to a page that exists in the web app', () => {
    const all = [
      ...Object.values(OPERATOR_HOME_TILES).flat(),
      ...Object.values(INDUSTRY_HOME_OVERRIDES).flat(),
    ]
    for (const item of all) {
      const root = (item!.destination.split(/[?#]/)[0] ?? '').split('/').filter(Boolean)
      expect(existsSync(join(PAGES, ...root)), item!.destination).toBe(true)
    }
  })

  it('a capability-gated tile appears only when the trade has the capability and does not exclude it', () => {
    for (const key of INDUSTRY_KEYS) {
      const pack = INDUSTRY_PACKS[key]
      for (const item of industryHomeFor(key).tiles) {
        if (item.capability === null) continue
        expect(pack.capability_defaults, `${key}:${item.id}`).toContain(item.capability)
        expect(pack.capability_exclusions, `${key}:${item.id}`).not.toContain(item.capability)
      }
    }
  })

  it('a teacher leads with the calendar; a translator with jobs and their languages', () => {
    expect(industryHomeFor('education').tiles[0]?.id).toBe('calendar')
    expect(industryHomeFor('translation').tiles[0]?.id).toBe('jobs')
    expect(industryHomeFor('translation').jobsPanel).toBe('translation_jobs')
    expect(industryHomeFor('photography').jobsPanel).toBe('jobs')
    expect(industryHomeFor('grocery').jobsPanel).toBe('none')
    expect(DELIVERABLE_JOB_INDUSTRIES).toContain('consulting')
  })
})
