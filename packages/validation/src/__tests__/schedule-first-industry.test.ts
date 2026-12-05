// A timetable trade opens its dashboard on the calendar and reads income, not
// sales (owner, 5 Dec 2026). The rule is derived from the operator, so this
// guard pins the derivation — not a hand-kept list.

import { describe, expect, it } from 'vitest'

import {
  INDUSTRY_KEYS,
  INDUSTRY_OPERATOR,
  isScheduleFirstIndustry,
} from '../schemas/industry-profiles'

describe('isScheduleFirstIndustry', () => {
  it('is true exactly for booking-service trades', () => {
    for (const key of INDUSTRY_KEYS) {
      expect(isScheduleFirstIndustry(key)).toBe(INDUSTRY_OPERATOR[key] === 'booking_services')
    }
  })

  it('covers the teacher trade and leaves shops on the sales chart', () => {
    expect(isScheduleFirstIndustry('education')).toBe(true)
    expect(isScheduleFirstIndustry('beautySalon')).toBe(true)
    expect(isScheduleFirstIndustry('retail')).toBe(false)
    expect(isScheduleFirstIndustry('pharmacy')).toBe(false)
  })

  it('is false when no primary trade is known', () => {
    expect(isScheduleFirstIndustry(null)).toBe(false)
    expect(isScheduleFirstIndustry(undefined)).toBe(false)
  })
})
