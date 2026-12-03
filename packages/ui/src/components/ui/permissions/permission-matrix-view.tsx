'use client'

// ============================================
// packages/ui/src/components/ui/permissions/permission-matrix-view.tsx
//
// «دسترسی‌ها» — every part of the product down the side, every role across the
// top, and ONE question in each cell: what may a holder of this role do there?
//
//   نمی‌بیند                   the part is not in their menu at all
//   فقط می‌بیند                they can open it and read
//   می‌بیند و تغییر می‌دهد     they can also add and edit
//   کامل                       …and delete / configure, where the part has that
//
// ROLES
//   مالک / مدیر / فروشنده   the three every business has. Editable per business
//                            (the owner's own lock is refused on save, with why).
//   a role you made          «انباردار», «حسابدار شعبه» … Its holder gets EXACTLY
//                            what its column says — it replaces the base role, it
//                            is not added on top. It is what a new employee is given.
//   a shared template        حسابدار، صندوق‌دار … offered only as a starting point
//                            for a new role; it is the platform's row and is not
//                            a column here.
//
// ⚠️ THE ONE THING THIS SCREEN MUST NOT DO: show a control that does nothing.
// It used to — a profile's column said «takes effect on the next request» and
// the server never read it. Every cell here is what `requireCapability` enforces.
//
// RTL: the module column is `text-start`, and the table scrolls in its own
// container so a wide role list never makes the page scroll sideways.
// ============================================

import { memo, useMemo, useState } from 'react'
import { EyeOff, Eye, Lock, Pencil, Plus, Shield, ShieldCheck, Trash2, Users } from 'lucide-react'

import { cn } from '../../../lib/utils'
import { Button } from '../button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../dialog'
import { SelectField } from '../select-field'

export type AccessLevel = 'none' | 'read' | 'write' | 'full'

export interface MatrixModule {
  key: string
  label: string
  levels: AccessLevel[]
}

export interface MatrixRole {
  id: string
  code: string
  name: string
  description: string | null
  isSystem: boolean
  isEnforcedBase: boolean
  workspaceId: string | null
  /** A role this business made. */
  isCustom?: boolean | undefined
  /** A shared starting point — never a column. */
  isTemplate?: boolean | undefined
}

export interface MatrixCell {
  roleId: string
  moduleKey: string
  baseLevel: AccessLevel
  grantedLevel: AccessLevel
  effectiveLevel: AccessLevel
  editable: boolean
}

export interface RoleMember {
  userId: string
  name: string | null
  position: string | null
}

export interface InvoiceCapabilitySpec {
  code: string
  label: string
}

export interface InvoiceCapabilityGrant {
  roleId: string
  capability: string
  enabled: boolean
  editable: boolean
}

interface PermissionMatrixViewProps {
  t: (key: string, fallback?: string) => string
  modules: MatrixModule[]
  roles: MatrixRole[]
  cells: MatrixCell[]
  invoiceCapabilities?: InvoiceCapabilitySpec[] | undefined
  capabilityGrants?: InvoiceCapabilityGrant[] | undefined
  isLoading?: boolean
  isSaving?: boolean
  error?: string | null
  onSetCell: (input: { roleId: string; moduleKey: string; level: AccessLevel }) => void
  onToggleCapability?:
    ((input: { roleId: string; capability: string; enabled: boolean }) => void) | undefined
  onCreateRole?:
    ((input: { name: string; templateRoleId?: string | undefined }) => void) | undefined
  onDeleteRole?: ((roleId: string) => void) | undefined
  isCreatingRole?: boolean | undefined
  onSelectRole?: (roleId: string) => void
  selectedRoleId?: string | null
  roleMembers?: RoleMember[]
}

const LEVEL_LABEL: Record<AccessLevel, string> = {
  none: 'نمی‌بیند',
  read: 'فقط می‌بیند',
  write: 'می‌بیند و تغییر می‌دهد',
  full: 'کامل',
}

