'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient, apiErrorMessage } from '@hisabche/api'

import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'

/**
 * Plan limits — per plan, and per workspace (which wins).
 *
 *   GET/PUT /admin/plan-limits[/:plan]
 *   GET/PUT /admin/workspace-limits/:workspaceId
 *
 * A field left EMPTY is not sent: that layer inherits. «Unlimited» sends null.
 * AI questions cannot be unlimited — the server refuses it too.
 */
// ⚠️ Every key of `LIMIT_KEYS` (backend/src/services/plan-limit-defaults.ts).
// A key the server accepts but this list omits is a ceiling no administrator
// can ever set — `invoicesDaily` was exactly that: the paid plans' 500/1000/1500
// per-day invoice cap showed as part of the defaults and could not be changed.
type Key =
  'invoices' | 'invoicesDaily' | 'users' | 'aiMonthly' | 'publicLinksEnabled' | 'publicLinks'
const KEYS: Key[] = [
  'invoices',
  'invoicesDaily',
  'users',
  'aiMonthly',
  'publicLinksEnabled',
  'publicLinks',
]
type Values = Partial<Record<Key, number | null>>
interface PlanRow {
  plan: string
  defaults: Record<Key, number | null>
  settings: Values
}

/** Form state per field: '' = inherit, 'unlimited', or a number as text. */
type Field = string

function toFields(values: Values): Record<Key, Field> {
  const out = {} as Record<Key, Field>
  for (const key of KEYS) {
    const v = values[key]
    out[key] = v === undefined ? '' : v === null ? 'unlimited' : String(v)
  }
  return out
}

function toPatch(fields: Record<Key, Field>): Values {
  const out: Values = {}
  for (const key of KEYS) {
    const f = fields[key].trim()
    if (f === '') continue
    out[key] = f === 'unlimited' ? null : Number(f)
  }
  return out
}

function LimitFields({
  fields,
  onChange,
  defaults,
}: {
  fields: Record<Key, Field>
  onChange: (next: Record<Key, Field>) => void
  defaults?: Record<Key, number | null> | undefined
}) {
  const t = useTranslations()
  const numericKeys: Key[] = ['invoices', 'invoicesDaily', 'users', 'aiMonthly', 'publicLinks']
  const accessLabel = (val: number | null | undefined) => {
    if (val === 0) return t('admin.limits.publicLinksModeDisabled')
    if (val === 2) return t('admin.limits.publicLinksModeEnterprise')
    return t('admin.limits.publicLinksModeEnabled')
  }
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {numericKeys.map((key) => (
        <label key={key} className="space-y-1 text-sm">
          <span className="block text-xs text-muted-foreground">{t(`admin.limits.${key}`)}</span>
          <Input
            type="number"
            min={0}
            step={1}
            disabled={fields[key] === 'unlimited'}
            value={fields[key] === 'unlimited' ? '' : fields[key]}
            placeholder={
              defaults
                ? t('admin.limits.default', {
                    value:
                      defaults[key] === null
                        ? t('admin.limits.unlimitedValue')
                        : String(defaults[key]),
                  })
                : ''
            }
            onChange={(event) => onChange({ ...fields, [key]: event.target.value })}
          />
          {key !== 'aiMonthly' ? (
            <span className="flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={fields[key] === 'unlimited'}
                onChange={(event) =>
                  onChange({ ...fields, [key]: event.target.checked ? 'unlimited' : '' })
                }
              />
              {t('admin.limits.unlimited')}
            </span>
          ) : null}
        </label>
      ))}
      <div className="space-y-1 text-sm">
        <span className="block text-xs text-muted-foreground">
          {t('admin.limits.publicLinksEnabled')}
        </span>
        <Select
          value={fields.publicLinksEnabled === '' ? 'inherit' : fields.publicLinksEnabled}
          onValueChange={(value) =>
            onChange({ ...fields, publicLinksEnabled: value === 'inherit' ? '' : value })
          }
        >
          <SelectTrigger className="h-9 w-full rounded-md text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="inherit">
              {defaults
                ? t('admin.limits.default', { value: accessLabel(defaults.publicLinksEnabled) })
                : t('admin.limits.inherit')}
            </SelectItem>
            <SelectItem value="1">{t('admin.limits.publicLinksModeEnabled')}</SelectItem>
            <SelectItem value="0">{t('admin.limits.publicLinksModeDisabled')}</SelectItem>
            <SelectItem value="2">{t('admin.limits.publicLinksModeEnterprise')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

function PlanRowEditor({ row }: { row: PlanRow }) {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const [fields, setFields] = useState(() => toFields(row.settings))
  // New saved settings → fresh fields; during render, against the last settings taken.
  const [fieldsFrom, setFieldsFrom] = useState(row.settings)
  if (row.settings !== fieldsFrom) {
    setFieldsFrom(row.settings)
    setFields(toFields(row.settings))
  }
  const save = useMutation({
    mutationFn: async () => {
      await apiClient.put(`/admin/plan-limits/${row.plan}`, toPatch(fields))
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'plan-limits'] }),
  })
  return (
    <form
      className="space-y-2 rounded-xl border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate()
      }}
    >
      <h3 className="text-sm font-medium">{t(`admin.plan.${row.plan}`)}</h3>
      <LimitFields fields={fields} onChange={setFields} defaults={row.defaults} />
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={save.isPending}>
          {t('admin.limits.save')}
        </Button>
        {save.isSuccess ? (
          <span className="text-xs text-[hsl(var(--color-success))]">
            {t('admin.limits.saved')}
          </span>
        ) : null}
        {save.isError ? (
          <span role="alert" className="text-xs text-destructive">
            {apiErrorMessage(save.error, t('admin.error.generic'))}
          </span>
        ) : null}
      </div>
    </form>
  )
}

