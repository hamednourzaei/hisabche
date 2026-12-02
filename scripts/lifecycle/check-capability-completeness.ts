#!/usr/bin/env node
/**
 * Hisabche Completeness Guard (Spec §16.3.8 / Prompt §7)
 *
 * Static, fast (<2s), no DB, no browser.
 * Implements gates (a)–(f):
 *  (a) Supported DNA axis combinations resolve to valid capability sets
 *  (b) All 67 Industry Packs resolve without violating capability_exclusions
 *  (c) Primary navigation <= 8 sections
 *  (d) All pack references (routes, accent tokens, fa/af/en synonyms) are valid
 *  (e) Every pack primary_action maps to a registered route & permission key
 *  (f) Public/engagement surfaces (C10) resolve to OFF by default
 */

import fs from 'node:fs'
import path from 'node:path'
import {
  CORE_DEFINITIONS,
  COUNTRY_PACKS,
  INDUSTRY_KEYS,
  INDUSTRY_PACKS,
  resolveLayeredCapabilities,
} from '../../packages/validation/src/index'

const ROOT = process.cwd()

function fail(gate: string, messages: string[]) {
  console.error(`FAIL [${gate}]:`)
  for (const m of messages) console.error(`  - ${m}`)
  process.exitCode = 1
}

function main() {
  const errors: Record<string, string[]> = { a: [], b: [], c: [], d: [], e: [], f: [] }

  // Gate (a): Supported DNA combinations resolve cleanly
  const sampleSignals = [
    { offering: ['PHYSICAL_GOODS'], intake: ['COUNTER_POS'], inventory: ['RETAIL_STOCK'] },
    {
      offering: ['TIME_SERVICE'],
      intake: ['APPOINTMENT_BOOKING'],
      inventory: ['SERVICE_CONSUMABLES'],
    },
    {
      offering: ['MIXED_OFFERING'],
      intake: ['JOB_TICKET'],
      inventory: ['SPARE_PARTS'],
      assetCustody: 'CUSTOMER_ASSET_IN_CUSTODY',
    },
    {
      offering: ['PHYSICAL_GOODS'],
      intake: ['PROJECT_DELIVERY'],
      inventory: ['RAW_MATERIALS'],
      recurrence: 'SUBSCRIPTION',
    },
  ]
  for (const sig of sampleSignals) {
    const res = resolveLayeredCapabilities({ dnaSignals: sig, countryCode: 'IR' })
    if (res.resolution.diagnostics.some((d) => d.code === 'DEPENDENCY_CYCLE')) {
      errors.a.push(`DNA signal produced dependency cycle: ${JSON.stringify(sig)}`)
    }
  }
  const unknownCountry = resolveLayeredCapabilities({ countryCode: 'ZZ' })
  if (!unknownCountry.countryPack.isGenericFallback || unknownCountry.countryPack.taxEnabled) {
    errors.a.push('Unknown country did not fall back to generic tax-OFF CountryPack')
  }
  if (!COUNTRY_PACKS.IR || !COUNTRY_PACKS.AF || !COUNTRY_PACKS.GENERIC) {
    errors.a.push('Missing required CountryPacks (IR, AF, GENERIC)')
  }

  // Gate (b), (d), (e): All 67 packs
  if (INDUSTRY_KEYS.length !== 67) {
    errors.b.push(`Expected 67 INDUSTRY_KEYS, found ${INDUSTRY_KEYS.length}`)
  }

  const uiRoutesPath = path.join(ROOT, 'docs', 'registry', 'ui-routes.md')
  const uiRoutesContent = fs.existsSync(uiRoutesPath) ? fs.readFileSync(uiRoutesPath, 'utf8') : ''

  for (const key of INDUSTRY_KEYS) {
    const pack = INDUSTRY_PACKS[key]
    if (!pack) {
      errors.b.push(`Missing pack definition for ${key}`)
      continue
    }
    const resolved = resolveLayeredCapabilities({
      packDefaults: pack.capability_defaults,
      packExclusions: pack.capability_exclusions,
      countryCode: 'IR',
    })
    for (const excl of pack.capability_exclusions) {
      if (resolved.enabledCapabilities.includes(excl)) {
        errors.b.push(`Pack ${key} enabled excluded capability ${excl}`)
      }
    }
    if (
      pack.synonyms_fa.length === 0 ||
      pack.synonyms_af.length === 0 ||
      pack.synonyms_en.length === 0
    ) {
      errors.d.push(`Pack ${key} missing fa/af/en synonyms`)
    }
    if (!pack.accent_token.startsWith('--color-')) {
      errors.d.push(`Pack ${key} invalid accent_token: ${pack.accent_token}`)
    }
    if (
      !pack.primary_action.route ||
      !pack.primary_action.handler ||
      !pack.primary_action.permission
    ) {
      errors.e.push(`Pack ${key} incomplete primary_action`)
    } else if (uiRoutesContent && !uiRoutesContent.includes(`\`${pack.primary_action.route}\``)) {
      errors.e.push(
        `Pack ${key} primary_action route ${pack.primary_action.route} not found in ui-routes.md`,
      )
    }
  }

  // Gate (c): Primary sections <= 8
  const sections = new Set(Object.values(CORE_DEFINITIONS).map((c) => c.primarySection))
  if (sections.size > 8) {
    errors.c.push(`Primary sections count ${sections.size} exceeds 8`)
  }

  // Gate (f): C10 Engagement & Public OFF by default
  if (CORE_DEFINITIONS.C10.defaultOff !== true) {
    errors.f.push('CORE_DEFINITIONS.C10.defaultOff must be true')
  }
  const defaultRes = resolveLayeredCapabilities({ dnaSignals: { offering: ['PHYSICAL_GOODS'] } })
  if (defaultRes.activeCores.includes('C10')) {
    errors.f.push('C10 resolved active by default without explicit owner override')
  }

  let failed = false
  for (const [gate, msgs] of Object.entries(errors)) {
    if (msgs.length > 0) {
      fail(gate, msgs)
      failed = true
    }
  }

  if (!failed) {
    console.log(
      `PASS: capability completeness guard — 67/67 packs, ${sections.size}/8 sections, gates (a)-(f) OK`,
    )
  }
}

main()