const LEVEL_STYLE: Record<AccessLevel, string> = {
  none: 'bg-[hsl(var(--surface-muted))] text-[hsl(var(--fg-tertiary))]',
  read: 'bg-[hsl(var(--color-primary)/0.10)] text-[hsl(var(--color-primary))]',
  write: 'bg-[hsl(var(--color-success)/0.12)] text-[hsl(var(--color-success))]',
  full: 'bg-[hsl(var(--color-warning)/0.14)] text-[hsl(var(--color-warning))]',
}

const LEVEL_ICON = { none: EyeOff, read: Eye, write: Pencil, full: ShieldCheck } as const

/**
 * The level as a person reads it: the HIGHEST rung a module has is «کامل»
 * (live audit #29). «همکاران» and «بهای تمام‌شده» have only a read rung, so
 * the owner — who holds everything — read «فقط مشاهده» there, which says the
 * owner is limited when nothing more exists to hold. The stored value is not
 * touched; only its name and colour.
 */
function shownLevel(level: AccessLevel, levels: readonly AccessLevel[]): AccessLevel {
  return level !== 'none' && level === levels[levels.length - 1] ? 'full' : level
}

const FIELD =
  'min-h-10 rounded-lg border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-base))] px-3 text-sm text-[hsl(var(--fg-primary))] outline-none focus:border-[hsl(var(--color-primary))]'

/** Base roles in the order a person reads them; the business's own roles after. */
const BASE_ORDER = ['owner', 'manager', 'seller']

