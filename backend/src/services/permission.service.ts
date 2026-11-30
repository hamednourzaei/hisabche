// ============================================
// backend/src/services/permission.service.ts — Optimized v2.1
// FIXED: Added cache, Promise.all, parallel queries
// ============================================

import { supabase } from '../db'
import {
  CreatePermission,
  CreateRole,
  UpdateRole,
  AssignRole,
  RemoveRole,
} from '@hisabche/validation'
import { DatabaseError, NotFoundError } from '../errors/database.error'
import { isMissingFunctionError } from './aggregates/aggregate-rpc'
import { memoryCache } from '../utils/pagination'
import { rowOf, rowsOf, rowText } from '../utils/db-row'

// ✅ Column Selection Constants
const PERMISSION_COLUMNS = 'id, code, name, description, resource, action, created_at'
const PERMISSION_MINIMAL = 'id, code, resource, action'

const ROLE_COLUMNS = 'id, name, description, is_system, created_at, updated_at'
const ROLE_MINIMAL = 'id, name'

const USER_ROLE_COLUMNS = 'id, user_id, role_id, created_at'

/** A row of the `permissions` table as this service reads it. */
interface PermissionRow {
  id?: string
  code: string
  name: string
  resource: string
  action: string
}

const DEFAULT_PERMISSIONS: PermissionRow[] = [
  { code: 'product.create', name: 'ایجاد محصول', resource: 'product', action: 'create' },
  { code: 'product.read', name: 'مشاهده محصول', resource: 'product', action: 'read' },
  { code: 'product.update', name: 'ویرایش محصول', resource: 'product', action: 'update' },
  { code: 'product.delete', name: 'حذف محصول', resource: 'product', action: 'delete' },
  { code: 'invoice.create', name: 'ایجاد فاکتور', resource: 'invoice', action: 'create' },
  { code: 'invoice.read', name: 'مشاهده فاکتور', resource: 'invoice', action: 'read' },
  { code: 'invoice.update', name: 'ویرایش فاکتور', resource: 'invoice', action: 'update' },
  { code: 'invoice.delete', name: 'حذف فاکتور', resource: 'invoice', action: 'delete' },
  { code: 'customer.create', name: 'ایجاد مشتری', resource: 'customer', action: 'create' },
  { code: 'customer.read', name: 'مشاهده مشتری', resource: 'customer', action: 'read' },
  { code: 'customer.update', name: 'ویرایش مشتری', resource: 'customer', action: 'update' },
  { code: 'customer.delete', name: 'حذف مشتری', resource: 'customer', action: 'delete' },
  { code: 'inventory.create', name: 'ایجاد موجودی', resource: 'inventory', action: 'create' },
  { code: 'inventory.read', name: 'مشاهده موجودی', resource: 'inventory', action: 'read' },
  { code: 'inventory.update', name: 'ویرایش موجودی', resource: 'inventory', action: 'update' },
  { code: 'inventory.delete', name: 'حذف موجودی', resource: 'inventory', action: 'delete' },
  {
    code: 'accounting.create',
    name: 'ایجاد سند حسابداری',
    resource: 'accounting',
    action: 'create',
  },
  { code: 'accounting.read', name: 'مشاهده حسابداری', resource: 'accounting', action: 'read' },
  { code: 'accounting.update', name: 'ویرایش حسابداری', resource: 'accounting', action: 'update' },
  { code: 'accounting.delete', name: 'حذف سند حسابداری', resource: 'accounting', action: 'delete' },
  { code: 'hr.create', name: 'ایجاد کارمند', resource: 'hr', action: 'create' },
  { code: 'hr.read', name: 'مشاهده منابع انسانی', resource: 'hr', action: 'read' },
  { code: 'hr.update', name: 'ویرایش منابع انسانی', resource: 'hr', action: 'update' },
  { code: 'hr.delete', name: 'حذف کارمند', resource: 'hr', action: 'delete' },
  { code: 'project.create', name: 'ایجاد پروژه', resource: 'project', action: 'create' },
  { code: 'project.read', name: 'مشاهده پروژه', resource: 'project', action: 'read' },
  { code: 'project.update', name: 'ویرایش پروژه', resource: 'project', action: 'update' },
  { code: 'project.delete', name: 'حذف پروژه', resource: 'project', action: 'delete' },
  { code: 'report.read', name: 'مشاهده گزارشات', resource: 'report', action: 'read' },
  { code: 'report.export', name: 'خروجی گزارشات', resource: 'report', action: 'export' },
  { code: 'settings.read', name: 'مشاهده تنظیمات', resource: 'settings', action: 'read' },
  { code: 'settings.update', name: 'ویرایش تنظیمات', resource: 'settings', action: 'update' },
  { code: 'user.manage', name: 'مدیریت کاربران', resource: 'user', action: 'manage' },
  // Protected vertical records (V8 Wave 1): clinical and pharmacy data carry
  // their own permission codes so `invoice.*` can never grant access to them.
  { code: 'clinical.read', name: 'مشاهده پرونده بالینی', resource: 'clinical', action: 'read' },
  { code: 'clinical.write', name: 'ثبت پرونده بالینی', resource: 'clinical', action: 'write' },
  {
    code: 'health_data.audit',
    name: 'ممیزی دسترسی به داده سلامت',
    resource: 'health_data',
    action: 'audit',
  },
  {
    code: 'pharmacy.prescription.read',
    name: 'مشاهده نسخه',
    resource: 'pharmacy',
    action: 'prescription.read',
  },
  {
    code: 'pharmacy.prescription.write',
    name: 'ثبت نسخه',
    resource: 'pharmacy',
    action: 'prescription.write',
  },
  { code: 'pharmacy.dispense', name: 'تحویل دارو', resource: 'pharmacy', action: 'dispense' },
]

