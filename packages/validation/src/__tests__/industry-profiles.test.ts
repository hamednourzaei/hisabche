// ============================================
// The derived industry profile — pure rules and evidence.
//
// These are the rules the whole personalisation rests on. They are tested as
// data (no React, no network), so the same answers must hold on the server,
// the local engine and both clients.
// ============================================

import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import {
  USABLE_CAPABILITIES,
  CAPABILITIES,
  CAPABILITY_KEYS,
  type CapabilityKey,
} from '../schemas/business-capabilities'
import {
  DASHBOARD_PART_IDS,
  GENERIC_DASHBOARD_PART_IDS,
  INDUSTRY_KEYS,
  INDUSTRY_OPERATOR,
  LEGACY_INDUSTRY_KEYS,
  OPERATOR_KEYS,
  PROFILES,
  canonicalIndustryTypes,
  primaryIndustryKeyOf,
  resolveBusinessProfile,
  characteristicsFromAnswers,
  operatingCharacteristicsSchema,
  DEFAULT_OPERATING_CHARACTERISTICS,
} from '../schemas/industry-profiles'
import { operatingAnswersSchema } from '../schemas/operational-dna'
import { INVOICE_UNIT_CHOICES } from '../schemas/measurement.domain'

const REPO_ROOT = resolve(__dirname, '../../../..')

describe('industry registry', () => {
  it('every canonical key has a complete profile', () => {
    for (const key of INDUSTRY_KEYS) {
      const profile = PROFILES[key]
      expect(profile.key, key).toBe(key)
      expect(['specialized', 'generic'], key).toContain(profile.kind)
      // V69.5: every business has the generic parts; a trade's own part is
      // extra and only where its profile names it.
      for (const part of GENERIC_DASHBOARD_PART_IDS) expect(profile.dashboard, key).toContain(part)
      expect(new Set(profile.dashboard).size, key).toBe(profile.dashboard.length)
      for (const part of profile.dashboard) expect(DASHBOARD_PART_IDS, key).toContain(part)
      expect(INVOICE_UNIT_CHOICES, key).toContain(profile.productDefaults.unit)
      for (const capability of profile.capabilities) {
        expect(CAPABILITY_KEYS, `${key} → ${capability}`).toContain(capability)
      }
    }
  })

  it('only usable (available or partial) capabilities are attached to a profile', () => {
    for (const key of INDUSTRY_KEYS) {
      for (const capability of PROFILES[key].capabilities) {
        expect(CAPABILITIES[capability].status, `${key} → ${capability}`).not.toBe('planned')
      }
    }
  })

  it('every usable capability resolves its evidence on disk', () => {
    for (const key of USABLE_CAPABILITIES) {
      const definition = CAPABILITIES[key]
      expect(definition.evidence.sources.length, key).toBeGreaterThan(0)
      expect(definition.evidence.tests.length, key).toBeGreaterThan(0)
      for (const path of [...definition.evidence.sources, ...definition.evidence.tests]) {
        expect(existsSync(resolve(REPO_ROOT, path)), `${key}: ${path}`).toBe(true)
      }
    }
  })

  it('a planned capability carries no evidence and no profile', () => {
    for (const key of CAPABILITY_KEYS) {
      if (CAPABILITIES[key].status !== 'planned') continue
      expect(CAPABILITIES[key].evidence.sources, key).toEqual([])
      expect(CAPABILITIES[key].evidence.tests, key).toEqual([])
      for (const industry of INDUSTRY_KEYS) {
        expect(PROFILES[industry].capabilities, `${industry} → ${key}`).not.toContain(key)
      }
    }
  })

  it('records what each trade needs next to what is switched on (V66 §3)', () => {
    // «no blocker in the registry» is not «ready»: a requirement that nothing
    // implements must still be named by the trade that needs it.
    for (const key of INDUSTRY_KEYS) {
      const profile = PROFILES[key]
      expect(new Set(profile.requestedCapabilities).size, key).toBe(
        profile.requestedCapabilities.length,
      )
      for (const capability of profile.capabilities) {
        expect(profile.requestedCapabilities, `${key} → ${capability}`).toContain(capability)
      }
      for (const capability of profile.requestedCapabilities) {
        expect(CAPABILITY_KEYS, `${key} → ${capability}`).toContain(capability)
      }
    }
  })

  it('a planned requirement is reported as unsupported and never switched on', () => {
    const unsupportedOf = (industry: string) =>
      resolveBusinessProfile([industry]).unsupported as readonly CapabilityKey[]

    expect(PROFILES.bakery.capabilities).toEqual([])
    expect(PROFILES.bakery.requestedCapabilities).toContain('production_batch')
    expect(unsupportedOf('bakery')).not.toContain('production_batch')
    // All 13 vertical capabilities are now wired via the unified `vertical_ops` engine:
    expect(PROFILES.printing.capabilities).toContain('print_job')
    expect(unsupportedOf('printing')).not.toContain('print_job')

    expect(PROFILES.pharmacy.capabilities).toEqual(
      expect.arrayContaining(['pharmacy_prescription', 'pharmacy_dispensing', 'insurance_claims']),
    )
    expect(unsupportedOf('pharmacy')).not.toContain('pharmacy_prescription')
    expect(unsupportedOf('pharmacy')).not.toContain('pharmacy_dispensing')
    expect(unsupportedOf('pharmacy')).not.toContain('insurance_claims')
  })

  it('names the specialty requirement the review listed for each trade', () => {
    expect(PROFILES.jewellery.requestedCapabilities).toEqual(
      expect.arrayContaining(['gold_purity', 'making_charges', 'gold_trade']),
    )
    expect(PROFILES.optician.requestedCapabilities).toEqual(
      expect.arrayContaining(['optical_prescription', 'lens_order']),
    )
    expect(PROFILES.laundry.requestedCapabilities).toContain('laundry_item_tracking')
    expect(PROFILES.manufacturing.requestedCapabilities).toEqual(
      expect.arrayContaining(['recipe_bom', 'production_batch']),
    )
    expect(PROFILES.livestock.requestedCapabilities).toContain('livestock_register')
    expect(PROFILES.fuel.requestedCapabilities).toContain('fuel_tank_reconciliation')
    expect(PROFILES.printing.requestedCapabilities).toContain('print_job')
    // The exchange engine is registered AND switched on for the trade it serves.
    expect(PROFILES.currencyExchange.capabilities).toContain('currency_exchange')
  })
})

