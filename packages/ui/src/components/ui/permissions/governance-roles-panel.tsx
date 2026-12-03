'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Shield } from 'lucide-react'
import {
  useAssignUserRole,
  useCreateRole,
  useDeleteRole,
  useMyCapabilities,
  usePermissions,
  useRenameCustomRole,
  useRevokeUserRole,
  useRoles,
  useSetMemberSuspension,
  useUserEffectivePermissions,
  useUserRoles,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function GovernanceRolesPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canManage = caps.can('permissions.manage') === true || caps.can('users.manage') === true
  const [targetUserId, setTargetUserId] = useState('')
  const [roleName, setRoleName] = useState('')
  const [roleId, setRoleId] = useState('')

  const roles = useRoles()
  const permissions = usePermissions()
  const userRoles = useUserRoles(targetUserId)
  const effectivePerms = useUserEffectivePermissions(targetUserId)
  const createRole = useCreateRole()
  const deleteRole = useDeleteRole()
  const renameRole = useRenameCustomRole()
  const assignRole = useAssignUserRole()
  const revokeRole = useRevokeUserRole()
  const setSuspended = useSetMemberSuspension()

  if (!canManage) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.roles')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={roleName}
            onChange={(e) => setRoleName(e.target.value)}
            placeholder={t('workbench.fields.roleName')}
          />
          <Input
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            placeholder={t('workbench.fields.roleId')}
          />
          <Input
            value={targetUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            placeholder={t('workbench.fields.userId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!roleName.trim() || createRole.isPending}
            onClick={() => void createRole.mutateAsync({ name: roleName.trim(), capabilities: [] })}
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!roleId.trim() || !roleName.trim() || renameRole.isPending}
            onClick={() =>
              void renameRole.mutateAsync({ roleId: roleId.trim(), name: roleName.trim() })
            }
          >
            {t('common.update')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={!roleId.trim() || deleteRole.isPending}
            onClick={() => void deleteRole.mutateAsync(roleId.trim())}
          >
            {t('common.delete')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!targetUserId.trim() || !roleId.trim() || assignRole.isPending}
            onClick={() =>
              void assignRole.mutateAsync({ userId: targetUserId.trim(), roleId: roleId.trim() })
            }
          >
            {t('workbench.actions.assign')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!targetUserId.trim() || !roleId.trim() || revokeRole.isPending}
            onClick={() =>
              void revokeRole.mutateAsync({ userId: targetUserId.trim(), roleId: roleId.trim() })
            }
          >
            {t('workbench.actions.revoke')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!targetUserId.trim() || setSuspended.isPending}
            onClick={() =>
              void setSuspended.mutateAsync({
                workspaceId: roleId.trim() || 'default',
                memberId: targetUserId.trim(),
                suspended: true,
              })
            }
          >
            {t('workbench.actions.suspend')}
          </Button>
        </div>
        <StructuredDataView
          data={{
            rolesCount: Array.isArray(roles.data) ? roles.data.length : 0,
            permissionsCount: Array.isArray(permissions.data) ? permissions.data.length : 0,
            userRolesCount: Array.isArray(userRoles.data) ? userRoles.data.length : 0,
            effectiveCount: Array.isArray(effectivePerms.data) ? effectivePerms.data.length : 0,
          }}
        />
      </CardContent>
    </Card>
  )
}