export class PermissionService {
  // ─── Cache Keys ──────────────────────────────────────────────
  private getPermissionsCacheKey() {
    return `permissions:all`
  }

  private getRolesCacheKey() {
    return `roles:all`
  }

  private getRoleCacheKey(roleId: string) {
    return `role:${roleId}`
  }

  private getUserRolesCacheKey(userId: string) {
    return `user:roles:${userId}`
  }

  // ⚠️ PHASE E — every key below starts with the WORKSPACE.
  //
  // They were keyed by user alone. A user who belongs to two businesses got one
  // cached answer covering both, and the first request to arrive decided what
  // every later one saw (lessons 11 and 18). A permission cache is the worst
  // possible place for that: the stale answer is an authorization decision.

  private getUserPermissionsCacheKey(workspaceId: string, userId: string) {
    return `permissions:${workspaceId}:user:${userId}`
  }

  private getHasPermissionCacheKey(workspaceId: string, userId: string, permissionCode: string) {
    return `permissions:${workspaceId}:has:${userId}:${permissionCode}`
  }

  // ─── Seed Default Permissions ────────────────────────────────
  async seedDefaultPermissions() {
    for (const perm of DEFAULT_PERMISSIONS) {
      const { data: existing } = await supabase
        .from('permissions')
        .select('id')
        .eq('code', perm.code)
        .single()
      if (!existing) {
        await supabase.from('permissions').insert(perm)
      }
    }
    // ✅ Invalidate cache after seeding
    await memoryCache.invalidate(this.getPermissionsCacheKey())
  }

  // ─── Permissions ──────────────────────────────────────────────
  async listPermissions() {
    const cacheKey = this.getPermissionsCacheKey()
    const cached = await memoryCache.get(cacheKey)
    if (cached) return cached

    const { data, error } = await supabase
      .from('permissions')
      .select(PERMISSION_MINIMAL)
      .order('resource')

    if (error) throw new DatabaseError('Failed to fetch permissions', error)

    const result = data || []
    await memoryCache.set(cacheKey, result, 300) // 5 minutes
    return result
  }