describe('operator tree (17 Nov 2026 review §4)', () => {
  it('every canonical industry has exactly one operator, and no extra industry is mapped', () => {
    expect(Object.keys(INDUSTRY_OPERATOR).sort()).toEqual([...INDUSTRY_KEYS].sort())
    for (const key of INDUSTRY_KEYS) {
      expect(OPERATOR_KEYS as readonly string[], key).toContain(INDUSTRY_OPERATOR[key])
    }
  })

  it('the operator sizes are the ones the review published', () => {
    const expected: Record<string, number> = {
      everyday_sales: 10,
      wholesale_measurement: 12,
      sku_serial: 12,
      value_trade: 2,
      food_recipe: 5,
      health: 3,
      booking_services: 7,
      repair_ticket: 3,
      production_project_land: 8,
      transport_travel: 5,
      generic: 1,
    }
    expect(Object.keys(expected).sort()).toEqual([...OPERATOR_KEYS].sort())
    const counted: Record<string, number> = {}
    for (const key of INDUSTRY_KEYS) {
      counted[INDUSTRY_OPERATOR[key]] = (counted[INDUSTRY_OPERATOR[key]] ?? 0) + 1
    }
    expect(counted).toEqual(expected)
    expect(Object.values(counted).reduce((sum, n) => sum + n, 0)).toBe(INDUSTRY_KEYS.length)
  })

  it('`other` stays the generic escape hatch: no requirement, no specialised operator', () => {
    expect(INDUSTRY_OPERATOR.other).toBe('generic')
    expect(PROFILES.other.requestedCapabilities).toEqual([])
    expect(PROFILES.other.capabilities).toEqual([])
    // Only the escape hatch may sit on the generic operator.
    for (const key of INDUSTRY_KEYS) {
      if (key !== 'other') expect(INDUSTRY_OPERATOR[key], key).not.toBe('generic')
    }
  })

  it('names the requirements the review found missing', () => {
    expect(PROFILES.construction.requestedCapabilities).toEqual(
      expect.arrayContaining(['project_costing', 'timesheet_billing', 'deposits_liability']),
    )
    expect(PROFILES.flowers.requestedCapabilities).toContain('batch_expiry')
    expect(PROFILES.spices.requestedCapabilities).toContain('batch_expiry')
    expect(PROFILES.travelAgency.requestedCapabilities).toEqual(
      expect.arrayContaining(['travel_booking', 'supplier_settlement']),
    )
    expect(PROFILES.clinic.requestedCapabilities).toEqual(
      expect.arrayContaining(['clinical_record', 'health_data_access']),
    )
    // A calendar is not a medical record: the booking flag alone cannot carry it.
    expect(PROFILES.clinic.requestedCapabilities).toContain('resource_capacity')
  })
})