export function PlanLimitsPanel() {
  const t = useTranslations()
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'plan-limits'],
    queryFn: async ({ signal }) => {
      const { data: body } = await apiClient.get('/admin/plan-limits', { signal })
      return body as { configured: boolean; plans: PlanRow[] }
    },
  })

  return (
    <Card className="space-y-3 p-4" data-plan-limits="">
      <h2 className="text-sm font-semibold">{t('admin.limits.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('admin.limits.hint')}</p>

      {isLoading ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : null}

      {isError && !isLoading ? (
        <ErrorState
          message={apiErrorMessage(error, t('admin.error.generic'))}
          onRetry={() => void refetch()}
        />
      ) : null}

      {data && !data.configured ? (
        <p className="rounded-lg border border-[hsl(var(--color-warning)/0.4)] bg-[hsl(var(--color-warning)/0.1)] p-2 text-xs">
          {t('admin.limits.notConfigured')}
        </p>
      ) : null}

      {data?.configured && data.plans.length === 0 ? (
        <EmptyState title={t('admin.limits.emptyPlans')} />
      ) : null}

      {data?.plans.map((row) => (
        <PlanRowEditor key={row.plan} row={row} />
      ))}
      <WorkspaceLimits />
    </Card>
  )
}

function WorkspaceLimits() {
  const t = useTranslations()
  const [workspaceId, setWorkspaceId] = useState('')
  const [loaded, setLoaded] = useState<string | null>(null)
  const [fields, setFields] = useState(() => toFields({}))
  const [note, setNote] = useState('')

  const load = useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.get(`/admin/workspace-limits/${id}`)
      return data as { limits: Values; note: string | null }
    },
    onSuccess: (data, id) => {
      setFields(toFields(data.limits))
      setNote(data.note ?? '')
      setLoaded(id)
    },
  })
  const save = useMutation({
    mutationFn: async () => {
      await apiClient.put(`/admin/workspace-limits/${loaded}`, { limits: toPatch(fields), note })
    },
  })

  return (
    <div className="space-y-2 rounded-xl border border-dashed border-border p-3">
      <h3 className="text-sm font-medium">{t('admin.limits.workspaceTitle')}</h3>
      <p className="text-xs text-muted-foreground">{t('admin.limits.workspaceHint')}</p>
      <div className="flex flex-wrap gap-2">
        <Input
          dir="ltr"
          value={workspaceId}
          onChange={(event) => setWorkspaceId(event.target.value)}
          placeholder="00000000-0000-0000-0000-000000000000"
          className="w-80 font-mono"
        />
        <Button
          type="button"
          variant="outline"
          disabled={!workspaceId.trim() || load.isPending}
          onClick={() => load.mutate(workspaceId.trim())}
        >
          {t('admin.limits.load')}
        </Button>
      </div>
      {loaded ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault()
            save.mutate()
          }}
        >
          <LimitFields fields={fields} onChange={setFields} />
          <label className="block space-y-1 text-sm">
            <span className="block text-xs text-muted-foreground">{t('admin.limits.note')}</span>
            <Input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={save.isPending}>
              {t('admin.limits.save')}
            </Button>
            {save.isSuccess ? (
              <span className="text-xs text-[hsl(var(--color-success))]">
                {t('admin.limits.saved')}
              </span>
            ) : null}
            {save.isError ? (
              <span role="alert" className="text-xs text-destructive">
                {apiErrorMessage(save.error, t('admin.error.generic'))}
              </span>
            ) : null}
          </div>
        </form>
      ) : null}
      {load.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {apiErrorMessage(load.error, t('admin.error.generic'))}
        </p>
      ) : null}
    </div>
  )
}
