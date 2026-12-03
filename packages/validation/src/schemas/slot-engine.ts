// ============================================
// packages/validation/src/schemas/slot-engine.ts
//
// Pure, deterministic, timezone- & DST-aware Slot Engine shared by server
// booking validation and frontend booking UI.
//
// Invariant: No slot is ever returned that booking creation would reject.
// ============================================

export interface SlotBookingPageConfig {
  readonly timezone: string
  readonly leadTimeMin: number
  readonly horizonDays: number
  readonly branchId?: string | null | undefined
}

export interface SlotServiceConfig {
  readonly serviceProductId: string
  readonly durationMin: number
  readonly bufferBeforeMin: number
  readonly bufferAfterMin: number
  readonly allowedStaffIds: readonly string[]
  readonly resourceId?: string | null | undefined
}

export interface SlotAvailabilityRule {
  readonly staffEmployeeId?: string | null | undefined
  readonly resourceId?: string | null | undefined
  readonly weekday: number // 0 (Sun) .. 6 (Sat)
  readonly startMinute: number // 0 .. 1439
  readonly endMinute: number // 1 .. 1440
  readonly branchId?: string | null | undefined
}

export interface SlotAvailabilityException {
  readonly staffEmployeeId?: string | null | undefined
  readonly resourceId?: string | null | undefined
  readonly branchId?: string | null | undefined
  readonly startAt: string
  readonly endAt: string
  readonly type: 'holiday' | 'block' | 'extra'
}

export interface SlotExistingBooking {
  readonly staffEmployeeId?: string | null | undefined
  readonly resourceId?: string | null | undefined
  readonly startTime: string
  readonly endTime: string
  readonly status:
    | 'scheduled'
    | 'held'
    | 'pending'
    | 'confirmed'
    | 'completed'
    | 'cancelled'
    | 'declined'
    | 'expired'
    | 'no_show'
  readonly holdExpiresAt?: string | null | undefined
}

export interface AvailableSlot {
  readonly startTime: string
  readonly endTime: string
  readonly dateLocal: string
  readonly startMinuteLocal: number
  readonly endMinuteLocal: number
  readonly staffEmployeeId: string | null
  readonly resourceId: string | null
}

interface TimeRange {
  readonly startMs: number
  readonly endMs: number
}

const ACTIVE_BOOKING_STATUSES = new Set(['scheduled', 'held', 'confirmed', 'pending'])

function getZonedParts(
  utcMs: number,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number; weekday: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  })
  const parts = fmt.formatToParts(new Date(utcMs))
  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    weekday: weekdayMap[map.weekday ?? 'Sun'] ?? 0,
  }
}

/**
 * Converts a wall-clock date + minuteOfDay in `timeZone` to UTC epoch ms.
 * Returns null if the wall-clock time falls in a non-existent DST spring-forward gap.
 */
export function zonedWallClockToUtcMs(
  dateStr: string,
  minuteOfDay: number,
  timeZone: string,
): number | null {
  const [yStr, mStr, dStr] = dateStr.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  const day = Number(dStr)
  const hour = Math.floor(minuteOfDay / 60)
  const minute = minuteOfDay % 60
  const targetUtcAsIfUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0)

  let guess = targetUtcAsIfUtc
  for (let i = 0; i < 4; i++) {
    const got = getZonedParts(guess, timeZone)
    const gotAsUtc = Date.UTC(got.year, got.month - 1, got.day, got.hour, got.minute, 0, 0)
    const diff = targetUtcAsIfUtc - gotAsUtc
    if (diff === 0) break
    guess += diff
  }

  const verify = getZonedParts(guess, timeZone)
  if (
    verify.year !== year ||
    verify.month !== month ||
    verify.day !== day ||
    verify.hour !== hour ||
    verify.minute !== minute
  ) {
    return null
  }
  return guess
}

function eachIsoDate(dateFrom: string, dateTo: string): string[] {
  const out: string[] = []
  let cur = new Date(`${dateFrom}T00:00:00Z`).getTime()
  const end = new Date(`${dateTo}T00:00:00Z`).getTime()
  if (!Number.isFinite(cur) || !Number.isFinite(end) || cur > end) return out
  let guard = 0
  while (cur <= end && guard < 366) {
    out.push(new Date(cur).toISOString().slice(0, 10))
    cur += 86_400_000
    guard++
  }
  return out
}

function weekdayOfIsoDate(dateStr: string): number {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDay()
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart
}

