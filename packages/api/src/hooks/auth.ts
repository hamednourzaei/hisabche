// ============================================
// Auth Hooks — TanStack Query
// ============================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '../lib/client'
import { useAuthReady } from './useAuthReady'
import { removeStorage, writeStorage, STORAGE_KEYS } from '../storage'
import type { LoginInput, SignUpInput } from '@hisabche/validation'

export interface AuthSessionSummary {
  userId: string
  email: string | null
  createdAt: string | null
  lastSignInAt: string | null
  currentIp: string | null
  currentUserAgent: string | null
  blockingWorkspaceCount: number
}

interface AuthResponse {
  data: {
    user: {
      id: string
      email: string
      fullName: string
      businessName?: string
      createdAt: string
    }
    token: string
  }
}

export function useLogin() {
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      const response = await apiClient.post<AuthResponse['data']>('/auth/login', input)
      const data = response.data
      writeStorage(STORAGE_KEYS.token, data.token)
      return data
    },
  })
}

export function useSignUp() {
  return useMutation({
    mutationFn: async (input: SignUpInput) => {
      const response = await apiClient.post<AuthResponse['data']>('/auth/signup', input)
      const data = response.data
      writeStorage(STORAGE_KEYS.token, data.token)
      return data
    },
  })
}

export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/auth/logout')
      removeStorage(STORAGE_KEYS.token)
    },
  })
}

// ✅ گیت شده با authReady تا قبل از hydrate شدن session، بدون توکن fire نشود
export function useCurrentUser() {
  const authReady = useAuthReady()

  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const response = await apiClient.get<{ user: AuthResponse['data']['user'] }>('/auth/me')
      return response.data.user
    },
    enabled: authReady,
    staleTime: 1000 * 60 * 10,
    retry: false,
  })
}

export function useAuthSessions() {
  const authReady = useAuthReady()

  return useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: async (): Promise<AuthSessionSummary> => {
      const response = await apiClient.get<{ session: AuthSessionSummary }>('/auth/sessions')
      return response.data.session
    },
    enabled: authReady,
    staleTime: 0,
    retry: false,
  })
}

export function useRevokeAllSessions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post<{ success: boolean; revokedAt: string }>(
        '/auth/sessions/revoke-all',
        {},
      )
      removeStorage(STORAGE_KEYS.token)
      return response.data
    },
    onSuccess: () => {
      queryClient.clear()
    },
  })
}

export function useDeleteAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { confirmEmail: string }) => {
      const response = await apiClient.delete<{ deleted: boolean; deletedAt: string }>(
        '/auth/account',
        { data: input },
      )
      removeStorage(STORAGE_KEYS.token)
      return response.data
    },
    onSuccess: () => {
      queryClient.clear()
    },
  })
}
