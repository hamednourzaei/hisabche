// A service's usual length as typed (owner, 5 Dec 2026): any digits, 5–1440.
// One parser for the product form, the product page and onboarding.
import { toLatinDigits } from '@hisabche/formatting'

/** Typed minutes → 5–1440, null when blank, undefined when unusable (refused, never guessed). */
export function parseSessionMinutes(raw: string): number | null | undefined {
  const digits = toLatinDigits(raw.trim())
  if (digits === '') return null
  if (!/^[0-9]+$/.test(digits)) return undefined
  const minutes = Number(digits)
  return minutes >= 5 && minutes <= 1440 ? minutes : undefined
}
