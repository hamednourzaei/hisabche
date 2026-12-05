import { describe, expect, it } from 'vitest'
import {
  CAPABILITY_KEYS,
  INDUSTRY_KEYS,
  PROFILES,
  inferOperationalDna,
  isUsableCapability,
  profileAllowsCapability,
  resolveBusinessProfile,
  suggestedOperatingAnswersFor,
  type IndustryKey,
} from '../index'

describe('67-Industry Registry & Single-Core Capability Isolation', () => {
  it('verifies exactly 68 unique canonical industries', () => {
    expect(INDUSTRY_KEYS).toHaveLength(68)
    expect(new Set(INDUSTRY_KEYS).size).toBe(68)
  })

  it.each(INDUSTRY_KEYS)(
    'industry=%s: the SERVER allows ONLY enabled capabilities and rejects every requested-only one',
    (key: IndustryKey) => {
      const profile = resolveBusinessProfile([key], key)
      // V8 (30 Nov 2026): `requestedCapabilities` is a need list, never a grant.
      const expectedAllowed = new Set(PROFILES[key].capabilities)
      const requestedOnly = new Set(
        PROFILES[key].requestedCapabilities.filter((cap) => !expectedAllowed.has(cap)),
      )

      for (const cap of CAPABILITY_KEYS) {
        const actual = profileAllowsCapability(profile, cap, {
          declared: true,
          businessTypes: [key],
          surface: 'server',
        })
        expect(actual, `${key} -> server ${cap}`).toBe(expectedAllowed.has(cap))
        if (requestedOnly.has(cap)) expect(actual, `${key} -> requested ${cap}`).toBe(false)
      }
    },
  )

  it.each(INDUSTRY_KEYS)(
    'industry=%s: the presentation surface keeps every enabled + usable requested capability',
    (key: IndustryKey) => {
      const profile = resolveBusinessProfile([key], key)
      const expectedAllowed = new Set([
        ...PROFILES[key].capabilities,
        ...PROFILES[key].requestedCapabilities.filter((cap) => isUsableCapability(cap)),
      ])

      for (const cap of CAPABILITY_KEYS) {
        const actual = profileAllowsCapability(profile, cap, {
          declared: true,
          businessTypes: [key],
          surface: 'presentation',
        })
        expect(actual, `${key} -> presentation ${cap}`).toBe(expectedAllowed.has(cap))
      }
    },
  )

  it('enforces explicit negative boundaries between unrelated trades (mechanic vs currencyExchange vs clinic vs salon)', () => {
    const mechanic = resolveBusinessProfile(['mechanic'], 'mechanic')
    expect(
      profileAllowsCapability(mechanic, 'work_queue_sla', {
        declared: true,
        businessTypes: ['mechanic'],
      }),
    ).toBe(true)
    expect(
      profileAllowsCapability(mechanic, 'warranty_claims', {
        declared: true,
        businessTypes: ['mechanic'],
      }),
    ).toBe(true)
    expect(
      profileAllowsCapability(mechanic, 'currency_exchange', {
        declared: true,
        businessTypes: ['mechanic'],
      }),
    ).toBe(false)
    expect(
      profileAllowsCapability(mechanic, 'resource_capacity', {
        declared: true,
        businessTypes: ['mechanic'],
      }),
    ).toBe(false)
    expect(
      profileAllowsCapability(mechanic, 'clinical_record', {
        declared: true,
        businessTypes: ['mechanic'],
      }),
    ).toBe(false)

    const fx = resolveBusinessProfile(['currencyExchange'], 'currencyExchange')
    expect(
      profileAllowsCapability(fx, 'currency_exchange', {
        declared: true,
        businessTypes: ['currencyExchange'],
      }),
    ).toBe(true)
    expect(
      profileAllowsCapability(fx, 'work_queue_sla', {
        declared: true,
        businessTypes: ['currencyExchange'],
      }),
    ).toBe(false)
    expect(
      profileAllowsCapability(fx, 'resource_capacity', {
        declared: true,
        businessTypes: ['currencyExchange'],
      }),
    ).toBe(false)
    expect(
      profileAllowsCapability(fx, 'recipe_bom', {
        declared: true,
        businessTypes: ['currencyExchange'],
      }),
    ).toBe(false)
  })

  it('prevents non-salon appointment industries (clinic, optician, photography) from inferring beauty salon archetypeHint', () => {
    for (const key of ['clinic', 'optician', 'photography'] as const) {
      const answers = suggestedOperatingAnswersFor([key])
      const dna = inferOperationalDna({
        tradeKey: key,
        tradeKeys: [key],
        primaryTradeKey: key,
        ...answers,
      })
      expect(dna.archetypeHint).toBe('APPOINTMENT_SERVICE')
      expect(dna.archetypeHint).not.toBe('NAIL_TECH_BEAUTY')
      expect(dna.archetypeHint).not.toBe('SALON_MULTI_STAFF')
    }

    for (const salonKey of ['barber', 'beautySalon'] as const) {
      const answers = suggestedOperatingAnswersFor([salonKey])
      const dna = inferOperationalDna({
        tradeKey: salonKey,
        tradeKeys: [salonKey],
        primaryTradeKey: salonKey,
        ...answers,
      })
      expect(['NAIL_TECH_BEAUTY', 'SALON_MULTI_STAFF']).toContain(dna.archetypeHint)
    }
  })

  it('preserves undeclared workspace backward compatibility while keeping declared retail/other restricted to core', () => {
    const empty = resolveBusinessProfile([])
    expect(profileAllowsCapability(empty, 'currency_exchange', { declared: false })).toBe(true)

    const retail = resolveBusinessProfile(['retail'], 'retail')
    expect(
      profileAllowsCapability(retail, 'currency_exchange', {
        declared: true,
        businessTypes: ['retail'],
        surface: 'server',
      }),
    ).toBe(false)
    expect(
      profileAllowsCapability(retail, 'work_queue_sla', {
        declared: true,
        businessTypes: ['retail'],
      }),
    ).toBe(false)
  })
})
