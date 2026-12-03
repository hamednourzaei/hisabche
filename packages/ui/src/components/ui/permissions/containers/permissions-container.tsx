// packages/ui/src/components/ui/permissions/containers/permissions-container.tsx
'use client'

import { GovernanceRolesPanel } from '../governance-roles-panel'
import { GovernanceAuditPanel } from '../governance-audit-panel'

// G3 — the static explainer is replaced by the real matrix.
//
// What was here described four roles (owner/admin/member/viewer) that the
// SERVER does not use — its vocabulary is owner/manager/seller — and said
// module-level restriction "is not implemented yet". Both statements were true
// when written and are no longer: `requireCapability` gates every financial
// route, and Phase E gave grants a home.

import { memo, useCallback, useState } from 'react'
import { useTranslations } from 'next-intl'

import { authorizationText } from '../../../../lib/authorization-message'
import { useActionAvailability } from '../../../../lib/capability/use-action-availability'
import { CloudRequiredNotice } from '../../cloud-required-notice'

import {
  useCreateCustomRole,
  useDeleteCustomRole,
  usePermissionMatrix,
  useRoleMembers,
  useSetPermissionCapability,
  useSetPermissionCell,
  type AccessLevel,
  apiErrorMessage,
} from '@hisabche/api'

import { PermissionMatrixView } from '../permission-matrix-view'

/** The server's message, or a generic fallback. Never a swallowed error. */
/**
 * ⚠️ `data.error` IS THE JAVASCRIPT CLASS NAME.
 *
 * The backend's global handler sends `error: err.name`, so this used to render
 * the literal string «ForbiddenError» — in English, in a Persian interface,
 * telling nobody anything. A refused permission is the single most likely
 * failure on THIS screen, so it is the one that has to read properly.
 *
 * `authorizationText` is asked first and answers only for a 403; everything
 * else falls through to the previous behaviour unchanged.
 */
function messageOf(
  error: unknown,
  fallback: string,
  t: (key: string, fallback?: string) => string,
): string {
  const authorization = authorizationText(error, t)
  if (authorization) return authorization

  // ⚠️ The CODE is matched below, so it is read from `data.error` directly —
  // a server that sends both a code and a sentence must not hide the code.
  const code = (error as { response?: { data?: { error?: string } } })?.response?.data?.error ?? ''
  const raw = `${code} ${apiErrorMessage(error, fallback)}`.trim()
  // The owner's own access to members and settings cannot be removed — said in
  // words, not as the server's code.
  if (String(raw).includes('PERMISSION_OWNER_LOCKED')) {
    return t(
      'permissions.ownerLocked',
      'مالک همیشه دسترسی مدیریت اعضا و تنظیمات کسب‌وکار را حفظ می‌کند؛ این سطح برای مالک قابل کاهش نیست.',
    )
  }
  if (String(raw).includes('PERMISSION_ROLE_IN_USE')) {
    return t(
      'permissions.roleInUse',
      'این نقش هنوز به کسی داده شده است. اول آن افراد را به نقش دیگری ببرید، بعد حذف کنید.',
    )
  }
  if (String(raw).includes('PERMISSION_TEMPLATE_READONLY')) {
    return t(
      'permissions.templateReadonly',
      'این یک الگوی مشترک است و قابل تغییر نیست. از روی آن یک نقش برای خودتان بسازید.',
    )
  }
  if (String(raw).includes('PERMISSION_MATRIX_FORBIDDEN')) {
    return t('permissions.ownerOnly', 'فقط مالک کسب‌وکار می‌تواند نقش‌ها و دسترسی‌ها را تغییر دهد.')
  }
  if (String(raw).includes('PERMISSION_MIGRATION_REQUIRED')) {
    return t(
      'permissions.migrationRequired',
      'ویرایش نقش‌های اصلی پس از اجرای مهاجرت پایگاه‌داده فعال می‌شود.',
    )
  }
  return raw
}

