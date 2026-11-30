'use client'

// ============================================
// packages/ui/src/hooks/use-business-profile.ts
//
// ONE reader for the derived industry profile.
//
// No screen parses `businessTypes` itself: this hook canonicalises the stored
// value with the shared resolver and memoises the result. While auth is still
// loading — or when a workspace has no recognised industry — it returns the
// generic profile, never a crash and never a guess.
//
// V8 Wave 1: the lifecycle is explicit. A query that needs the profile must wait
// for `loaded_declared | loaded_undeclared | migration_fallback`; `auth_loading`,
// `workspace_unresolved`, `profile_loading` and `error` are not settled. This is
// what stops a panel firing an API request before the workspace is known.
// ============================================

import { useMemo } from 'react'
import { useAuthStore } from '@hisabche/store'
import { useActiveWorkspaceId, useWorkspaceProfile } from '@hisabche/api'
import {
  canonicalIndustryTypes,
  resolveBusinessProfile,
  type BusinessProfile,
  type IndustryKey,
} from '@hisabche/validation'

export type BusinessProfileStatus =
  | 'auth_loading'
  | 'workspace_unresolved'
  | 'profile_loading'
  | 'loaded_declared'
  | 'loaded_undeclared'
  | 'migration_fallback'
  | 'error'

export interface BusinessProfileState {
  readonly profile: BusinessProfile
  /** The signed-in user's stored trades are known. */
  readonly ready: boolean
  /** True only when the active workspace explicitly declared its business types. */
  readonly declared: boolean
  /** Canonical industry keys active for the workspace (or fallback user trades). */
  readonly businessTypes: readonly IndustryKey[]
  /** Explicit lifecycle: only the `loaded_*` and `migration_fallback` states are settled. */
  readonly status: BusinessProfileStatus
  /** True when a query may run against this profile (never while loading or on error). */
  readonly settled: boolean
}

export function useBusinessProfile(): BusinessProfileState {
  const userTypes = useAuthStore((state) => state.user?.businessTypes)
  const ready = useAuthStore((state) => state.user !== null)
  const workspaceId = useActiveWorkspaceId()
  const workspaceQuery = useWorkspaceProfile()
  const workspace = workspaceQuery.data
  const declared = workspace?.declared === true

  const status: BusinessProfileStatus = !ready
    ? 'auth_loading'
    : !workspaceId
      ? 'workspace_unresolved'
      : workspaceQuery.isLoading
        ? 'profile_loading'
        : workspaceQuery.isError
          ? 'error'
          : workspace == null
            ? 'migration_fallback'
            : workspace.declared
              ? 'loaded_declared'
              : 'loaded_undeclared'

  const settled =
    status === 'loaded_declared' ||
    status === 'loaded_undeclared' ||
    status === 'migration_fallback'

  // The WORKSPACE profile is authoritative once the business declared one (V53 D4); until then — and
  // whenever it cannot be read (offline, migration not applied) — the person's own trades are used,
  // exactly as before. The same resolver runs either way.
  const businessTypes = useMemo(() => {
    const rawTypes = workspace?.declared ? workspace.businessTypes : (userTypes ?? [])
    return canonicalIndustryTypes(rawTypes).known
  }, [workspace, userTypes])

  const profile = useMemo(() => resolveBusinessProfile(businessTypes), [businessTypes])

  return useMemo(
    () => ({ profile, ready, declared, businessTypes, status, settled }),
    [profile, ready, declared, businessTypes, status, settled],
  )
}
