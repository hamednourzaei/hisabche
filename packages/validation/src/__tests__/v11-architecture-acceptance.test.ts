// ============================================
// packages/validation/src/__tests__/v11-architecture-acceptance.test.ts
//
// Acceptance suite for Master Execution Prompt v11.0 & Target-State 67 Spec:
// - 67 Industry Packs (10x67 ERP & Engagement matrices + negative isolation)
// - Layered Capability Resolution (12 cores + 15 flags + Country Pack)
// - C10 Public Engagement privacy-by-default & token expiry/revocation
// - RBAC Role Presets & Sensitive Data Classes
// - Offline-to-Online Residency Lifecycle & Per-Aggregate Quarantine
// - 8-Section Navigation & Role Homes
// ============================================

import { describe, expect, it } from 'vitest'
import {
  CAPABILITY_CONTRACTS,
  CORE_IDS,
  DEFAULT_ENGAGEMENT_SETTINGS,
  FEATURE_FLAG_KEYS,
  INDUSTRY_KEYS,
  INDUSTRY_PACKS,
  ROLE_PRESETS,
  SENSITIVE_DATA_POLICIES,
  evaluateAggregateQuarantine,
  evaluateVisibility,
  isEngagementFeatureEnabled,
  isPublicTokenValid,
  planCapabilityChange,
  projectPublicApprovalPayload,
  projectPublicInquiryPrice,
  resolveCountryPack,
  resolveLayeredCapabilities,
  searchIndustryPacks,
  transitionCloudToHydrating,
  transitionDeviceToReturning,
  transitionHydratingToDevice,
  transitionReturningToCloud,
} from '../index'

