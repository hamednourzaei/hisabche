// ============================================
// packages/validation/src/__tests__/showcase-isolation-67.test.ts
//
// Phase 1: Cross-industry isolation tests for all 67 ShowcaseProfile entries.
// ============================================

import { describe, expect, it } from 'vitest'
import { INDUSTRY_KEYS, type IndustryKey } from '../schemas/industry-profiles'
import {
  SHOWCASE_PROFILES,
  getShowcaseProfile,
  isShowcaseItemTypeAllowed,
  isShowcaseLayoutAllowed,
} from '../schemas/showcase-profiles'

describe('Phase 1 — Showcase Profiles Isolation across all 67 industries', () => {
  it('defines a ShowcaseProfile for every registered INDUSTRY_KEYS entry (68 total)', () => {
    expect(INDUSTRY_KEYS).toHaveLength(68)
    for (const key of INDUSTRY_KEYS) {
      const profile = getShowcaseProfile(key)
      expect(profile.key).toBe(key)
      expect(profile.allowedLayouts.length).toBeGreaterThan(0)
      expect(profile.itemDisplayFields.length).toBeGreaterThan(0)
      expect(profile.forbiddenItemTypes.length).toBeGreaterThan(0)
    }
    expect(Object.keys(SHOWCASE_PROFILES).sort()).toEqual([...INDUSTRY_KEYS].sort())
  })

  it.each(INDUSTRY_KEYS)(
    '%s enforces layout isolation and forbidden item types',
    (key: IndustryKey) => {
      const profile = getShowcaseProfile(key)

      // No industry may expose cost_price or margin
      expect(isShowcaseItemTypeAllowed(key, 'cost_price')).toBe(false)
      expect(isShowcaseItemTypeAllowed(key, 'margin')).toBe(false)

      // Sensitivity class invariants
      if (profile.sensitivityClass === 'phi_restricted') {
        expect(profile.sensitiveDataRules.hideStock).toBe(true)
        expect(isShowcaseLayoutAllowed(key, 'menu')).toBe(false)
        expect(
          isShowcaseItemTypeAllowed(key, 'prescription_drug') &&
            isShowcaseItemTypeAllowed(key, 'patient_phi'),
        ).toBe(false)
      }

      if (profile.sensitivityClass === 'kyc_restricted') {
        expect(profile.sensitiveDataRules.hidePrices).toBe(true)
        expect(profile.sensitiveDataRules.hideStock).toBe(true)
        expect(profile.sensitiveDataRules.requireAuth).toBe(true)
        expect(isShowcaseLayoutAllowed(key, 'menu')).toBe(false)
        expect(isShowcaseLayoutAllowed(key, 'grid')).toBe(false)
        expect(isShowcaseItemTypeAllowed(key, 'fx_trade_book')).toBe(false)
      }

      if (profile.sensitivityClass === 'dual_unit') {
        expect(profile.itemDisplayFields).toContain('weightGrams')
        expect(profile.itemDisplayFields).toContain('makingCharge')
        expect(isShowcaseLayoutAllowed(key, 'menu')).toBe(false)
        expect(isShowcaseItemTypeAllowed(key, 'gold_margin')).toBe(false)
      }

      if (profile.sensitivityClass === 'pii_restricted') {
        expect(profile.sensitiveDataRules.hideStock).toBe(true)
        expect(isShowcaseLayoutAllowed(key, 'menu')).toBe(false)
      }
    },
  )

  it('enforces specific sensitive-industry boundaries (pharmacy, clinic, currencyExchange, restaurant, transport, education, realEstate)', () => {
    expect(isShowcaseItemTypeAllowed('pharmacy', 'prescription_drug')).toBe(false)
    expect(isShowcaseItemTypeAllowed('pharmacy', 'batch_number')).toBe(false)
    expect(isShowcaseItemTypeAllowed('clinic', 'clinical_record')).toBe(false)
    expect(isShowcaseItemTypeAllowed('currencyExchange', 'confidential_rate')).toBe(false)
    expect(isShowcaseItemTypeAllowed('restaurant', 'kitchen_internal')).toBe(false)
    expect(isShowcaseItemTypeAllowed('transport', 'driver_pii')).toBe(false)
    expect(isShowcaseItemTypeAllowed('education', 'student_record')).toBe(false)
    expect(isShowcaseItemTypeAllowed('realEstate', 'owner_financials')).toBe(false)
  })
})
