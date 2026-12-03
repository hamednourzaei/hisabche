'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient, asList } from '@hisabche/api'

export function useAdminSubscriptionHistory(subscriptionId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'billing', 'subscription-history', subscriptionId],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/admin/billing/subscriptions/${subscriptionId}/history`)).data,
      ),
    enabled: Boolean(subscriptionId),
    retry: false,
  })
}

export function useAdminRecordBillingLedger() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ workspaceId, ...body }: { workspaceId: string; [k: string]: unknown }) =>
      (await apiClient.post(`/admin/workspaces/${workspaceId}/billing-ledger`, body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'billing'] }),
  })
}

export function useAdminCapacityKillSwitch() {
  return useMutation({
    mutationFn: async (body: { enabled: boolean; reason?: string }) =>
      (await apiClient.post('/admin/capacity/kill-switch', body)).data,
  })
}

export function useAdminUpdateReleaseAction() {
  return useMutation({
    mutationFn: async (
      input:
        | { action: 'create'; body: Record<string, unknown> }
        | { action: 'promote' | 'halt'; releaseId: string; reason?: string },
    ) => {
      if (input.action === 'create') {
        return (await apiClient.post('/updates/v2/releases', input.body)).data
      }
      if (input.action === 'promote') {
        return (
          await apiClient.post(`/updates/v2/releases/${input.releaseId}/promote`, {
            reason: input.reason,
          })
        ).data
      }
      return (
        await apiClient.post(`/updates/v2/releases/${input.releaseId}/halt`, {
          reason: input.reason,
        })
      ).data
    },
  })
}

export function useAdminWorkspaceInvoices(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'workspaces', workspaceId, 'invoices'],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/admin/workspaces/${workspaceId}/invoices`)).data,
      ),
    enabled: Boolean(workspaceId),
    retry: false,
  })
}

export function useAdminWorkspaceTransactions(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'workspaces', workspaceId, 'transactions'],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/admin/workspaces/${workspaceId}/transactions`)).data,
      ),
    enabled: Boolean(workspaceId),
    retry: false,
  })
}

export function useAdminUsersList(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'users'],
    queryFn: async () =>
      asList<Record<string, unknown>>((await apiClient.get('/admin/users')).data),
    enabled,
    retry: false,
  })
}

export function useAdminUserDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'users', id],
    queryFn: async () => (await apiClient.get<Record<string, unknown>>(`/admin/users/${id}`)).data,
    enabled: Boolean(id),
    retry: false,
  })
}

export function useAdminBlogIntelligenceLinks(draftId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'blog', 'links', draftId],
    queryFn: async () =>
      asList<Record<string, unknown>>(
        (await apiClient.get(`/admin/blog/intelligence/drafts/${draftId}/links`)).data,
      ),
    enabled: Boolean(draftId),
    retry: false,
  })
}

export function useAdminPatchBlogIntelligenceLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; [k: string]: unknown }) =>
      (await apiClient.patch(`/admin/blog/intelligence/links/${id}`, body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'blog', 'links'] }),
  })
}

export function useAdminValidatePluginManifest() {
  return useMutation({
    mutationFn: async (manifest: Record<string, unknown>) =>
      (await apiClient.post('/developer/plugins/validate-manifest', manifest)).data,
  })
}

export function useAdminCmsPageAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'publish' | 'archive' }) =>
      action === 'publish'
        ? (await apiClient.post(`/cms/pages/${id}/publish`, {})).data
        : (await apiClient.post(`/cms/pages/${id}/archive`, {})).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'cms'] }),
  })
}

export function useAdminDecideUpgradeRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      action,
      note,
    }: {
      id: string
      action: 'approve' | 'reject'
      note?: string
    }) =>
      action === 'approve'
        ? (await apiClient.post(`/admin/upgrade-requests/${id}/approve`, { note })).data
        : (await apiClient.post(`/admin/upgrade-requests/${id}/reject`, { note })).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'subscriptions'] }),
  })
}
