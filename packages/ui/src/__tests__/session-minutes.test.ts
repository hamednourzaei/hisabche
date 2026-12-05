// One parser for typed session lengths (product form, product page, onboarding).
import { describe, expect, it } from 'vitest'

import { parseSessionMinutes } from '../lib/session-minutes'

describe('parseSessionMinutes', () => {
  it('reads Latin and Persian digits', () => {
    expect(parseSessionMinutes('60')).toBe(60)
    expect(parseSessionMinutes(String.fromCharCode(0x06f9, 0x06f0))).toBe(90)
  })

  it('blank is «not stated»; junk and out-of-range are refused, never guessed', () => {
    expect(parseSessionMinutes('  ')).toBeNull()
    expect(parseSessionMinutes('1h')).toBeUndefined()
    expect(parseSessionMinutes('4')).toBeUndefined()
    expect(parseSessionMinutes('1441')).toBeUndefined()
  })
})
