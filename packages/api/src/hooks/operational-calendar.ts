// ============================================
// packages/api/src/hooks/operational-calendar.ts
//
// Wave C — the operational calendar (core C5).
//
//   GET    /operational-events?from=&to=&types=&branchId=
//   POST   /operational-events
//   PATCH  /operational-events/:id
//   POST   /operational-events/:id/reschedule
//   POST   /operational-events/:id/cancel
//   DELETE /operational-events/:id
//
// One hook per endpoint. The list is one request: the server merges the
// appointments and deliveries it owns, so the screen does not fan out and
// cannot show half a calendar.
// ============================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type {
  CalendarItem,
  CalendarItemKind,
  CreateOperationalEventInput,
  OperationalEventStatus,
  OperationalEventType,
  RescheduleOperationalEventInput,
  UpdateOperationalEventInput,
} from '@hisabche/validation'

import apiClient from '../lib/client'
import { CALENDAR_QUERY_ROOT } from './calendar-query-key'
import { universalCoreKeys } from './universal-core'
import { useAuthReady } from './useAuthReady'

export interface OperationalEvent {
  id: string
  branchId: string | null
  eventType: OperationalEventType
  title: string
  startsAt: string
  endsAt: string
  allDay: boolean
  status: OperationalEventStatus
  assigneeUserId: string | null
  location: string | null
  notes: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface CalendarResult {
  items: CalendarItem[]
  truncated: boolean
}

export interface CalendarWindow {
  from: string
  to: string
  types?: CalendarItemKind[]
  branchId?: string
}

export const calendarKeys = {
  all: CALENDAR_QUERY_ROOT,
  window: (window: CalendarWindow) => [...calendarKeys.all, window] as const,
}

export function useOperationalCalendar(window: CalendarWindow, requested = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: calendarKeys.window(window),
    queryFn: async () => {
      const params = new URLSearchParams({ from: window.from, to: window.to })
      if (window.types && window.types.length > 0) params.set('types', window.types.join(','))
      if (window.branchId) params.set('branchId', window.branchId)
      return (await apiClient.get<CalendarResult>('/operational-events', { params })).data
    },
    enabled: ready && requested && !!window.from && !!window.to,
    staleTime: 30_000,
  })
}

export function useCreateOperationalEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateOperationalEventInput) =>
      (await apiClient.post<OperationalEvent>('/operational-events', input)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  })
}

export function useUpdateOperationalEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string } & UpdateOperationalEventInput) => {
      const { id, ...body } = input
      return (await apiClient.patch<OperationalEvent>(`/operational-events/${id}`, body)).data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  })
}

export function useRescheduleOperationalEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string } & RescheduleOperationalEventInput) =>
      (
        await apiClient.post<OperationalEvent>(`/operational-events/${input.id}/reschedule`, {
          startsAt: input.startsAt,
          endsAt: input.endsAt,
        })
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  })
}

export function useCancelOperationalEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post<OperationalEvent>(`/operational-events/${id}/cancel`, {})).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  })
}

export function useArchiveOperationalEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/operational-events/${id}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  })
}

// ─── Bookings on the calendar (owner, 5 Dec 2026) ─────────────────────────
// A class or session is an appointment. These change it where it is shown;
// the server owns the state machine and the clash rule (409 = refused).

export function useSetAppointmentStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      status: 'confirmed' | 'completed' | 'cancelled' | 'no_show'
    }) =>
      (
        await apiClient.patch<{ data: Record<string, unknown> }>(
          `/appointments/${input.id}/status`,
          { status: input.status },
        )
      ).data.data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: calendarKeys.all })
      void queryClient.invalidateQueries({ queryKey: universalCoreKeys.appointments() })
    },
  })
}

export function useRescheduleAppointment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      startTime: string
      endTime: string
      /** Keep a solo booking that shares its hour — only after the person chose so. */
      allowOverlap?: boolean | undefined
    }) =>
      (
        await apiClient.patch<{ data: Record<string, unknown> }>(
          `/appointments/${input.id}/reschedule`,
          {
            startTime: input.startTime,
            endTime: input.endTime,
            ...(input.allowOverlap ? { allowOverlap: true } : {}),
          },
        )
      ).data.data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: calendarKeys.all })
      void queryClient.invalidateQueries({ queryKey: universalCoreKeys.appointments() })
    },
  })
}
