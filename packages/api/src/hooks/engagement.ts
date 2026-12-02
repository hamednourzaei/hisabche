// ============================================
// packages/api/src/hooks/engagement.ts
//
// Core C10 — TanStack Query hooks for the 10 Engagement Micro-Engines
// & Public Portal (/p/:slug/*).
// ============================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EngagementSettings } from '@hisabche/validation'
import apiClient from '../lib/client'
import { useAuthReady } from './useAuthReady'

export const engagementKeys = {
  all: ['engagement'] as const,
  settings: () => [...engagementKeys.all, 'settings'] as const,
  overview: () => [...engagementKeys.all, 'overview'] as const,
  inquiries: () => [...engagementKeys.all, 'inquiries'] as const,
  visualApprovals: () => [...engagementKeys.all, 'visual-approvals'] as const,
  notifyMe: () => [...engagementKeys.all, 'notify-me'] as const,
  confirmationCards: () => [...engagementKeys.all, 'confirmation-cards'] as const,
  groupSessions: () => [...engagementKeys.all, 'group-sessions'] as const,
  peerLinks: () => [...engagementKeys.all, 'peer-links'] as const,
  publicHome: (slug: string) => ['public-portal', slug, 'home'] as const,
  publicApproval: (slug: string, token: string) =>
    ['public-portal', slug, 'approve', token] as const,
  publicGroup: (slug: string, token: string) => ['public-portal', slug, 'group', token] as const,
  publicPassport: (slug: string, token: string) =>
    ['public-portal', slug, 'passport', token] as const,
}

export interface WorkspaceEngagementSettingsResponse {
  workspaceId: string
  slug: string
  settings: EngagementSettings
  livePulseState: {
    color: 'QUIET' | 'MODERATE' | 'BUSY' | 'OFFLINE'
    waitMinutes: number | null
    remainingCount: number | null
    note?: string | null | undefined
  }
}

export interface EngagementOverviewResponse {
  slug: string
  settings: EngagementSettings
  livePulseState: WorkspaceEngagementSettingsResponse['livePulseState']
  counts: {
    inquiries: number
    visualApprovals: number
    notifyMe: number
    confirmationCards: number
    groupSessions: number
    peerLinks: number
  }
}

export function useEngagementSettings() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.settings(),
    enabled: ready,
    queryFn: async () => {
      const { data } =
        await apiClient.get<WorkspaceEngagementSettingsResponse>('/settings/engagement')
      return data
    },
  })
}

export function useUpdateEngagementSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { slug: string; settings: EngagementSettings }) => {
      const { data } = await apiClient.put<WorkspaceEngagementSettingsResponse>(
        '/settings/engagement',
        payload,
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.all })
    },
  })
}

export function useEngagementOverview() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.overview(),
    enabled: ready,
    queryFn: async () => {
      const { data } = await apiClient.get<EngagementOverviewResponse>('/engagement/overview')
      return data
    },
  })
}

export function useUpdateLivePulse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      color: 'QUIET' | 'MODERATE' | 'BUSY' | 'OFFLINE'
      waitMinutes: number | null
      remainingCount: number | null
      note?: string | null | undefined
      overloaded?: boolean | undefined
    }) => {
      const { data } = await apiClient.put<WorkspaceEngagementSettingsResponse>(
        '/engagement/live-pulse',
        payload,
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.all })
    },
  })
}

export function useEngagementInquiries() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.inquiries(),
    enabled: ready,
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Array<Record<string, unknown>> }>(
        '/engagement/inquiries',
      )
      return data.data
    },
  })
}

export function useEngagementVisualApprovals() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.visualApprovals(),
    enabled: ready,
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Array<Record<string, unknown>> }>(
        '/engagement/visual-approvals',
      )
      return data.data
    },
  })
}

export function useCreateVisualApproval() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      title: string
      mediaUrls: string[]
      customerPriceMinor?: number | null | undefined
      expiryHours?: number | undefined
    }) => {
      const { data } = await apiClient.post('/engagement/visual-approvals', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.visualApprovals() })
      void qc.invalidateQueries({ queryKey: engagementKeys.overview() })
    },
  })
}

export function useEngagementNotifyMe() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.notifyMe(),
    enabled: ready,
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Array<Record<string, unknown>> }>(
        '/engagement/notify-me',
      )
      return data.data
    },
  })
}

export function useCreateNotifyMe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      itemLabel: string
      customerPhone: string
      customerName?: string | undefined
      isVip?: boolean | undefined
    }) => {
      const { data } = await apiClient.post('/engagement/notify-me', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.notifyMe() })
      void qc.invalidateQueries({ queryKey: engagementKeys.overview() })
    },
  })
}

export function useEngagementConfirmationCards() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.confirmationCards(),
    enabled: ready,
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Array<Record<string, unknown>> }>(
        '/engagement/confirmation-cards',
      )
      return data.data
    },
  })
}

export function useCreateConfirmationCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      sourceType: 'VOICE' | 'CHAT' | 'TEXT'
      rawMessage: string
      customerPhone?: string | undefined
      items: Array<{ label: string; quantity: number; unitPriceMinor?: number | null | undefined }>
      totalMinor: number
    }) => {
      const { data } = await apiClient.post('/engagement/confirmation-cards', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.confirmationCards() })
      void qc.invalidateQueries({ queryKey: engagementKeys.overview() })
    },
  })
}

export function useEngagementGroupSessions() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.groupSessions(),
    enabled: ready,
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Array<Record<string, unknown>> }>(
        '/engagement/group-sessions',
      )
      return data.data
    },
  })
}

export function useCreateGroupSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      mode: 'CONSULTATION' | 'GROUP_BUY'
      title: string
      capacity?: number | undefined
      items: Array<{
        id: string
        label: string
        quantity: number
        unitPriceMinor?: number | null | undefined
      }>
    }) => {
      const { data } = await apiClient.post('/engagement/group-sessions', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.groupSessions() })
      void qc.invalidateQueries({ queryKey: engagementKeys.overview() })
    },
  })
}

export function useEngagementPeerLinks() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: engagementKeys.peerLinks(),
    enabled: ready,
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Array<Record<string, unknown>> }>(
        '/engagement/peer-links',
      )
      return data.data
    },
  })
}

export function useCreatePeerLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { peerWorkspaceId: string; peerName: string }) => {
      const { data } = await apiClient.post('/engagement/peer-links', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.peerLinks() })
      void qc.invalidateQueries({ queryKey: engagementKeys.overview() })
    },
  })
}

export function useRevokePeerLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/engagement/peer-links/${id}`)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: engagementKeys.peerLinks() })
      void qc.invalidateQueries({ queryKey: engagementKeys.overview() })
    },
  })
}

export function usePublicPortalHome(slug: string) {
  return useQuery({
    queryKey: engagementKeys.publicHome(slug),
    enabled: Boolean(slug),
    queryFn: async () => {
      const { data } = await apiClient.get<{
        slug: string
        livePulse: {
          enabled: boolean
          color: string
          waitMinutes: number | null
          remainingCount: number | null
          note: string | null
        }
        features: {
          instantInquiry: boolean
          decisionGuide: boolean
          groupBuying: boolean
          notifyMe: boolean
        }
      }>(`/public/p/${encodeURIComponent(slug)}`)
      return data
    },
  })
}