describe('v11 Architecture & 67-Industry Acceptance', () => {
  it('registers all 12 cores, 15 feature flags, and 67 industry packs with 10x67 matrices', () => {
    expect(CORE_IDS).toHaveLength(12)
    expect(FEATURE_FLAG_KEYS).toHaveLength(15)
    expect(INDUSTRY_KEYS).toHaveLength(67)

    let erpCells = 0
    let engagementCells = 0
    for (const key of INDUSTRY_KEYS) {
      const pack = INDUSTRY_PACKS[key]
      expect(pack).toBeDefined()
      expect(pack.synonyms_fa.length).toBeGreaterThan(0)
      expect(pack.synonyms_af.length).toBeGreaterThan(0)
      expect(pack.synonyms_en.length).toBeGreaterThan(0)
      expect(pack.first_win_checklist.length).toBe(3)

      const erpEntries = Object.values(pack.erp_engines)
      expect(erpEntries).toHaveLength(10)
      erpCells += erpEntries.length

      const engEntries = Object.values(pack.engagement_engines)
      expect(engEntries).toHaveLength(10)
      for (const state of engEntries) {
        expect(['AVAILABLE_OFF_BY_DEFAULT', 'NOT_APPLICABLE']).toContain(state)
      }
      engagementCells += engEntries.length
    }

    expect(erpCells).toBe(670)
    expect(engagementCells).toBe(670)
  })

  it('enforces negative industry isolation (irrelevant capabilities excluded)', () => {
    expect(INDUSTRY_PACKS.pharmacy.capability_exclusions).toContain('table_service')
    expect(INDUSTRY_PACKS.pharmacy.capability_exclusions).toContain('gold_purity')
    expect(INDUSTRY_PACKS.mechanic.capability_exclusions).toContain('pharmacy_prescription')
    expect(INDUSTRY_PACKS.mechanic.capability_exclusions).toContain('clinical_record')
    expect(INDUSTRY_PACKS.grocery.capability_exclusions).toContain('clinical_record')

    expect(searchIndustryPacks('زرگری').some((p) => p.industry_key === 'jewellery')).toBe(true)
    expect(searchIndustryPacks('مستری').some((p) => p.industry_key === 'mechanic')).toBe(true)
    expect(searchIndustryPacks('دواخانه').some((p) => p.industry_key === 'pharmacy')).toBe(true)
  })

  it('resolves layered capabilities, visibility, archive-on-disable, and generic unknown country pack', () => {
    const unknownCountry = resolveCountryPack('ZZ')
    expect(unknownCountry.code).toBe('GENERIC')
    expect(unknownCountry.taxEnabled).toBe(false)

    const resolved = resolveLayeredCapabilities({
      packDefaults: INDUSTRY_PACKS.jewellery.capability_defaults,
      packExclusions: INDUSTRY_PACKS.jewellery.capability_exclusions,
      ownerOverrides: { enable: ['gold_purity'] },
      countryCode: 'AF',
    })
    expect(resolved.countryPack.code).toBe('AF')
    expect(resolved.enabledCapabilities).toContain('gold_purity')

    const visibleOk = evaluateVisibility({
      capabilityResolved: true,
      roleAllows: true,
      entitlementAllows: true,
      ownerConfigAllows: true,
      recordStateAllows: true,
      platformSupports: true,
      countryPackAllows: true,
    })
    expect(visibleOk).toBe(true)

    const hiddenByRole = evaluateVisibility({
      capabilityResolved: true,
      roleAllows: false,
      entitlementAllows: true,
      ownerConfigAllows: true,
      recordStateAllows: true,
      platformSupports: true,
      countryPackAllows: true,
    })
    expect(hiddenByRole).toBe(false)

    const disablePlan = planCapabilityChange({
      target: 'gold_purity',
      enable: false,
      currentEnabled: ['gold_purity'],
      hasExistingData: true,
    })
    expect(disablePlan.action).toBe('ARCHIVE')
    expect(disablePlan.preserveExistingData).toBe(true)
  })

  it('keeps all C10 engagement features OFF by default and strips internal fields from public projections', () => {
    expect(isEngagementFeatureEnabled(DEFAULT_ENGAGEMENT_SETTINGS, 'instantInquiry')).toBe(false)
    expect(isEngagementFeatureEnabled(DEFAULT_ENGAGEMENT_SETTINGS, 'visualApproval')).toBe(false)
    expect(isEngagementFeatureEnabled(DEFAULT_ENGAGEMENT_SETTINGS, 'livePulse')).toBe(false)

    const now = Date.parse('2026-12-02T10:00:00Z')
    expect(isPublicTokenValid({ expiresAt: '2026-12-03T10:00:00Z', revokedAt: null }, now)).toBe(
      true,
    )
    expect(isPublicTokenValid({ expiresAt: '2026-12-01T10:00:00Z', revokedAt: null }, now)).toBe(
      false,
    )
    expect(
      isPublicTokenValid(
        { expiresAt: '2026-12-03T10:00:00Z', revokedAt: '2026-12-02T09:00:00Z' },
        now,
      ),
    ).toBe(false)

    const projected = projectPublicApprovalPayload({
      id: 'apr-1',
      title: 'Bumper Repair',
      status: 'PENDING',
      mediaUrls: ['https://cdn.example.com/1.jpg'],
      customerPriceMinor: 50000,
      purchasePriceMinor: 20000,
      costPriceMinor: 25000,
      marginMinor: 25000,
      internalNotes: 'VIP discount floor',
      staffOnlyAttachments: ['internal-cost.pdf'],
    })
    expect(projected).not.toHaveProperty('purchasePriceMinor')
    expect(projected).not.toHaveProperty('costPriceMinor')
    expect(projected).not.toHaveProperty('marginMinor')
    expect(projected).not.toHaveProperty('internalNotes')
    expect(projected.customerPriceMinor).toBeNull()

    const hiddenPrice = projectPublicInquiryPrice(DEFAULT_ENGAGEMENT_SETTINGS, 10000, 9000, 11000)
    expect(hiddenPrice.visible).toBe(false)
    expect(hiddenPrice.exactMinor).toBeNull()
  })

  it('enforces RBAC role presets and sensitive data default-deny', () => {
    expect(ROLE_PRESETS.cashier.deniedSensitiveClasses).toContain('clinical')
    expect(ROLE_PRESETS.cashier.deniedSensitiveClasses).toContain('payroll')
    expect(SENSITIVE_DATA_POLICIES.currency_exchange.offlineMode).toBe('ONLINE_ONLY')
    expect(SENSITIVE_DATA_POLICIES.clinical.defaultDeny).toBe(true)
    expect(CAPABILITY_CONTRACTS['ledger.reverse'].offlinePolicy).toBe('online_only')
  })

  it('enforces CLOUD -> HYDRATING_TO_DEVICE -> DEVICE -> RETURNING_TO_CLOUD -> CLOUD and per-aggregate quarantine', () => {
    const s1 = transitionCloudToHydrating('CLOUD', {
      ownerPermission: true,
      deviceTrusted: true,
      entitlementValid: true,
      storageVerified: true,
      recoverableBackupCreated: true,
    })
    expect(s1).toEqual({ allowed: true, nextState: 'HYDRATING_TO_DEVICE' })

    const s2 = transitionHydratingToDevice('HYDRATING_TO_DEVICE', {
      snapshotHashVerified: true,
      requiredDataVerified: true,
      pendingLocalOpsPreserved: true,
    })
    expect(s2).toEqual({ allowed: true, nextState: 'DEVICE' })

    const s3 = transitionDeviceToReturning('DEVICE', {
      ownerPermission: true,
      localBackupCreated: true,
      localIntegrityVerified: true,
      pendingOutboxValidated: true,
    })
    expect(s3).toEqual({ allowed: true, nextState: 'RETURNING_TO_CLOUD' })

    const blockedReturn = transitionReturningToCloud('RETURNING_TO_CLOUD', {
      snapshotHashVerified: true,
      dryRunSucceeded: true,
      unresolvedConflictsCount: 1,
      financialInvariantsReconciled: true,
    })
    expect(blockedReturn).toEqual({ allowed: false, reason: 'UNRESOLVED_CONFLICTS_REMAIN' })

    const s4 = transitionReturningToCloud('RETURNING_TO_CLOUD', {
      snapshotHashVerified: true,
      dryRunSucceeded: true,
      unresolvedConflictsCount: 0,
      financialInvariantsReconciled: true,
    })
    expect(s4).toEqual({ allowed: true, nextState: 'CLOUD' })

    const q = evaluateAggregateQuarantine('invoice:inv-99', 1, true)
    expect(q.quarantined).toBe(true)
    expect(q.blockUnrelatedAggregates).toBe(false)
  })
})