  async createPermission(data: CreatePermission) {
    const { data: perm, error } = await supabase
      .from('permissions')
      .insert({
        code: data.code,
        name: data.name,
        description: data.description || null,
        resource: data.resource,
        action: data.action,
      })
      .select(PERMISSION_COLUMNS)
      .single()

    if (error || !perm) throw new DatabaseError('Failed to create permission', error)

    // ✅ Invalidate cache
    await memoryCache.invalidate(this.getPermissionsCacheKey())

    return perm
  }

  // ─── Roles ─────────────────────────────────────────────────────
  async listRoles() {
    const cacheKey = this.getRolesCacheKey()
    const cached = await memoryCache.get(cacheKey)
    if (cached) return cached

    const { data, error } = await supabase
      .from('roles')
      .select(`${ROLE_MINIMAL}, permissions:role_permissions(permission_id)`)
      .order('name')

    if (error) throw new DatabaseError('Failed to fetch roles', error)

    const result = data || []
    await memoryCache.set(cacheKey, result, 300) // 5 minutes
    return result
  }

  async createRole(data: CreateRole) {
    const { data: role, error } = await supabase
      .from('roles')
      .insert({
        name: data.name,
        description: data.description || null,
        is_system: false,
      })
      .select(ROLE_COLUMNS)
      .single()

    if (error || !role) throw new DatabaseError('Failed to create role', error)

    if (data.permissionIds?.length) {
      await supabase
        .from('role_permissions')
        .insert(data.permissionIds.map((pid: string) => ({ role_id: role.id, permission_id: pid })))
    }

    // ✅ Invalidate cache
    await memoryCache.invalidate(this.getRolesCacheKey())

    return this.getRole(role.id)
  }

  async getRole(roleId: string) {
    const cacheKey = this.getRoleCacheKey(roleId)
    const cached = await memoryCache.get(cacheKey)
    if (cached) return cached

    const { data, error } = await supabase
      .from('roles')
      .select(`${ROLE_COLUMNS}, permissions:role_permissions(permission_id)`)
      .eq('id', roleId)
      .single()

    if (error || !data) throw new DatabaseError('Role not found', error)

    await memoryCache.set(cacheKey, data, 300) // 5 minutes
    return data
  }

  // ⚠️ ONE TRANSACTION (audit F-06, 8 Nov 2026). This used to update the role,
  // DELETE every permission and INSERT the new set — three calls, no error
  // checked. A failure after the DELETE left the role with no permissions and
  // the caller was told it worked. `role_update_with_permissions`
  // (role-permissions-atomic-01) does all of it or none of it.
  async updateRole(id: string, data: UpdateRole) {
    const { error } = await supabase.rpc('role_update_with_permissions', {
      p_role_id: id,
      p_set_name: data.name !== undefined,
      p_name: data.name ?? null,
      p_set_description: data.description !== undefined,
      p_description: data.description ?? null,
      p_permission_ids: data.permissionIds ?? null,
    })

    if (error && isMissingFunctionError(error)) {
      console.error(
        '[permissions] ROLE_ATOMIC_RPC_MISSING — run docs/role-permissions-atomic-01-migration.sql',
      )
      await this.updateRoleInSteps(id, data)
    } else if (error) {
      if ((error.message ?? '').includes('ROLE_NOT_FOUND')) throw new NotFoundError('Role')
      throw new DatabaseError('Failed to update role', error)
    }

    // ✅ Invalidate cache
    await memoryCache.invalidate(this.getRolesCacheKey())
    await memoryCache.invalidate(this.getRoleCacheKey(id))

    return this.getRole(id)
  }

