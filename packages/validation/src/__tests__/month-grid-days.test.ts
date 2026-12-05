// The month grid is drawn in the person's calendar (owner, 5 Dec 2026).
import { describe, expect, it } from 'vitest'

import { calendarDay, calendarForLanguage, monthGridDays } from '../schemas/calendar-day'

describe('monthGridDays', () => {
  it('a Dari/Persian month is a solar Hijri month: 19 Dey sits inside Dey', () => {
    // 2027-01-09 is 19 Dey 1405.
    expect(calendarDay('2027-01-09', 'persian')).toEqual({ year: 1405, month: 10, day: 19 })
    const grid = monthGridDays('2027-01-09', 'persian')
    expect(grid.month).toBe(10)
    expect(grid.from).toBe('2026-12-22') // 1 Dey
    const cell = grid.cells.find((c) => c.iso === '2027-01-09')
    expect(cell).toEqual({ iso: '2027-01-09', day: 19, inMonth: true })
    expect(grid.cells.filter((c) => c.inMonth)).toHaveLength(30)
  })

  it('is 6×7, starts on a Saturday, and keeps neighbouring days outside the month', () => {
    const grid = monthGridDays('2027-01-09', 'persian')
    expect(grid.cells).toHaveLength(42)
    expect(new Date(`${grid.cells[0]!.iso}T00:00:00Z`).getUTCDay()).toBe(6)
    expect(grid.cells[0]!.inMonth).toBe(grid.cells[0]!.iso === grid.from)
  })

  it('an English UI keeps Gregorian months', () => {
    expect(calendarForLanguage('en')).toBe('gregory')
    expect(calendarForLanguage('fa')).toBe('persian')
    expect(calendarForLanguage('af')).toBe('persian')
    const grid = monthGridDays('2027-01-09', 'gregory')
    expect(grid.from).toBe('2027-01-01')
    expect(grid.cells.filter((c) => c.inMonth)).toHaveLength(31)
  })
})
