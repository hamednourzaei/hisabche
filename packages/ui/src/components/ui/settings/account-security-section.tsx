'use client'

import { memo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { LogOut, Shield, Trash2 } from 'lucide-react'
import {
  apiErrorMessage,
  useAuthSessions,
  useDeleteAccount,
  useRevokeAllSessions,
} from '@hisabche/api'
import { useAuthStore } from '@hisabche/store'

import { useDateFormat } from '../../../hooks/use-date-format'
import { Button } from '../button'
import { ConfirmDialog } from '../dialog'
import { Input } from '../input'
import { useToast } from '../toast-provider'

const card =
  'rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-4'

export const AccountSecuritySection = memo(function AccountSecuritySection() {
  const t = useTranslations('settings.accountSecurity')
  const { dateTime } = useDateFormat()
  const toast = useToast()
  const logout = useAuthStore((s) => s.logout)

  const sessions = useAuthSessions()
  const revokeAll = useRevokeAllSessions()
  const deleteAccount = useDeleteAccount()

  const [confirmEmail, setConfirmEmail] = useState('')
  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  if (sessions.isLoading) {
    return <div className={card}>{t('loading')}</div>
  }

  if (sessions.isError || !sessions.data) {
    return (
      <div className={card} role="alert">
        <p className="text-sm text-[hsl(var(--color-destructive))]">{t('loadFailed')}</p>
        <Button
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={() => void sessions.refetch()}
        >
          {t('retry')}
        </Button>
      </div>
    )
  }

  const data = sessions.data
  const expectedEmail = (data.email ?? '').trim().toLowerCase()
  const emailMatches =
    expectedEmail.length > 0 && confirmEmail.trim().toLowerCase() === expectedEmail

  const handleRevokeAll = () => {
    revokeAll.mutate(undefined, {
      onSuccess: () => {
        setRevokeDialogOpen(false)
        toast.success(t('revokeSuccess'))
        void logout()
      },
      onError: (err: unknown) => {
        toast.error(apiErrorMessage(err, t('loadFailed')))
      },
    })
  }

  const handleOpenDelete = () => {
    if (!emailMatches) {
      setDeleteError(t('emailMismatchError'))
      return
    }
    setDeleteError(null)
    setDeleteDialogOpen(true)
  }

  const handleConfirmDelete = () => {
    deleteAccount.mutate(
      { confirmEmail: confirmEmail.trim() },
      {
        onSuccess: () => {
          setDeleteDialogOpen(false)
          toast.success(t('deleteSuccess'))
          void logout()
        },
        onError: (err: unknown) => {
          setDeleteDialogOpen(false)
          setDeleteError(apiErrorMessage(err, t('loadFailed')))
        },
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-3`}>
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-[hsl(var(--color-primary))]" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[hsl(var(--fg-primary))]">{t('title')}</h3>
        </div>
        <p className="text-sm text-[hsl(var(--fg-secondary))]">{t('description')}</p>

        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[hsl(var(--fg-tertiary))]">{t('emailLabel')}</dt>
            <dd className="font-medium text-[hsl(var(--fg-primary))]">
              {data.email ?? t('unknownValue')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[hsl(var(--fg-tertiary))]">{t('lastSignInLabel')}</dt>
            <dd className="font-medium text-[hsl(var(--fg-primary))]">
              {data.lastSignInAt ? dateTime(data.lastSignInAt) : t('unknownValue')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[hsl(var(--fg-tertiary))]">{t('createdAtLabel')}</dt>
            <dd className="font-medium text-[hsl(var(--fg-primary))]">
              {data.createdAt ? dateTime(data.createdAt) : t('unknownValue')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[hsl(var(--fg-tertiary))]">{t('currentIpLabel')}</dt>
            <dd className="font-medium tabular-nums text-[hsl(var(--fg-primary))]">
              {data.currentIp ?? t('unknownValue')}
            </dd>
          </div>
        </dl>

        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setRevokeDialogOpen(true)}
            disabled={revokeAll.isPending}
          >
            <LogOut className="h-4 w-4 me-2" aria-hidden="true" />
            {t('revokeAllButton')}
          </Button>
        </div>
      </div>

      <div className={`${card} space-y-3 border-[hsl(var(--color-destructive)/0.35)]`}>
        <div className="flex items-center gap-2">
          <Trash2 className="h-5 w-5 text-[hsl(var(--color-destructive))]" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[hsl(var(--color-destructive))]">
            {t('deleteZoneTitle')}
          </h3>
        </div>
        <p className="text-sm text-[hsl(var(--fg-secondary))]">{t('deleteZoneDesc')}</p>

        {data.blockingWorkspaceCount > 0 ? (
          <p
            role="alert"
            className="rounded-lg border border-[hsl(var(--color-warning)/0.4)] bg-[hsl(var(--color-warning)/0.08)] p-2.5 text-xs text-[hsl(var(--fg-primary))]"
          >
            {t('blockingWorkspacesWarning', { count: data.blockingWorkspaceCount })}
          </p>
        ) : null}

        <div className="space-y-2">
          <label
            htmlFor="delete-account-email-confirm"
            className="block text-xs font-medium text-[hsl(var(--fg-secondary))]"
          >
            {t('confirmEmailLabel')}
          </label>
          <Input
            id="delete-account-email-confirm"
            type="email"
            dir="ltr"
            value={confirmEmail}
            onChange={(e) => {
              setConfirmEmail(e.target.value)
              if (deleteError) setDeleteError(null)
            }}
            placeholder={data.email ?? ''}
          />
          {deleteError ? (
            <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
              {deleteError}
            </p>
          ) : null}
        </div>

        <Button
          type="button"
          variant="destructive"
          onClick={handleOpenDelete}
          disabled={deleteAccount.isPending || data.blockingWorkspaceCount > 0}
        >
          {t('deleteButton')}
        </Button>
      </div>

      <ConfirmDialog
        open={revokeDialogOpen}
        onOpenChange={setRevokeDialogOpen}
        title={t('revokeConfirmTitle')}
        description={t('revokeConfirmDesc')}
        confirmLabel={t('revokeConfirmAction')}
        cancelLabel={t('revokeCancelAction')}
        onConfirm={handleRevokeAll}
        isPending={revokeAll.isPending}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={t('deleteConfirmTitle')}
        description={t('deleteConfirmDesc')}
        confirmLabel={t('deleteConfirmAction')}
        cancelLabel={t('revokeCancelAction')}
        onConfirm={handleConfirmDelete}
        isPending={deleteAccount.isPending}
      />
    </div>
  )
})
AccountSecuritySection.displayName = 'AccountSecuritySection'
