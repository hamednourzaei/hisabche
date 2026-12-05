// ============================================
// backend/src/utils/local-day.ts
//
// Where «today» starts — in the place the business is, not on the server.
//
// The zone/day machinery now lives in @hisabche/validation (business-day.ts)
// so the server and the device's local engine share ONE formula and a price
// window cannot open on different days online vs offline. This module
// re-exports it for the backend's existing import paths, and keeps the
// document-day rule that is specific to how the app sends a dated document.
// ============================================

import { businessDayOf } from '@hisabche/validation'

export {
  DEFAULT_BUSINESS_TIME_ZONE,
  businessDayOf,
  resolveTimeZone,
  startOfLocalDayISO,
} from '@hisabche/validation'

/** A calendar day as written: `YYYY-MM-DD`, or that day at UTC midnight (how the app sends it). */
const CALENDAR_DAY = /^(\d{4}-\d{2}-\d{2})(?:T00:00(?::00(?:\.0+)?)?(?:Z|\+00:00))?$/

/**
 * The calendar day a document is dated, in the business's own zone.
 *
 * ⚠️ `date.slice(0, 10)` is the UTC day. The invoice builder used to send the chosen day as
 * LOCAL midnight (`new Date('YYYY-MM-DDT00:00:00').toISOString()`), which in Kabul is 19:30Z
 * the day BEFORE — so every invoice dated from the picker was posted to the previous day in
 * the ledger, and a sale between midnight and 04:30 landed on yesterday (browser journeys,
 * 14 Nov 2026). A calendar day is kept as written; any other instant is read in `timeZone`.
 * Guard: document-day.test.ts
 */
export function documentDayOf(value: string | null | undefined, timeZone?: string | null): string {
  const text = String(value ?? '').trim()
  if (!text) return businessDayOf(new Date(), timeZone)
  const day = CALENDAR_DAY.exec(text)
  if (day?.[1]) return day[1]
  const instant = new Date(text)
  return Number.isNaN(instant.getTime()) ? text.slice(0, 10) : businessDayOf(instant, timeZone)
}