describe('canonicalIndustryTypes', () => {
  it('accepts the array the profile row stores and the comma string the wizard drafts', () => {
    expect(canonicalIndustryTypes(['jewellery', 'retail']).known).toEqual(['retail', 'jewellery'])
    expect(canonicalIndustryTypes('jewellery, retail').known).toEqual(['retail', 'jewellery'])
  })

  it('trims, folds case, drops empties and de-duplicates', () => {
    const result = canonicalIndustryTypes(' Jewellery , , JEWELLERY, retail ')
    expect(result.known).toEqual(['retail', 'jewellery'])
    expect(result.unknown).toEqual([])
  })

  it('reports legacy and unknown values instead of misclassifying them', () => {
    const result = canonicalIndustryTypes(['service', 'spaceship', 'jewellery'])
    expect(result.known).toEqual(['jewellery'])
    expect(result.legacy).toEqual(['service'])
    expect(result.unknown).toEqual(['spaceship'])
  })

  it('never crashes on empty or absent input', () => {
    expect(canonicalIndustryTypes(undefined).known).toEqual([])
    expect(canonicalIndustryTypes(null).known).toEqual([])
    expect(canonicalIndustryTypes('').known).toEqual([])
  })
})

describe('resolveBusinessProfile', () => {
  it('empty input is the generic profile', () => {
    const profile = resolveBusinessProfile([])
    expect(profile.primary).toBeNull()
    expect(profile.isGeneric).toBe(true)
    expect(profile.capabilities).toEqual([])
    expect(profile.unknownTypes).toEqual([])
  })

  it('unknown input is generic and reported, never guessed', () => {
    const profile = resolveBusinessProfile(['spaceship'])
    expect(profile.primary).toBeNull()
    expect(profile.unknownTypes).toEqual(['spaceship'])
    expect(profile.capabilities).toEqual([])
  })

  it('legacy input is recognised but stays generic', () => {
    const profile = resolveBusinessProfile(['service'])
    expect(profile.legacyTypes).toEqual(['service'])
    expect(profile.primary).toBeNull()
    expect(profile.isGeneric).toBe(true)
  })

  it('primary ignores insertion order and follows registry order', () => {
    expect(resolveBusinessProfile(['jewellery', 'grocery']).primary).toBe('grocery')
    expect(resolveBusinessProfile(['grocery', 'jewellery']).primary).toBe('grocery')
    expect(resolveBusinessProfile('jewellery,retail').primary).toBe('jewellery')
  })

  it('honours an explicit primary when the caller has one', () => {
    const profile = resolveBusinessProfile(['grocery', 'jewellery'], 'jewellery')
    expect(profile.primary).toBe('jewellery')
    expect(profile.productDefaults.unit).toBe('gram')
  })

  it('a DECLARED trade names the parts it uses — clothing has no contracts and no booking resources', () => {
    // The screens gate a part on `primaryDefinition.requestedCapabilities`
    // (customers hub). This pins the data that gate reads: a clothing shop is
    // a declared profile, so «no profile = never restricted» does not apply,
    // and it must not be offered contracts, repair tickets or chairs/rooms.
    const clothing = resolveBusinessProfile(['clothing'])
    expect(clothing.isGeneric).toBe(false)
    for (const capability of [
      'contracts_recurring',
      'work_queue_sla',
      'resource_capacity',
    ] as const) {
      expect(clothing.primaryDefinition.requestedCapabilities).not.toContain(capability)
    }

    // The same gate must KEEP the part for trades that do use it: this is not a
    // global ban, and no capability is removed from the registry.
    expect(
      resolveBusinessProfile(['itServices']).primaryDefinition.requestedCapabilities,
    ).toContain('contracts_recurring')
    expect(
      resolveBusinessProfile(['itServices']).primaryDefinition.requestedCapabilities,
    ).toContain('work_queue_sla')
    expect(
      resolveBusinessProfile(['beautySalon']).primaryDefinition.requestedCapabilities,
    ).toContain('resource_capacity')
    // A phone shop REPAIRS phones: its dashboard has always shown the open
    // repair board, so the capability the board and the API gate on must be
    // requested too. This pinned the missing one.
    expect(
      resolveBusinessProfile(['mobilePhones']).primaryDefinition.requestedCapabilities,
    ).toContain('work_queue_sla')
  })

  it('capabilities union is permutation invariant, idempotent and monotonic', () => {
    const base = ['jewellery', 'fabric']
    const union = resolveBusinessProfile(base).capabilities
    expect(resolveBusinessProfile([...base].reverse()).capabilities).toEqual(union)
    expect(resolveBusinessProfile([...base, ...base]).capabilities).toEqual(union)
    const added = resolveBusinessProfile([...base, 'grocery']).capabilities
    for (const capability of union) expect(added).toContain(capability)
  })

  it('is deterministic for the same input', () => {
    const a = resolveBusinessProfile(['pharmacy', 'jewellery'])
    const b = resolveBusinessProfile(['jewellery', 'pharmacy'])
    expect(a).toEqual(b)
  })

  it('multi-industry dashboard keeps every existing part exactly once', () => {
    const profile = resolveBusinessProfile(['jewellery', 'manufacturing'])
    // Neither trade has a part of its own, so the union is the generic set —
    // nobody is handed another trade's part.
    expect([...profile.dashboard].sort()).toEqual([...GENERIC_DASHBOARD_PART_IDS].sort())
  })

  it('a trade keeps its own dashboard part first, and only that trade gets it', () => {
    const salon = resolveBusinessProfile(['beautySalon'])
    expect(salon.dashboard[0]).toBe('todaySessions')
    expect(resolveBusinessProfile(['grocery']).dashboard).not.toContain('todaySessions')
    // Two trades: both parts, each once.
    const both = resolveBusinessProfile(['beautySalon', 'repairs'])
    expect(both.dashboard).toContain('todaySessions')
    expect(both.dashboard).toContain('openRepairTickets')
    expect(new Set(both.dashboard).size).toBe(both.dashboard.length)
  })

  it('unions the extra invoice columns without duplicates', () => {
    const profile = resolveBusinessProfile(['jewellery', 'jewellery'])
    expect(profile.invoiceDefaults.extraVisibleColumns).toEqual(['weightGrams'])
  })

  it('a specialised profile claims only usable capabilities, never a planned one', () => {
    const jewellery = resolveBusinessProfile(['jewellery'])
    expect(jewellery.capabilities).toContain<CapabilityKey>('measurement')
    expect(jewellery.capabilities).toContain<CapabilityKey>('weight_pricing')
    // V8 (30 Nov 2026): `metal-rates.routes.ts` gates on the gold chain and
    // `gold-01.pg.test.ts` proves its ledger/stock effect, so the trade claims it.
    expect(jewellery.capabilities).toContain<CapabilityKey>('gold_purity')
    for (const capability of jewellery.capabilities) {
      expect(CAPABILITIES[capability].status, capability).not.toBe('planned')
    }
  })

  it('the legacy list is not part of the canonical keys', () => {
    for (const legacy of LEGACY_INDUSTRY_KEYS) {
      expect(INDUSTRY_KEYS as readonly string[]).not.toContain(legacy)
    }
  })

  it('operating characteristics schema parses valid choices and rejects unknown or contradictory keys', () => {
    const valid = operatingCharacteristicsSchema.parse({
      holdsStock: 'yes',
      locations: 'single',
      producesGoods: 'no',
      sellsOnCredit: 'yes',
      hasPointOfSale: 'yes',
      hasStaff: 'yes',
    })
    expect(valid.holdsStock).toBe('yes')

    // Defaults when empty
    const def = operatingCharacteristicsSchema.parse({})
    expect(def).toEqual(DEFAULT_OPERATING_CHARACTERISTICS)

    // Rejects unknown keys
    expect(() => operatingCharacteristicsSchema.parse({ extraField: 'invalid' })).toThrow()

    // Rejects contradictory combination: producing goods without stock
    expect(() =>
      operatingCharacteristicsSchema.parse({
        holdsStock: 'no',
        producesGoods: 'yes',
      }),
    ).toThrow(/CANNOT_PRODUCE_WITHOUT_STOCK/)
  })

  it('derives operatingCharacteristics cleanly from OperatingAnswers without a second yes/no enum', () => {
    const src = readFileSync(resolve(__dirname, '../schemas/industry-profiles.ts'), 'utf8')
    expect(src).not.toMatch(/z\.enum\(\s*\[\s*['"]yes['"]/)
    const raw = {
      holdsStock: 'yes' as const,
      locations: 'multiple' as const,
      producesGoods: 'no' as const,
    }
    const parsed = operatingCharacteristicsSchema.parse(raw)
    expect(parsed).toEqual(characteristicsFromAnswers(operatingAnswersSchema.parse(raw)))
    expect(parsed).toEqual({
      holdsStock: 'yes',
      locations: 'multiple',
      producesGoods: 'no',
      sellsOnCredit: 'unknown',
      hasPointOfSale: 'unknown',
      hasStaff: 'unknown',
    })
  })

  it('resolver derives policy, recommended modules, and inventory relevance from characteristics', () => {
    // Pure service business with holdsStock: 'no'
    const serviceProfile = resolveBusinessProfile(['other'], null, {
      holdsStock: 'no',
      hasPointOfSale: 'no',
      hasStaff: 'yes',
    })
    expect(serviceProfile.inventoryRelevant).toBe(false)
    expect(serviceProfile.recommendedModules).not.toContain('stock')
    expect(serviceProfile.recommendedModules).toContain('coworkers')
    expect(serviceProfile.notes).toContain('industry.supportNote.generic')

    // Manufacturing retail with POS
    const retailMfg = resolveBusinessProfile(['jewellery'], null, {
      holdsStock: 'yes',
      producesGoods: 'yes',
      hasPointOfSale: 'yes',
    })
    expect(retailMfg.inventoryRelevant).toBe(true)
    expect(retailMfg.recommendedModules).toContain('stock')
    expect(retailMfg.recommendedModules).toContain('till')
    expect(retailMfg.recommendedModules).toContain('production')

    // Determinism test with characteristics
    const p1 = resolveBusinessProfile(['jewellery', 'retail'], null, { holdsStock: 'yes' })
    const p2 = resolveBusinessProfile(['retail', 'jewellery'], null, { holdsStock: 'yes' })
    expect(p1).toEqual(p2)
  })
})

describe('primaryIndustryKeyOf — the ONE primary decision (V55 defect A)', () => {
  it('selection order never changes the primary: registry order wins', () => {
    // `jewellery` precedes `pharmacy` in INDUSTRY_KEYS regardless of clicks.
    expect(primaryIndustryKeyOf(['pharmacy', 'jewellery'])).toBe('jewellery')
    expect(primaryIndustryKeyOf(['jewellery', 'pharmacy'])).toBe('jewellery')
  })

  it('a sales model alone becomes primary; a trade beats a sales model', () => {
    expect(primaryIndustryKeyOf(['retail'])).toBe('retail')
    expect(primaryIndustryKeyOf(['retail', 'grocery'])).toBe('grocery')
    expect(primaryIndustryKeyOf(['grocery', 'retail'])).toBe('grocery')
  })

  it('an explicit primary wins over registry order', () => {
    expect(primaryIndustryKeyOf(['pharmacy', 'jewellery'], 'jewellery')).toBe('jewellery')
  })

  it('casing and whitespace of stored rows are tolerated, legacy/unknown never win', () => {
    expect(primaryIndustryKeyOf([' Jewellery ', 'PHARMACY'])).toBe('jewellery')
    expect(primaryIndustryKeyOf(['service'])).toBeNull()
    expect(primaryIndustryKeyOf(['no_such_trade'])).toBeNull()
    expect(primaryIndustryKeyOf(null)).toBeNull()
    expect(primaryIndustryKeyOf('')).toBeNull()
  })

  it('stays consistent with resolveBusinessProfile.primary', () => {
    for (const types of [['jewellery', 'pharmacy'], ['retail'], ['education', 'retail']]) {
      expect(resolveBusinessProfile(types).primary).toBe(primaryIndustryKeyOf(types))
    }
  })
})