export const PermissionsContainer = memo(function PermissionsContainer() {
  const tOriginal = useTranslations()
  const t = useCallback(
    (key: string, fallback?: string): string => {
      const v = tOriginal(key as Parameters<typeof tOriginal>[0])
      return v && v !== key ? v : (fallback ?? key)
    },
    [tOriginal],
  )

  const availability = useActionAvailability('governance.permission_matrix')

  if (availability.requiresOnline) {
    return (
      <div className="p-4 sm:p-6">
        <CloudRequiredNotice
          variant="card"
          title={t('governance.tab_permissions', 'ماتریس دسترسی‌ها')}
          description={t('offline.cloudRequired.description')}
        />
      </div>
    )
  }

  return <PermissionsContainerContent t={t} />
})

PermissionsContainer.displayName = 'PermissionsContainer'

const PermissionsContainerContent = memo(function PermissionsContainerContent({
  t,
}: {
  t: (key: string, fallback?: string) => string
}) {
  const { data: matrix, isLoading, error: loadError } = usePermissionMatrix()
  const setCell = useSetPermissionCell()
  const setCapability = useSetPermissionCapability()
  const createRole = useCreateCustomRole()
  const deleteRole = useDeleteCustomRole()

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const { data: roleMembers = [] } = useRoleMembers(selectedRoleId ?? undefined)

  const [saveError, setSaveError] = useState<string | null>(null)

  const handleSetCell = useCallback(
    (input: { roleId: string; moduleKey: string; level: AccessLevel }) => {
      setSaveError(null)
      setCell.mutate(input, {
        // The server refuses a non-owner with PERMISSION_MATRIX_FORBIDDEN and
        // an un-migrated database with PERMISSION_CATALOGUE_INCOMPLETE. Both
        // are shown: a dropdown that snaps back with no explanation is how
        // someone concludes the screen is broken.
        onError: (error) =>
          setSaveError(messageOf(error, t('common.saveError', 'ذخیره ناموفق بود'), t)),
      })
    },
    [setCell, t],
  )

  const handleToggleCapability = useCallback(
    (input: { roleId: string; capability: string; enabled: boolean }) => {
      setSaveError(null)
      setCapability.mutate(input, {
        onError: (error) =>
          setSaveError(messageOf(error, t('common.saveError', 'ذخیره ناموفق بود'), t)),
      })
    },
    [setCapability, t],
  )

  const handleCreateRole = useCallback(
    (input: { name: string; templateRoleId?: string | undefined }) => {
      setSaveError(null)
      createRole.mutate(input, {
        onError: (error) =>
          setSaveError(messageOf(error, t('common.saveError', 'ذخیره ناموفق بود'), t)),
      })
    },
    [createRole, t],
  )

  const handleDeleteRole = useCallback(
    (roleId: string) => {
      if (!confirm(t('permissions.deleteRoleConfirm', 'این نقش حذف شود؟'))) return
      setSaveError(null)
      deleteRole.mutate(roleId, {
        onSuccess: () => setSelectedRoleId((current) => (current === roleId ? null : current)),
        onError: (error) =>
          setSaveError(messageOf(error, t('common.saveError', 'ذخیره ناموفق بود'), t)),
      })
    },
    [deleteRole, t],
  )

  const toggleRole = useCallback(
    (roleId: string) => setSelectedRoleId((current) => (current === roleId ? null : roleId)),
    [],
  )

  return (
    <div className="space-y-4">
      <PermissionMatrixView
        t={t}
        modules={matrix?.modules ?? []}
        roles={matrix?.roles ?? []}
        cells={matrix?.cells ?? []}
        invoiceCapabilities={matrix?.invoiceCapabilities ?? []}
        capabilityGrants={matrix?.capabilityGrants ?? []}
        isLoading={isLoading}
        isSaving={setCell.isPending || setCapability.isPending || deleteRole.isPending}
        onCreateRole={handleCreateRole}
        onDeleteRole={handleDeleteRole}
        isCreatingRole={createRole.isPending}
        error={saveError ?? (loadError ? messageOf(loadError, '', t) : null)}
        onSetCell={handleSetCell}
        onToggleCapability={handleToggleCapability}
        onSelectRole={toggleRole}
        selectedRoleId={selectedRoleId}
        roleMembers={roleMembers}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GovernanceRolesPanel />
        <GovernanceAuditPanel />
      </div>
    </div>
  )
})

PermissionsContainerContent.displayName = 'PermissionsContainerContent'
