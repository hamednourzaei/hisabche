'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import {
  useCreateTableServiceSession,
  useCreateTableServiceTable,
  useDeleteTableServiceSession,
  useMyCapabilities,
  useTableServiceSessions,
  useTableServiceTables,
  useUpdateTableServiceSession,
} from '@hisabche/api'
import { PageShellHeader, PageTemplate } from '../page-template'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { ConfirmDialog } from '../dialog'
import { Input } from '../input'

export function TableServiceContainer() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('invoice.read') === true
  const canWrite = caps.can('invoice.create') === true

  const tables = useTableServiceTables(canRead)
  const sessions = useTableServiceSessions(canRead)
  const createTable = useCreateTableServiceTable()
  const createSession = useCreateTableServiceSession()
  const updateSession = useUpdateTableServiceSession()
  const deleteSession = useDeleteTableServiceSession()

  const [tableName, setTableName] = useState('')
  const [capacity, setCapacity] = useState('4')
  const [guests, setGuests] = useState('2')
  const [selectedTableId, setSelectedTableId] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  if (!canRead) {
    return (
      <PageTemplate template="hub">
        <PageShellHeader title={t('tableService.title')} subtitle={t('tableService.subtitle')} />
        <Card>
          <CardContent className="py-8 text-center text-sm text-[hsl(var(--fg-secondary))]">
            {t('common.forbidden')}
          </CardContent>
        </Card>
      </PageTemplate>
    )
  }

  return (
    <PageTemplate template="hub">
      <PageShellHeader title={t('tableService.title')} subtitle={t('tableService.subtitle')} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UtensilsCrossed className="size-4" aria-hidden="true" />
              <span>{t('tableService.tablesTitle')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {canWrite ? (
              <div className="flex gap-2">
                <Input
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  placeholder={t('tableService.tableName')}
                />
                <Input
                  type="number"
                  className="w-24"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
                <Button
                  type="button"
                  disabled={!tableName.trim() || createTable.isPending}
                  onClick={async () => {
                    await createTable.mutateAsync({
                      name: tableName.trim(),
                      capacity: Math.max(1, Number(capacity) || 4),
                    })
                    setTableName('')
                  }}
                >
                  <Plus className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ) : null}
            {(tables.data ?? []).map((tb) => {
              const tid = String(tb.id ?? '')
              return (
                <div
                  key={tid}
                  className="flex items-center justify-between rounded-xl border border-[hsl(var(--border-default))] p-3 text-sm"
                >
                  <span>{String(tb.name ?? tid)}</span>
                  {canWrite ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        className="w-16"
                        value={guests}
                        onChange={(e) => setGuests(e.target.value)}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedTableId(tid)
                          void createSession.mutateAsync({
                            tableId: tid,
                            guests: Math.max(1, Number(guests) || 2),
                          })
                        }}
                      >
                        {t('tableService.openSession')}
                      </Button>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('tableService.sessionsTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(sessions.data ?? []).map((s) => {
              const sid = String(s.id ?? '')
              return (
                <div
                  key={sid}
                  className="flex items-center justify-between rounded-xl border border-[hsl(var(--border-default))] p-3 text-sm"
                >
                  <span>
                    {String(s.table_id ?? selectedTableId)} · {String(s.status ?? 'open')}
                  </span>
                  {canWrite ? (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void updateSession.mutateAsync({ id: sid, status: 'closed' })
                        }
                      >
                        {t('tableService.closeSession')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!selectedTableId}
                        onClick={() =>
                          void updateSession.mutateAsync({
                            id: sid,
                            notes: `table:${selectedTableId}`,
                          })
                        }
                      >
                        {t('tableService.transfer')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => setConfirmDeleteId(sid)}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onOpenChange={(open: boolean) => {
          if (!open) setConfirmDeleteId(null)
        }}
        title={t('tableService.sessionsTitle')}
        description={t('common.confirmDelete')}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          if (confirmDeleteId) void deleteSession.mutateAsync(confirmDeleteId)
          setConfirmDeleteId(null)
        }}
      />
    </PageTemplate>
  )
}