  /**
   * Until role-permissions-atomic-01 runs. Every step is checked, and the new
   * set is written BEFORE the old rows go: a failure leaves the role with too
   * many permissions for a moment, never with none.
   */
  private async updateRoleInSteps(id: string, data: UpdateRole): Promise<void> {
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (data.name !== undefined) updates.name = data.name
    if (data.description !== undefined) updates.description = data.description

    const { error: roleError } = await supabase.from('roles').update(updates).eq('id', id)
    if (roleError) throw new DatabaseError('Failed to update role', roleError)
    if (data.permissionIds === undefined) return

    const wanted = [...new Set(data.permissionIds)]
    const { data: current, error: readError } = await supabase
      .from('role_permissions')
      .select('permission_id')
      .eq('role_id', id)
    if (readError) throw new DatabaseError('Failed to read role permissions', readError)

    const have = new Set((current ?? []).map((row) => String(row.permission_id)))
    const toAdd = wanted.filter((pid) => !have.has(pid))
    const toRemove = [...have].filter((pid) => !wanted.includes(pid))

    if (toAdd.length > 0) {
      const { error } = await supabase
        .from('role_permissions')
        .insert(toAdd.map((pid) => ({ role_id: id, permission_id: pid })))
      if (error) throw new DatabaseError('Failed to add role permissions', error)
    }
    if (toRemove.length > 0) {
      const { error } = await supabase
        .from('role_permissions')
        .delete()
        .eq('role_id', id)
        .in('permission_id', toRemove)
      if (error) throw new DatabaseError('Failed to remove role permissions', error)
    }
  }

  async deleteRole(id: string) {
    const { data: role } = await supabase.from('roles').select('is_system').eq('id', id).single()

    if (role?.is_system) throw new DatabaseError('Cannot delete system role')

    const { error } = await supabase.from('roles').delete().eq('id', id)

    if (error) throw new DatabaseError('Failed to delete role', error)

    // ✅ Invalidate cache
    await memoryCache.invalidate(this.getRolesCacheKey())
    await memoryCache.invalidate(this.getRoleCacheKey(id))

    return { success: true }
  }

  // ─── User Roles ───────────────────────────────────────────────
  async getUserRoles(userId: string) {
    const cacheKey = this.getUserRolesCacheKey(userId)
    const cached = await memoryCache.get(cacheKey)
    if (cached) return cached

    const { data, error } = await supabase
      .from('user_roles')
      .select(`${USER_ROLE_COLUMNS}, role:roles(${ROLE_MINIMAL})`)
      .eq('user_id', userId)

    if (error) throw new DatabaseError('Failed to fetch user roles', error)

    const result = data || []
    await memoryCache.set(cacheKey, result, 120) // 2 minutes
    return result
  }

  async assignRole(data: AssignRole) {
    const { data: existing } = await supabase
      .from('user_roles')
      .select('id')
      .eq('user_id', data.userId)
      .eq('role_id', data.roleId)
      .single()

    if (existing) throw new DatabaseError('User already has this role')

    const { data: userRole, error } = await supabase
      .from('user_roles')
      .insert({ user_id: data.userId, role_id: data.roleId })
      .select(USER_ROLE_COLUMNS)
      .single()

    if (error || !userRole) throw new DatabaseError('Failed to assign role', error)

    // ✅ Invalidate cache
    await this.invalidateUserCache(data.userId)

    return userRole
  }

  async removeRole(data: RemoveRole) {
    const { error } = await supabase
      .from('user_roles')
      .delete()
      .eq('user_id', data.userId)
      .eq('role_id', data.roleId)

    if (error) throw new DatabaseError('Failed to remove role', error)

    // ✅ Invalidate cache
    await this.invalidateUserCache(data.userId)

    return { success: true }
  }

  // ─── Permissions Check — OPTIMIZED ────────────────────────────
  /**
   * Does this user hold this permission IN THIS WORKSPACE?
   *
   * ⚠️ PHASE E — `workspaceId` is new and is not optional.
   *
   * This filtered on `user_id` alone. `user_roles.workspace_id` has existed
   * since the base schema and was ignored, so a person who is an Accountant in
   * one business carried that permission into every other business they belong
   * to. `workspace_id` is the only tenancy boundary in this codebase and
   * `user_id` is never a filter on its own (rule 1).
   *
   * It was not on the enforcement path, which is the only reason this was not
   * an active breach. Phase E is the change that puts it there.
   */
  async hasPermission(
    workspaceId: string,
    userId: string,
    permissionCode: string,
  ): Promise<boolean> {
    const cacheKey = this.getHasPermissionCacheKey(workspaceId, userId, permissionCode)
    const cached = await memoryCache.get(cacheKey)
    if (cached !== null) return cached as boolean

    // ✅ یک کوئری با JOIN به جای ۳ کوئری
    const { data, error } = await supabase
      .from('user_roles')
      .select(
        `
        role_id,
        role_permissions!inner (
          permission_id,
          permissions!inner (
            code
          )
        )
      `,
      )
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)

