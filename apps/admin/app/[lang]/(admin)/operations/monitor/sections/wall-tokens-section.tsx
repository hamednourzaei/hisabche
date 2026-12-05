'use client'

// The wall tokens. The token is shown exactly once, right after it is created;
// the form drafts and the copy state belong to this card.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Badge,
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
  type TableColumn,
} from '@/components/ui'
import { useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime, UNKNOWN_VALUE } from '@/lib/admin-format'
import type { WallTokenItem } from '@/hooks/use-admin-monitor'

export interface WallTokenDraft {
  label: string
  expiresAt: string
  ipCidr: string
}

export function WallTokensSection({
  tokens,
  isLoading,
  createdToken,
  onRequestCreate,
  onRequestRevoke,
}: {
  tokens: { tokens: WallTokenItem[] } | undefined
  isLoading: boolean
  createdToken: string | null
  onRequestCreate: (draft: WallTokenDraft) => void
  onRequestRevoke: (token: WallTokenItem) => void
}) {
  const t = useTranslations()
  const locale = useAdminLocale()
  const tableT = useAdminTableT()
  const tokensLoading = isLoading
  const [draft, setDraft] = useState<WallTokenDraft>({ label: '', expiresAt: '', ipCidr: '' })
  const [copied, setCopied] = useState(false)

  const tokenColumns: TableColumn<WallTokenItem>[] = [
    {
      id: 'label',
      labelKey: 'admin.operations.monitor.tokenLabel',
      locked: true,
      render: (row) => <span className="font-medium text-foreground">{row.label}</span>,
      sortValue: (row) => row.label,
    },
    {
      id: 'state',
      labelKey: 'admin.operations.monitor.tokenState',
      render: (row) => (
        <Badge
          variant={
            row.state === 'active' ? 'default' : row.state === 'revoked' ? 'destructive' : 'outline'
          }
        >
          {t(`admin.operations.monitor.token.${row.state}`)}
        </Badge>
      ),
      sortValue: (row) => row.state,
    },
    {
      id: 'expires',
      labelKey: 'admin.operations.monitor.tokenExpires',
      showFrom: 'md',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {adminDateTime(row.expiresAt, locale)}
        </span>
      ),
      sortValue: (row) => row.expiresAt,
    },
    {
      id: 'lastUsed',
      labelKey: 'admin.operations.monitor.tokenLastUsed',
      showFrom: 'lg',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {row.lastUsedAt ? adminDateTime(row.lastUsedAt, locale) : UNKNOWN_VALUE}
        </span>
      ),
      sortValue: (row) => row.lastUsedAt ?? '',
    },
    {
      id: 'actions',
      labelKey: 'admin.operations.monitor.actions',
      align: 'end',
      locked: true,
      render: (row) =>
        row.state === 'active' ? (
          <Button variant="destructive" size="sm" onClick={() => onRequestRevoke(row)}>
            {t('admin.operations.monitor.revoke')}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">{UNKNOWN_VALUE}</span>
        ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── Wall tokens ─────────────────────────────────────────── */}
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.operations.monitor.wallTokens')}</CardTitle>
          <CardDescription>{t('admin.operations.monitor.wallTokensDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {createdToken && (
            <div className="space-y-2 rounded-xl border border-border p-3">
              <p className="text-sm font-medium text-foreground">
                {t('admin.operations.monitor.tokenOnce')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code
                  dir="ltr"
                  className="max-w-full overflow-x-auto rounded bg-muted px-2 py-1 text-xs"
                >
                  {createdToken}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard.writeText(createdToken).then(() => setCopied(true))
                  }}
                >
                  {copied
                    ? t('admin.operations.monitor.copied')
                    : t('admin.operations.monitor.copyToken')}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {t('admin.operations.monitor.wallHint')}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="wall-token-label">{t('admin.operations.monitor.tokenLabel')}</Label>
              <Input
                id="wall-token-label"
                value={draft.label}
                maxLength={80}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, label: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wall-token-expiry">
                {t('admin.operations.monitor.tokenExpires')}
              </Label>
              <Input
                id="wall-token-expiry"
                type="datetime-local"
                dir="ltr"
                value={draft.expiresAt}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, expiresAt: event.target.value }))
                }
              />
              <p className="text-xs text-[hsl(var(--fg-tertiary))]">
                {t('admin.operations.monitor.tokenExpiryHint')}
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="wall-token-cidr">{t('admin.operations.monitor.tokenIp')}</Label>
              <Input
                id="wall-token-cidr"
                dir="ltr"
                placeholder="203.0.113.0/24"
                value={draft.ipCidr}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, ipCidr: event.target.value }))
                }
              />
            </div>
          </div>

          <Button
            size="sm"
            disabled={draft.label.trim() === ''}
            onClick={() => onRequestCreate(draft)}
          >
            {t('admin.operations.monitor.createToken')}
          </Button>

          {tokensLoading ? (
            <Skeleton className="h-24 rounded-xl" />
          ) : (
            <DataTable
              tableId="admin-wall-tokens"
              t={tableT}
              rows={tokens?.tokens ?? []}
              columns={tokenColumns}
              rowKey={(row) => row.id}
              caption={t('admin.operations.monitor.wallTokens')}
              minWidthClass="min-w-[640px]"
              emptyState={<EmptyState title={t('admin.operations.monitor.noTokens')} />}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
