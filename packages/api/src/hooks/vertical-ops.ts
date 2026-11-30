// ============================================
// Vertical Operations Hooks — All 13 Specialized Capabilities
// ============================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateVerticalOpInput,
  SpecializedVerticalCapability,
  VerticalOpStatus,
} from '@hisabche/validation'
import apiClient from '../lib/client'
import { useAuthReady } from './useAuthReady'

export interface VerticalOpRecord {
  id: string
  workspaceId: string
  capabilityKey: SpecializedVerticalCapability
  referenceCode: string
  title: string
  partyId: string | null
  relatedRecordId: string | null
  amountMinor: number | null
  currency: string | null
  quantityMilli: number | null
  status: VerticalOpStatus
  eventDate: string
  metadata: Record<string, unknown>
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export const verticalOpsKeys = {
  all: ['vertical-ops'] as const,
  byCapability: (cap?: SpecializedVerticalCapability) => ['vertical-ops', cap ?? 'all'] as const,
}

export function useVerticalOps(
  capabilityKey?: SpecializedVerticalCapability,
  options?: { readonly enabled?: boolean | undefined },
) {
  const authReady = useAuthReady()
  return useQuery({
    queryKey: verticalOpsKeys.byCapability(capabilityKey),
    queryFn: async (): Promise<VerticalOpRecord[]> => {
      const { data } = await apiClient.get<{ data: VerticalOpRecord[] }>('/vertical-ops', {
        params: capabilityKey ? { capabilityKey } : undefined,
      })
      return Array.isArray(data?.data) ? data.data : []
    },
    enabled: authReady && (options?.enabled ?? true),
  })
}

export function useRecordVerticalOp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateVerticalOpInput): Promise<VerticalOpRecord> => {
      const { data } = await apiClient.post<{ data: VerticalOpRecord }>('/vertical-ops', input)
      return data.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: verticalOpsKeys.all })
    },
  })
}

export function useUpdateVerticalOpStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      status: VerticalOpStatus
      notes?: string | undefined
    }): Promise<VerticalOpRecord> => {
      const { data } = await apiClient.patch<{ data: VerticalOpRecord }>(
        `/vertical-ops/${input.id}`,
        { status: input.status, ...(input.notes ? { notes: input.notes } : {}) },
      )
      return data.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: verticalOpsKeys.all })
    },
  })
}
