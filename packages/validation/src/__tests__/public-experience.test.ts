import { describe, expect, it } from 'vitest'
import {
  CAPABILITY_CONTRACTS,
  INDUSTRY_KEYS,
  PUBLIC_EXPERIENCE_BY_INDUSTRY,
  ROLE_PRESETS,
  getAvailableSlots,
  zonedWallClockToUtcMs,
} from '../index'

describe('Public Experience Slot Engine', () => {
  it('respects working hours, buffers, holds, lead time, and deterministic least-loaded any-staff', () => {
    const now = new Date('2026-12-10T05:00:00Z') // 08:30 Asia/Tehran (+03:30)
    const slots = getAvailableSlots({
      page: { timezone: 'Asia/Tehran', leadTimeMin: 60, horizonDays: 14 },
      service: {
        serviceProductId: 'svc-1',
        durationMin: 30,
        bufferBeforeMin: 15,
        bufferAfterMin: 15,
        allowedStaffIds: ['staff-a', 'staff-b'],
      },
      staffEmployeeId: 'any',
      dateRange: { from: '2026-12-10', to: '2026-12-10' },
      rules: [
        { staffEmployeeId: 'staff-a', weekday: 4, startMinute: 9 * 60, endMinute: 12 * 60 },
        { staffEmployeeId: 'staff-b', weekday: 4, startMinute: 9 * 60, endMinute: 12 * 60 },
      ],
      exceptions: [
        // Holiday blocks 11:00-12:00 Tehran (07:30-08:30Z)
        {
          startAt: '2026-12-10T07:30:00Z',
          endAt: '2026-12-10T08:30:00Z',
          type: 'block',
        },
      ],
      existingBookings: [
        // staff-a booked 10:00-10:30 Tehran (06:30-07:00Z); with 15m buffers blocks 09:45-10:45
        {
          staffEmployeeId: 'staff-a',
          startTime: '2026-12-10T06:30:00Z',
          endTime: '2026-12-10T07:00:00Z',
          status: 'confirmed',
        },
        // expired hold on staff-b does NOT block
        {
          staffEmployeeId: 'staff-b',
          startTime: '2026-12-10T06:30:00Z',
          endTime: '2026-12-10T07:00:00Z',
          status: 'pending',
          holdExpiresAt: '2026-12-10T04:59:00Z',
        },
      ],
      now,
    })

    // Lead time 60m from 08:30 Tehran -> earliest start is 09:30 Tehran (06:00Z)
    expect(slots.length).toBeGreaterThan(0)
    expect(slots[0]!.startMinuteLocal).toBe(9 * 60 + 30)
    // At 09:30, staff-a has 1 booking on the day vs staff-b has 0 -> deterministic least-loaded picks staff-b
    expect(slots[0]!.staffEmployeeId).toBe('staff-b')
    // No slot starts at or after 11:00 Tehran due to block exception
    expect(slots.every((s) => s.endMinuteLocal <= 11 * 60)).toBe(true)
  })

  it('skips non-existent DST spring-forward wall-clock hours cleanly', () => {
    // America/New_York springs forward at 2026-03-08 02:00 -> 03:00
    expect(zonedWallClockToUtcMs('2026-03-08', 2 * 60 + 30, 'America/New_York')).toBeNull()
    expect(zonedWallClockToUtcMs('2026-03-08', 3 * 60 + 30, 'America/New_York')).not.toBeNull()
  })
})

describe('Public Experience 67-industry mapping & capability contracts', () => {
  it('covers every INDUSTRY_KEY with OFF-by-default states', () => {
    for (const key of INDUSTRY_KEYS) {
      const entry = PUBLIC_EXPERIENCE_BY_INDUSTRY[key]
      expect(entry, key).toBeDefined()
      expect(entry.showcaseState).not.toBe('enabled_default')
      expect(entry.bookingState).not.toBe('enabled_default')
    }
  })

  it('registers all 8 required capabilities in CAPABILITY_CONTRACTS and ROLE_PRESETS', () => {
    const required = [
      'showcase.manage',
      'bookingpage.manage',
      'publiclink.create',
      'publiclink.send',
      'booking.approve',
      'booking.view_own',
      'booking.view_all',
      'availability.manage_own',
    ] as const
    for (const cap of required) {
      expect(CAPABILITY_CONTRACTS[cap]).toBeDefined()
    }
    expect(ROLE_PRESETS.owner.defaultCapabilities).toEqual(expect.arrayContaining([...required]))
    expect(ROLE_PRESETS.cashier.defaultCapabilities).toContain('publiclink.send')
    expect(ROLE_PRESETS.cashier.defaultCapabilities).not.toContain('booking.approve')
    expect(ROLE_PRESETS.staff.defaultCapabilities).toContain('booking.view_own')
    expect(ROLE_PRESETS.staff.defaultCapabilities).not.toContain('showcase.manage')
  })
})
