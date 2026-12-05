// The shared half of the AI sections — field styling, provider list, money.

import { apiErrorMessage } from '@hisabche/api'
import { FRACTION_DIGITS, type KnownCurrency } from '@hisabche/formatting'

import type { AdminLocale } from '@/components/admin-shell/admin-nav'
import { adminMoney, adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'

// Constants and formatters used by more than one AI section. Kept out of the
// section files so they cannot drift apart.

export const FIELD =
  'w-full rounded-lg border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-base))] px-3 py-2 text-sm text-[hsl(var(--fg-primary))] outline-none focus:border-[hsl(var(--color-primary))]'

/** The two providers the backend knows. Labels are brand names, not copy. */
export const AI_PROVIDER_OPTIONS = [
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'openai', label: 'OpenAI' },
] as const

function isKnownCurrency(code: string): code is KnownCurrency {
  return Object.prototype.hasOwnProperty.call(FRACTION_DIGITS, code)
}

/**
 * Micros → the money a person reads.
 *
 * ⚠️ `/1_000_000` is a UNIT change (a micro is one millionth of a currency
 * unit), not a conversion between currencies. The currency is the one on the
 * price row, never a default.
 */
export function moneyFromMicros(
  micros: number | null,
  currency: string | null,
  locale: AdminLocale,
): string {
  if (micros === null || !Number.isFinite(micros)) return UNKNOWN_VALUE
  const value = micros / 1_000_000
  if (!currency) return adminNumber(value, locale, 4)
  return isKnownCurrency(currency)
    ? adminMoney(value, currency, locale)
    : `${adminNumber(value, locale, 4)} ${currency}`
}

export function errorText(error: unknown, fallback: string): string {
  return apiErrorMessage(error, fallback)
}

export interface RestoreRequest {
  content: string
}