export const PermissionMatrixView = memo(function PermissionMatrixView({
  t,
  modules,
  roles,
  cells,
  invoiceCapabilities = [],
  capabilityGrants = [],
  isLoading = false,
  isSaving = false,
  error,
  onSetCell,
  onToggleCapability,
  onCreateRole,
  onDeleteRole,
  isCreatingRole = false,
  onSelectRole,
  selectedRoleId,
  roleMembers = [],
}: PermissionMatrixViewProps) {
  // Rendering ~100 cells means ~100 lookups per render; a map makes each O(1).
  const cellByKey = useMemo(() => {
    const map = new Map<string, MatrixCell>()
    for (const cell of cells) map.set(`${cell.roleId}:${cell.moduleKey}`, cell)
    return map
  }, [cells])

  const grantByKey = useMemo(() => {
    const map = new Map<string, InvoiceCapabilityGrant>()
    for (const grant of capabilityGrants) map.set(`${grant.roleId}:${grant.capability}`, grant)
    return map
  }, [capabilityGrants])

  // Columns: the three base roles, then this business's own. Templates are not
  // columns — they cannot be changed here and nobody holds them.
  const columns = useMemo(() => {
    const base = roles
      .filter((role) => role.isEnforcedBase)
      .sort((a, b) => BASE_ORDER.indexOf(a.code) - BASE_ORDER.indexOf(b.code))
    const own = roles.filter((role) => role.isCustom)
    return [...base, ...own]
  }, [roles])
  const templates = useMemo(() => roles.filter((role) => role.isTemplate), [roles])

  const [newRoleOpen, setNewRoleOpen] = useState(false)
  const [name, setName] = useState('')
  const [templateId, setTemplateId] = useState('')

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-xl bg-[hsl(var(--surface-muted))]" />
        ))}
      </div>
    )
  }

  const roleName = (role: MatrixRole) =>
    role.isEnforcedBase ? t(`permissions.baseRole.${role.code}`, role.name) : role.name

  return (
    <div className="space-y-4 pb-20 lg:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Shield className="mt-0.5 size-6 shrink-0 text-[hsl(var(--color-primary))]" aria-hidden />
          <div>
            <h1 className="text-xl font-bold text-[hsl(var(--fg-primary))] sm:text-2xl">
              {t('permissions.title', 'نقش‌ها و دسترسی‌ها')}
            </h1>
            <p className="mt-1 text-sm text-[hsl(var(--fg-secondary))]">
              {t(
                'permissions.subtitle',
                'برای هر نقش مشخص کنید هر بخش را نبیند، فقط ببیند، یا ببیند و تغییر دهد. تغییر هر خانه بلافاصله اعمال می‌شود.',
              )}
            </p>
          </div>
        </div>
        {onCreateRole ? (
          <Button
            type="button"
            onClick={() => setNewRoleOpen(true)}
            className="min-h-[44px] sm:min-h-[36px] shrink-0 rounded-xl bg-[image:var(--gradient-brand)] px-4 text-xs font-bold text-white shadow-sm hover:brightness-110"
          >
            <Plus className="size-4" aria-hidden />
            {t('permissions.newRole', 'نقش جدید')}
          </Button>
        ) : null}
      </div>

      {/* What the four choices mean — said once, above the table. */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-permission-legend="">
        {(['none', 'read', 'write', 'full'] as const).map((level) => {
          const Icon = LEVEL_ICON[level]
          return (
            <li
              key={level}
              className="flex items-start gap-2 rounded-xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-3"
            >
              <span
                className={cn(
                  'inline-flex size-7 shrink-0 items-center justify-center rounded-full',
                  LEVEL_STYLE[level],
                )}
              >
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[hsl(var(--fg-primary))]">
                  {t(`permissions.level.${level}`, LEVEL_LABEL[level])}
                </span>
                <span className="block text-xs text-[hsl(var(--fg-secondary))]">
                  {t(`permissions.levelHint.${level}`, '')}
                </span>
              </span>
            </li>
          )
        })}
      </ul>

      {/* A role of your own. */}
      {onCreateRole ? (
        <Dialog open={newRoleOpen} onOpenChange={setNewRoleOpen}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>{t('permissions.newRole', 'نقش جدید')}</DialogTitle>
              <DialogDescription>
                {t(
                  'permissions.newRoleHint',
                  'نقشی برای کسب‌وکار خودتان بسازید — مثلاً «انباردار». کسی که این نقش را بگیرد دقیقاً همان چیزهایی را می‌بیند که در ستون آن تعیین می‌کنید.',
                )}
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              data-new-role=""
              onSubmit={(event) => {
                event.preventDefault()
                const trimmed = name.trim()
                if (!trimmed) return
                onCreateRole({
                  name: trimmed,
                  ...(templateId ? { templateRoleId: templateId } : {}),
                })
                setName('')
                setTemplateId('')
                setNewRoleOpen(false)
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
                  {t('permissions.roleName', 'نام نقش')}
                  <input
                    name="name"
                    value={name}
                    maxLength={60}
                    onChange={(event) => setName(event.target.value)}
                    className={FIELD}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
                  {t('permissions.startFrom', 'شروع از')}
                  <SelectField
                    value={templateId}
                    onChange={setTemplateId}
                    data-field="templateRoleId"
                    options={[
                      {
                        value: '',
                        label: t('permissions.startEmpty', 'خالی (هیچ بخشی را نمی‌بیند)'),
                      },
                      ...templates.map((role) => ({ value: role.id, label: role.name })),
                      ...columns
                        .filter((role) => role.isCustom)
                        .map((role) => ({ value: role.id, label: role.name })),
                    ]}
                    className={FIELD}
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setNewRoleOpen(false)}>
                  {t('common.cancel', 'انصراف')}
                </Button>
                <Button
                  type="submit"
                  disabled={isCreatingRole || name.trim().length === 0}
                  className="min-h-[44px] sm:min-h-[36px] rounded-xl bg-[image:var(--gradient-brand)] px-5 text-sm font-bold text-white shadow-sm hover:brightness-110"
                >
                  <Plus className="size-4" aria-hidden />
                  {t('permissions.createRole', 'ساخت نقش')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      {error && (
        <p className="text-sm text-[hsl(var(--color-destructive))]" role="alert">
          {error}
        </p>
      )}

      {/* Its own scroll container: a wide role list must never make the PAGE
          scroll sideways. */}
      <div className="overflow-x-auto rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))]">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[hsl(var(--border-default))]">
              <th className="p-3 text-start font-semibold text-[hsl(var(--fg-primary))]">
                {t('permissions.part', 'بخش')}
              </th>
              {columns.map((role) => (
                <th key={role.id} className="p-3 text-start font-semibold">
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectRole?.(role.id)}
                      className={cn(
                        'flex items-center gap-1.5 whitespace-nowrap rounded-md px-1 py-0.5 transition-colors hover:bg-[hsl(var(--surface-muted))]',
                        selectedRoleId === role.id && 'bg-[hsl(var(--surface-muted))]',
                      )}
                      title={role.description ?? undefined}
                    >
                      <span className="text-[hsl(var(--fg-primary))]">{roleName(role)}</span>
                    </button>
                    {role.isCustom && onDeleteRole ? (
                      <button
                        type="button"
                        onClick={() => onDeleteRole(role.id)}
                        disabled={isSaving}
                        aria-label={`${t('permissions.deleteRole', 'حذف نقش')}: ${role.name}`}
                        title={t('permissions.deleteRole', 'حذف نقش')}
                        className="inline-flex size-7 items-center justify-center rounded-md text-[hsl(var(--fg-tertiary))] hover:bg-[hsl(var(--color-destructive)/0.1)] hover:text-[hsl(var(--color-destructive))] disabled:opacity-50"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    ) : null}
                  </span>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {modules.map((module) => (
              <tr
                key={module.key}
                className="border-b border-[hsl(var(--border-default))] last:border-0"
              >
                <td className="p-3 text-start font-medium text-[hsl(var(--fg-primary))]">
                  {t(`permissions.module.${module.key}`, module.label)}
                </td>

                {columns.map((role) => {
                  const cell = cellByKey.get(`${role.id}:${module.key}`)
                  if (!cell) return <td key={role.id} className="p-3" />

                  // A base role's cell is what is enforced for it in this
                  // business; a role of your own is exactly its grant.
                  const locked = !cell.editable
                  const current = role.isEnforcedBase ? cell.effectiveLevel : cell.grantedLevel

                  return (
                    <td key={role.id} className="p-3">
                      {locked ? (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium',
                            LEVEL_STYLE[shownLevel(cell.effectiveLevel, module.levels)],
                          )}
                          title={t('permissions.lockedCell', 'این خانه قابل تغییر نیست.')}
                        >
                          <Lock className="size-3" aria-hidden />
                          {t(
                            `permissions.level.${shownLevel(cell.effectiveLevel, module.levels)}`,
                            LEVEL_LABEL[shownLevel(cell.effectiveLevel, module.levels)],
                          )}
                        </span>
                      ) : (
                        <SelectField
                          value={current}
                          onChange={(value) =>
                            onSetCell({
                              roleId: role.id,
                              moduleKey: module.key,
                              level: value as AccessLevel,
                            })
                          }
                          data-field={`${role.id}:${module.key}`}
                          options={module.levels.map((level) => ({
                            value: level,
                            label: t(
                              `permissions.level.${shownLevel(level, module.levels)}`,
                              LEVEL_LABEL[shownLevel(level, module.levels)],
                            ),
                          }))}
                          className={cn(
                            'whitespace-nowrap rounded-full border-0 px-2.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[hsl(var(--color-primary)/0.4)]',
                            LEVEL_STYLE[shownLevel(current, module.levels)],
                          )}
                          disabled={isSaving}
                        />
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Granular invoice permissions: create, edit, delete, credit override. */}
      {invoiceCapabilities.length > 0 && columns.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))]">
          <div className="border-b border-[hsl(var(--border-default))] px-4 py-3">
            <h2 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
              {t(
                'permissions.invoiceGranularTitle',
                'تنظیمات جزئی دسترسی‌های فاکتور (صدور، ویرایش، حذف، سقف اعتبار)',
              )}
            </h2>
            <p className="mt-0.5 text-xs text-[hsl(var(--fg-tertiary))]">
              {t(
                'permissions.invoiceGranularSubtitle',
                'مالک کسب‌وکار می‌تواند هر یک از عملیات فاکتور را به صورت جداگانه برای هر نقش فعال یا غیرفعال کند.',
              )}
            </p>
          </div>
          <table className="w-full min-w-[540px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[hsl(var(--border-default))] bg-[hsl(var(--surface-muted)/0.5)]">
                <th className="px-4 py-3 text-start text-xs font-semibold text-[hsl(var(--fg-secondary))]">
                  {t('permissions.invoiceActionColumn', 'عملیات فاکتور')}
                </th>
                {columns.map((role) => (
                  <th
                    key={role.id}
                    className="px-3 py-3 text-center text-xs font-semibold text-[hsl(var(--fg-primary))]"
                  >
                    {roleName(role)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoiceCapabilities.map((cap) => (
                <tr
                  key={cap.code}
                  className="border-b border-[hsl(var(--border-default))] last:border-b-0"
                >
                  <td className="px-4 py-3 text-start font-medium text-[hsl(var(--fg-primary))]">
                    {t(`permissions.invoiceCap.${cap.code}`, cap.label)}
                  </td>
                  {columns.map((role) => {
                    const grant = grantByKey.get(`${role.id}:${cap.code}`)
                    const enabled = grant?.enabled ?? false
                    const editable = (grant?.editable ?? false) && Boolean(onToggleCapability)
                    return (
                      <td key={role.id} className="px-3 py-2 text-center">
                        {!editable ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[hsl(var(--surface-muted))] px-2.5 py-1 text-xs font-medium text-[hsl(var(--fg-secondary))]">
                            <Lock className="size-3" aria-hidden />
                            {enabled
                              ? t('permissions.enabled', 'فعال')
                              : t('permissions.disabled', 'غیرفعال')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              onToggleCapability?.({
                                roleId: role.id,
                                capability: cap.code,
                                enabled: !enabled,
                              })
                            }
                            className={cn(
                              'inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                              enabled
                                ? 'bg-[hsl(var(--color-success)/0.14)] text-[hsl(var(--color-success))] hover:bg-[hsl(var(--color-success)/0.22)]'
                                : 'bg-[hsl(var(--surface-muted))] text-[hsl(var(--fg-tertiary))] hover:bg-[hsl(var(--surface-muted)/0.8)]',
                            )}
                          >
                            {enabled
                              ? t('permissions.enabled', 'فعال')
                              : t('permissions.disabled', 'غیرفعال')}
                          </button>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Who actually holds the selected role. */}
      {selectedRoleId && (
        <div className="rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[hsl(var(--fg-primary))]">
            <Users className="size-4" aria-hidden />
            {t('permissions.roleMembers', 'کسانی که این نقش را دارند')}
          </h2>

          {roleMembers.length === 0 ? (
            <p className="text-sm text-[hsl(var(--fg-tertiary))]">
              {t('permissions.noRoleMembers', 'هیچ‌کس این نقش را ندارد.')}
            </p>
          ) : (
            <ul className="space-y-1">
              {roleMembers.map((member) => (
                <li key={member.userId} className="flex items-center gap-2 text-sm">
                  <span className="text-[hsl(var(--fg-primary))]">
                    {/* A member with no employee record still appears, with their
                        id — dropping them would make the list quietly wrong about
                        who can do what. */}
                    {member.name || member.userId.slice(0, 8)}
                  </span>
                  {member.position && (
                    <span className="text-xs text-[hsl(var(--fg-tertiary))]">
                      {member.position}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
})