function isBookingActive(b: SlotExistingBooking, nowMs: number): boolean {
  if (!ACTIVE_BOOKING_STATUSES.has(b.status)) return false
  if ((b.status === 'held' || b.status === 'pending') && b.holdExpiresAt) {
    const exp = new Date(b.holdExpiresAt).getTime()
    if (Number.isFinite(exp) && exp <= nowMs) return false
  }
  return true
}

function matchesScope(
  ruleBranch: string | null | undefined,
  pageBranch: string | null | undefined,
): boolean {
  if (!pageBranch || !ruleBranch) return true
  return ruleBranch === pageBranch
}

/**
 * Pure slot generator used by both public slot lookup and booking creation validation.
 */
export function getAvailableSlots(input: {
  page: SlotBookingPageConfig
  service: SlotServiceConfig
  staffEmployeeId?: string | 'any' | null | undefined
  dateRange: { from: string; to: string }
  rules: readonly SlotAvailabilityRule[]
  exceptions: readonly SlotAvailabilityException[]
  existingBookings: readonly SlotExistingBooking[]
  now: Date
  stepMinutes?: number | undefined
}): AvailableSlot[] {
  const {
    page,
    service,
    staffEmployeeId = 'any',
    dateRange,
    rules,
    exceptions,
    existingBookings,
    now,
  } = input
  const nowMs = now.getTime()
  const minStartMs = nowMs + Math.max(0, page.leadTimeMin) * 60_000
  const maxStartMs = nowMs + Math.max(1, page.horizonDays) * 86_400_000
  const durationMs = Math.max(5, service.durationMin) * 60_000
  const bufferBeforeMs = Math.max(0, service.bufferBeforeMin) * 60_000
  const bufferAfterMs = Math.max(0, service.bufferAfterMin) * 60_000
  const stepMin = Math.max(5, input.stepMinutes ?? service.durationMin)

  const activeBookings = existingBookings
    .filter((b) => isBookingActive(b, nowMs))
    .map((b) => ({
      ...b,
      startMs: new Date(b.startTime).getTime(),
      endMs: new Date(b.endTime).getTime(),
    }))
    .filter((b) => Number.isFinite(b.startMs) && Number.isFinite(b.endMs) && b.endMs > b.startMs)

  const parsedExceptions = exceptions
    .filter((ex) => matchesScope(ex.branchId, page.branchId))
    .map((ex) => ({
      ...ex,
      startMs: new Date(ex.startAt).getTime(),
      endMs: new Date(ex.endAt).getTime(),
    }))
    .filter(
      (ex) => Number.isFinite(ex.startMs) && Number.isFinite(ex.endMs) && ex.endMs > ex.startMs,
    )

  // Determine candidate staff IDs
  const ruleStaffIds = Array.from(
    new Set(
      rules
        .filter((r) => matchesScope(r.branchId, page.branchId) && r.staffEmployeeId)
        .map((r) => r.staffEmployeeId as string),
    ),
  )

  let candidateStaff: Array<string | null>
  if (staffEmployeeId && staffEmployeeId !== 'any') {
    if (service.allowedStaffIds.length > 0 && !service.allowedStaffIds.includes(staffEmployeeId)) {
      return []
    }
    candidateStaff = [staffEmployeeId]
  } else if (service.allowedStaffIds.length > 0) {
    candidateStaff = [...service.allowedStaffIds]
  } else if (ruleStaffIds.length > 0) {
    candidateStaff = ruleStaffIds
  } else if (service.resourceId) {
    candidateStaff = [null]
  } else {
    return []
  }

  const dates = eachIsoDate(dateRange.from, dateRange.to)
  const slots: AvailableSlot[] = []

  for (const dateStr of dates) {
    const weekday = weekdayOfIsoDate(dateStr)

    // Precompute load count per staff on this local date for deterministic "any staff" selection
    const loadByStaff = new Map<string, number>()
    for (const b of activeBookings) {
      if (!b.staffEmployeeId) continue
      const local = getZonedParts(b.startMs, page.timezone)
      const localDate = `${String(local.year).padStart(4, '0')}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`
      if (localDate === dateStr) {
        loadByStaff.set(b.staffEmployeeId, (loadByStaff.get(b.staffEmployeeId) ?? 0) + 1)
      }
    }

    // Collect candidate start minutes across all matching rules + extra exceptions for this day
    const dayWindowsByStaff = new Map<string, TimeRange[]>()

    for (const staffId of candidateStaff) {
      const key = staffId ?? '__resource__'
      const windows: TimeRange[] = []

      for (const r of rules) {
        if (!matchesScope(r.branchId, page.branchId)) continue
        if (r.weekday !== weekday) continue
        if (staffId !== null && r.staffEmployeeId !== staffId) continue
        if (staffId === null && service.resourceId && r.resourceId !== service.resourceId) continue

        const startMs = zonedWallClockToUtcMs(dateStr, r.startMinute, page.timezone)
        const endMs =
          r.endMinute === 1440
            ? (() => {
                const nextDay = new Date(`${dateStr}T00:00:00Z`)
                nextDay.setUTCDate(nextDay.getUTCDate() + 1)
                return zonedWallClockToUtcMs(nextDay.toISOString().slice(0, 10), 0, page.timezone)
              })()
            : zonedWallClockToUtcMs(dateStr, r.endMinute, page.timezone)

        if (startMs !== null && endMs !== null && endMs > startMs) {
          windows.push({ startMs, endMs })
        }
      }

      for (const ex of parsedExceptions) {
        if (ex.type !== 'extra') continue
        if (ex.staffEmployeeId && staffId && ex.staffEmployeeId !== staffId) continue
        if (ex.resourceId && service.resourceId && ex.resourceId !== service.resourceId) continue
        const dayStart = zonedWallClockToUtcMs(dateStr, 0, page.timezone)
        if (dayStart === null) continue
        const dayEnd = dayStart + 86_400_000
        if (rangesOverlap(ex.startMs, ex.endMs, dayStart, dayEnd)) {
          windows.push({
            startMs: Math.max(ex.startMs, dayStart),
            endMs: Math.min(ex.endMs, dayEnd),
          })
        }
      }

      if (windows.length > 0) dayWindowsByStaff.set(key, windows)
    }

    // Evaluate each step minute on this local day
    const seenStartMs = new Set<number>()
    for (let startMin = 0; startMin + service.durationMin <= 1440; startMin += stepMin) {
      const slotStartMs = zonedWallClockToUtcMs(dateStr, startMin, page.timezone)
      if (slotStartMs === null) continue
      const slotEndMs = slotStartMs + durationMs

      if (slotStartMs < minStartMs || slotStartMs > maxStartMs) continue
      if (seenStartMs.has(slotStartMs)) continue

      const bufferedStart = slotStartMs - bufferBeforeMs
      const bufferedEnd = slotEndMs + bufferAfterMs

      // Find all eligible staff free at [slotStartMs, slotEndMs]
      const freeStaff: Array<string | null> = []
      for (const staffId of candidateStaff) {
        const key = staffId ?? '__resource__'
        const windows = dayWindowsByStaff.get(key)
        if (!windows || !windows.some((w) => slotStartMs >= w.startMs && slotEndMs <= w.endMs)) {
          continue
        }

        const blockedByException = parsedExceptions.some(
          (ex) =>
            (ex.type === 'holiday' || ex.type === 'block') &&
            (!ex.staffEmployeeId || ex.staffEmployeeId === staffId) &&
            (!ex.resourceId || ex.resourceId === service.resourceId) &&
            rangesOverlap(bufferedStart, bufferedEnd, ex.startMs, ex.endMs),
        )
        if (blockedByException) continue

        const staffConflict =
          staffId !== null &&
          activeBookings.some(
            (b) =>
              b.staffEmployeeId === staffId &&
              rangesOverlap(bufferedStart, bufferedEnd, b.startMs, b.endMs),
          )
        if (staffConflict) continue

        const resourceConflict =
          service.resourceId != null &&
          activeBookings.some(
            (b) =>
              b.resourceId === service.resourceId &&
              rangesOverlap(bufferedStart, bufferedEnd, b.startMs, b.endMs),
          )
        if (resourceConflict) continue

        freeStaff.push(staffId)
      }

      if (freeStaff.length === 0) continue

      // Deterministic least-loaded staff selection when 'any'
      freeStaff.sort((a, b) => {
        const la = a ? (loadByStaff.get(a) ?? 0) : 0
        const lb = b ? (loadByStaff.get(b) ?? 0) : 0
        if (la !== lb) return la - lb
        return (a ?? '').localeCompare(b ?? '')
      })

      seenStartMs.add(slotStartMs)
      slots.push({
        startTime: new Date(slotStartMs).toISOString(),
        endTime: new Date(slotEndMs).toISOString(),
        dateLocal: dateStr,
        startMinuteLocal: startMin,
        endMinuteLocal: startMin + service.durationMin,
        staffEmployeeId: freeStaff[0] ?? null,
        resourceId: service.resourceId ?? null,
      })
    }
  }

  return slots
}
