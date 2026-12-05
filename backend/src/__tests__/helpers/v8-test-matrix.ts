// ============================================
// backend/src/__tests__/helpers/v8-test-matrix.ts
//
// Deterministic synthetic test data contract for the V8 waves (0–6).
//
// One place defines the tenants, roles and boundary values every later wave
// reuses, so a security, accounting or offline test cannot silently drift to a
// different fixture. Nothing here touches a database: it is pure data plus the
// registry counts it is checked against.
// ============================================

import { FRACTION_DIGITS, type KnownCurrency } from '@hisabche/formatting'
import {
  INDUSTRY_KEYS,
  INDUSTRY_OPERATOR,
  OPERATOR_KEYS,
  PACK_IDS,
  PROFILES,
} from '@hisabche/validation'

/** Two workspaces: the one under test and the one used to prove isolation. */
export const V8_TENANTS = {
  primary: 'WS_A',
  isolation: 'WS_B',
} as const

export type V8Tenant = (typeof V8_TENANTS)[keyof typeof V8_TENANTS]

/**
 * The five roles the security tests exercise. Permissions are the canonical
 * permission codes the backend's `requireCapability` checks — a cashier keeps
 * billing and must never reach clinical records.
 */
export const V8_ROLES = [
  { key: 'owner', permissions: ['*'] },
  { key: 'cashier', permissions: ['invoice.read', 'invoice.create'] },
  { key: 'practitioner', permissions: ['clinical.read', 'clinical.write'] },
  {
    key: 'pharmacist',
    permissions: ['pharmacy.prescription.write', 'pharmacy.dispense'],
  },
  { key: 'technician', permissions: ['repair.read', 'repair.write'] },
] as const

export type V8RoleKey = (typeof V8_ROLES)[number]['key']

/**
 * ISO 4217 precision boundaries. Only codes the formatting registry actually
 * carries are listed; `IQD` is the registry's three-decimal currency (the
 * metals are grams, not money).
 */
export const V8_CURRENCY_BOUNDARIES: readonly {
  readonly currency: KnownCurrency
  readonly digits: 0 | 2 | 3
  readonly sampleMinorUnits: number
}[] = [
  { currency: 'AFN', digits: 0, sampleMinorUnits: 1234 },
  { currency: 'IRT', digits: 0, sampleMinorUnits: 50_000 },
  { currency: 'IRR', digits: 0, sampleMinorUnits: 500_000 },
  { currency: 'USD', digits: 2, sampleMinorUnits: 123_456 },
  { currency: 'IQD', digits: 3, sampleMinorUnits: 1_234_567 },
]

/** Precision edges a quantity subledger must keep exact. */
export const V8_PRECISION_EDGES = [
  { label: 'gold 1 mg', unit: 'mg', value: 1 },
  { label: 'fabric 0.25 m', unit: 'm', value: 0.25 },
  { label: 'last stock qty 1', unit: 'unit', value: 1 },
] as const

/**
 * Jalali/UTC boundaries. 1403 is a leap year (Esfand 30 exists); 1404 is not
 * (Esfand 29 is the last day). Tehran midnight is 20:30 UTC on the prior day.
 */
export const V8_JALALI_BOUNDARIES = [
  {
    label: 'esfand-29-1403',
    jalali: '1403-12-29',
    gregorian: '2025-03-19',
    tehranMidnightUtc: '2025-03-18T20:30:00.000Z',
    leapDayExists: false,
  },
  {
    label: 'esfand-30-1403-leap',
    jalali: '1403-12-30',
    gregorian: '2025-03-20',
    tehranMidnightUtc: '2025-03-19T20:30:00.000Z',
    leapDayExists: true,
  },
  {
    label: 'esfand-29-1404-non-leap',
    jalali: '1404-12-29',
    gregorian: '2026-03-20',
    tehranMidnightUtc: '2026-03-19T20:30:00.000Z',
    leapDayExists: false,
  },
] as const

/** Registry counts asserted by the Wave 0 contract test. */
export const V8_REGISTRY_COUNTS = {
  // 68 since the owner added the `translation` trade (5 Dec 2026).
  industries: 68,
  operators: 11,
  packs: 7,
} as const

export const V8_REGISTRY = {
  industries: INDUSTRY_KEYS,
  operators: OPERATOR_KEYS,
  packs: PACK_IDS,
  operatorByIndustry: INDUSTRY_OPERATOR,
  profiles: PROFILES,
} as const

/** The ISO 4217 digits the formatting registry reports for a boundary currency. */
export function registryDigits(currency: KnownCurrency): 0 | 2 | 3 {
  return FRACTION_DIGITS[currency]
}