    if (error || !data || data.length === 0) {
      await memoryCache.set(cacheKey, false, 60)
      return false
    }

    // ✅ بررسی وجود permission در داده‌های برگشتی
    let hasPermission = false
    for (const item of data) {
      for (const rp of rowsOf(rowOf(item)?.role_permissions)) {
        const perm = rowOf(rp.permissions) ?? {}
        if (perm.code === permissionCode) {
          hasPermission = true
          break
        }
      }
      if (hasPermission) break
    }

    await memoryCache.set(cacheKey, hasPermission, 60) // 1 minute
    return hasPermission
  }

  /** Every permission this user holds in this workspace. Scoped, as above. */
  async getUserPermissions(workspaceId: string, userId: string) {
    const cacheKey = this.getUserPermissionsCacheKey(workspaceId, userId)
    const cached = await memoryCache.get(cacheKey)
    if (cached) return cached

    // ✅ یک کوئری با JOIN به جای ۳ کوئری
    const { data, error } = await supabase
      .from('user_roles')
      .select(
        `
        role_id,
        role_permissions!inner (
          permission_id,
          permissions!inner (
            ${PERMISSION_COLUMNS}
          )
        )
      `,
      )
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)

    if (error || !data) {
      await memoryCache.set(cacheKey, [], 60)
      return []
    }

    // ✅ استخراج permissions از داده‌های برگشتی
    const permissionMap = new Map<string, PermissionRow>()
    for (const item of data) {
      for (const rp of rowsOf(rowOf(item)?.role_permissions)) {
        const perm = rowOf(rp.permissions)
        const id = rowText(perm?.id)
        if (perm && id && !permissionMap.has(id)) {
          permissionMap.set(id, {
            id,
            code: String(perm.code ?? ''),
            name: String(perm.name ?? ''),
            resource: String(perm.resource ?? ''),
            action: String(perm.action ?? ''),
          })
        }
      }
    }

    const result = Array.from(permissionMap.values()).sort((a, b) =>
      (a.resource || '').localeCompare(b.resource || ''),
    )

    await memoryCache.set(cacheKey, result, 120) // 2 minutes
    return result
  }

  // ─── Get User Role IDs ────────────────────────────────────────
  async getUserRoleIds(workspaceId: string, userId: string): Promise<string[]> {
    const cacheKey = `permissions:${workspaceId}:role_ids:${userId}`
    const cached = await memoryCache.get(cacheKey)
    if (cached) return cached as string[]

    const { data, error } = await supabase
      .from('user_roles')
      .select('role_id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)

    if (error || !data) return []

    const result = rowsOf(data).map((r) => String(r.role_id))
    await memoryCache.set(cacheKey, result, 120)
    return result
  }

  // ─── Invalidate Cache ─────────────────────────────────────────
  private async invalidateUserCache(userId: string) {
    await memoryCache.invalidate(this.getUserRolesCacheKey(userId))

    // ⚠️ PHASE E — the permission keys now start with the workspace, so this
    // clears the whole `permissions:` prefix rather than naming each key.
    //
    // Building the exact keys here would mean knowing every workspace the user
    // belongs to, and getting that list wrong leaves a stale AUTHORIZATION
    // answer cached — the precise mismatch between key construction and
    // invalidation that lesson 5 records. A broader invalidation costs a few
    // cache misses; a missed one grants a permission that was revoked.
    await memoryCache.invalidate('permissions')
  }
}

export default PermissionService
