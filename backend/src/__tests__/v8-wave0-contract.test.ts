// ============================================
// backend/src/__tests__/v8-wave0-contract.test.ts
//
// Wave 0 exit gate: the canonical registries are exactly the counts V8 claims,
// and the deterministic test matrix is internally consistent. No database is
// required, so this test is the baseline every later wave builds on.
// ============================================

import { describe, expect, it } from 'vitest'

import {
  V8_CURRENCY_BOUNDARIES,
  V8_JALALI_BOUNDARIES,
  V8_PRECISION_EDGES,
  V8_REGISTRY,
  V8_REGISTRY_COUNTS,
  V8_ROLES,
  V8_TENANTS,
  registryDigits,
} from './helpers/v8-test-matrix'

describe('V8 Wave 0 — canonical registry baseline', () => {
  it('has exactly 67 unique industries', () => {
    expect(V8_REGISTRY.industries).toHaveLength(V8_REGISTRY_COUNTS.industries)
    expect(new Set(V8_REGISTRY.industries).size).toBe(V8_REGISTRY_COUNTS.industries)
  })

  it('has exactly 11 operators and maps every industry to one', () => {
    expect(V8_REGISTRY.operators).toHaveLength(V8_REGISTRY_COUNTS.operators)
    expect(new Set(V8_REGISTRY.operators).size).toBe(V8_REGISTRY_COUNTS.operators)
    for (const industry of V8_REGISTRY.industries) {
      expect(V8_REGISTRY.operators).toContain(V8_REGISTRY.operatorByIndustry[industry])
      expect(V8_REGISTRY.profiles[industry]).toBeDefined()
    }
  })

  it('has exactly 7 technical feature packs', () => {
    expect(V8_REGISTRY.packs).toHaveLength(V8_REGISTRY_COUNTS.packs)
    expect(new Set(V8_REGISTRY.packs).size).toBe(V8_REGISTRY_COUNTS.packs)
  })

  it('does not carry invented industry keys the prompt must map onto canonical trades', () => {
    const keys = new Set<string>(V8_REGISTRY.industries)
    for (const invented of ['goldSeller', 'ironSeller', 'hotel', 'freight']) {
      expect(keys.has(invented), `${invented} must not be a canonical INDUSTRY_KEYS entry`).toBe(
        false,
      )
    }
  })
})

describe('V8 Wave 0 — deterministic synthetic matrix', () => {
  it('keeps the two tenants distinct', () => {
    expect(V8_TENANTS.primary).not.toBe(V8_TENANTS.isolation)
  })

  it('defines the five roles with the expected permission boundary', () => {
    expect(V8_ROLES.map((role) => role.key)).toEqual([
      'owner',
      'cashier',
      'practitioner',
      'pharmacist',
      'technician',
    ])
    const cashier = V8_ROLES.find((role) => role.key === 'cashier')
    expect(cashier?.permissions).toEqual(['invoice.read', 'invoice.create'])
    expect(cashier?.permissions.every((code) => code.startsWith('invoice.'))).toBe(true)
    const practitioner = V8_ROLES.find((role) => role.key === 'practitioner')
    expect(practitioner?.permissions.every((code) => code.startsWith('clinical.'))).toBe(true)
  })

  it('matches the ISO 4217 digits the formatting registry reports', () => {
    for (const boundary of V8_CURRENCY_BOUNDARIES) {
      expect(registryDigits(boundary.currency)).toBe(boundary.digits)
    }
    expect(V8_CURRENCY_BOUNDARIES.map((entry) => entry.digits)).toEqual([0, 0, 0, 2, 3])
  })

  it('keeps sub-unit precision edges exact', () => {
    expect(V8_PRECISION_EDGES).toEqual([
      { label: 'gold 1 mg', unit: 'mg', value: 1 },
      { label: 'fabric 0.25 m', unit: 'm', value: 0.25 },
      { label: 'last stock qty 1', unit: 'unit', value: 1 },
    ])
  })

  it('carries the Jalali leap boundary and the Tehran midnight offset', () => {
    const leap = V8_JALALI_BOUNDARIES.find((entry) => entry.leapDayExists)
    expect(leap?.jalali).toBe('1403-12-30')
    expect(leap?.gregorian).toBe('2025-03-20')
    for (const entry of V8_JALALI_BOUNDARIES) {
      expect(entry.tehranMidnightUtc.endsWith('T20:30:00.000Z')).toBe(true)
    }
    expect(V8_JALALI_BOUNDARIES.map((entry) => entry.jalali)).toEqual([
      '1403-12-29',
      '1403-12-30',
      '1404-12-29',
    ])
  })
})
