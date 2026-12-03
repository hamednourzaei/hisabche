import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  ColdStorageLogCreateInput,
  CrossSellPair,
  JointCostAllocationInput,
  JointCostAllocationResult,
  OperationalChecklistCreateInput,
  ShelfLabelBatchInput,
  ShelfLabelPayload,
} from '@hisabche/validation'
import apiClient from '../lib/client'

export function useCrossSellPairs(options?: {
  readonly days?: number | undefined
  readonly minSupport?: number | undefined
  readonly limit?: number | undefined
}) {
  return useQuery({
    queryKey: ['ops', 'cross-sell', options ?? {}],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (options?.days !== undefined) params.set('days', String(options.days))
      if (options?.minSupport !== undefined) params.set('minSupport', String(options.minSupport))
      if (options?.limit !== undefined) params.set('limit', String(options.limit))
      const qs = params.toString()
      const res = await apiClient.get<{ pairs: CrossSellPair[] }>(
        qs ? `/api/ops/cross-sell?${qs}` : '/api/ops/cross-sell',
      )
      return res.data.pairs
    },
  })
}

export function useAllocateJointCost() {
  return useMutation({
    mutationFn: async (input: JointCostAllocationInput) => {
      const res = await apiClient.post<JointCostAllocationResult & { id: string }>(
        '/api/ops/joint-cost/allocate',
        input,
      )
      return res.data
    },
  })
}

export function useColdStorageLogs() {
  return useQuery({
    queryKey: ['ops', 'cold-storage-logs'],
    queryFn: async () => {
      const res = await apiClient.get<{ logs: Record<string, unknown>[] }>(
        '/api/ops/cold-storage-logs',
      )
      return res.data.logs
    },
  })
}

export function useCreateColdStorageLog() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: ColdStorageLogCreateInput) => {
      const res = await apiClient.post<Record<string, unknown>>('/api/ops/cold-storage-logs', input)
      return res.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ops', 'cold-storage-logs'] })
    },
  })
}

export function useOperationalChecklists(date?: string) {
  return useQuery({
    queryKey: ['ops', 'checklists', date ?? 'all'],
    queryFn: async () => {
      const qs = date ? `?date=${encodeURIComponent(date)}` : ''
      const res = await apiClient.get<{ checklists: Record<string, unknown>[] }>(
        `/api/ops/checklists${qs}`,
      )
      return res.data.checklists
    },
  })
}

export function useCreateOperationalChecklist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: OperationalChecklistCreateInput) => {
      const res = await apiClient.post<Record<string, unknown>>('/api/ops/checklists', input)
      return res.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ops', 'checklists'] })
    },
  })
}

export function useGenerateShelfLabels() {
  return useMutation({
    mutationFn: async (input: ShelfLabelBatchInput) => {
      const res = await apiClient.post<{ labels: ShelfLabelPayload[] }>(
        '/api/ops/shelf-labels',
        input,
      )
      return res.data.labels
    },
  })
}
