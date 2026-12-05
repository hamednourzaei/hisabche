'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Input,
  Label,
  Skeleton,
  TableColumn,
} from '@/components/ui'
import {
  useAdminIpAllowlist,
  useAddAdminIpAllowlistEntry,
  useRemoveAdminIpAllowlistEntry,
} from '@/hooks/use-admin-security'
import { type AdminIpAllowlistEntryItem } from '@/hooks/use-admin-security'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'

// ─── TAB 5: ADMIN NETWORK (V63 · S-5) ───────────────────────────────

export function NetworkTabContent() {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const { data, isLoading, isError, refetch } = useAdminIpAllowlist()
  const { mutateAsync: addEntry } = useAddAdminIpAllowlistEntry()
  const { mutateAsync: removeEntry } = useRemoveAdminIpAllowlistEntry()

  const [cidr, setCidr] = useState('')
  const [label, setLabel] = useState('')
  const [pending, setPending] = useState<
    { kind: 'add' } | { kind: 'remove'; entry: AdminIpAllowlistEntryItem } | null
  >(null)
  // Owner, 12 Nov 2026: a removal is a REQUEST until a second admin approves it.
  const [removalProposed, setRemovalProposed] = useState(false)

  const entries = data?.entries ?? []
  const enforced = data?.enforcement === 'enforced'

  const columns: TableColumn<AdminIpAllowlistEntryItem>[] = [
    {
      id: 'cidr',
      labelKey: 'admin.security.allowlist.cidr',
      locked: true,
      render: (entry) => <span className="font-mono text-xs text-foreground">{entry.cidr}</span>,
      sortValue: (entry) => entry.cidr,
    },
    {
      id: 'label',
      labelKey: 'admin.security.allowlist.label',
      render: (entry) => (
        <span className="text-sm text-muted-foreground">{entry.label || UNKNOWN_VALUE}</span>
      ),
    },
    {
      id: 'created',
      labelKey: 'admin.security.createdAt',
      showFrom: 'md',
      render: (entry) => (
        <span className="text-xs tabular-nums text-muted-foreground">
          {adminDateTime(entry.createdAt, locale)}
        </span>
      ),
      sortValue: (entry) => entry.createdAt,
    },
    {
      id: 'actions',
      labelKey: 'admin.security.actions',
      align: 'end',
      locked: true,
      render: (entry) => (
        <Button
          variant="destructive"
          size="sm"
          aria-label={t('admin.security.allowlist.removeFor', { cidr: entry.cidr })}
          onClick={() => setPending({ kind: 'remove', entry })}
        >
          {t('admin.security.allowlist.remove')}
        </Button>
      ),
    },
  ]

  const handleConfirm = async ({
    stepUpTimestamp,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!pending) return
    if (pending.kind === 'add') {
      await addEntry({ cidr: cidr.trim(), label: label.trim(), stepUpTimestamp })
      setCidr('')
      setLabel('')
    } else {
      const result = (await removeEntry({ id: pending.entry.id, stepUpTimestamp })) as
        { pending?: unknown } | undefined
      setRemovalProposed(result?.pending === true)
    }
    setPending(null)
    void refetch()
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.security.allowlist.title')}</CardTitle>
          <CardDescription>
            {enforced
              ? t('admin.security.allowlist.enforcedHint')
              : t('admin.security.allowlist.disabledHint')}
          </CardDescription>
          {removalProposed ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t('admin.security.allowlist.removalProposed')}
            </p>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1">
              <Label htmlFor="allowlist-cidr">{t('admin.security.allowlist.cidr')}</Label>
              <Input
                id="allowlist-cidr"
                value={cidr}
                onChange={(event) => setCidr(event.target.value)}
                placeholder="203.0.113.0/24"
                dir="ltr"
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                {t('admin.security.allowlist.cidrHint')}
              </p>
            </div>
            <div className="flex-1 space-y-1">
              <Label htmlFor="allowlist-label">{t('admin.security.allowlist.label')}</Label>
              <Input
                id="allowlist-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                maxLength={80}
              />
            </div>
            <Button
              type="button"
              disabled={cidr.trim().length === 0}
              onClick={() => setPending({ kind: 'add' })}
            >
              {t('admin.security.allowlist.add')}
            </Button>
          </div>

          {isLoading && (
            <div className="space-y-2">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          )}

          {isError && !isLoading && (
            <ErrorState
              message={t('admin.security.allowlist.error')}
              onRetry={() => void refetch()}
            />
          )}

          {!isLoading && !isError && (
            <DataTable
              tableId="admin-ip-allowlist"
              t={tableT}
              rows={entries}
              columns={columns}
              rowKey={(entry) => entry.id}
              caption={t('admin.security.allowlist.title')}
              minWidthClass="min-w-[600px]"
              emptyState={
                <EmptyState
                  title={t('admin.security.allowlist.empty')}
                  description={t('admin.security.allowlist.emptyHint')}
                />
              }
            />
          )}
        </CardContent>
      </Card>

      <StepUpDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={
          pending?.kind === 'remove'
            ? t('admin.security.allowlist.removeConfirmTitle')
            : t('admin.security.allowlist.addConfirmTitle')
        }
        description={
          pending?.kind === 'remove'
            ? t('admin.security.allowlist.removeConfirmDesc', { cidr: pending.entry.cidr })
            : t('admin.security.allowlist.addConfirmDesc', { cidr: cidr.trim() })
        }
        destructive={pending?.kind === 'remove'}
        confirmLabel={t('admin.security.allowlist.confirm')}
        onConfirm={handleConfirm}
      />
    </div>
  )
}
