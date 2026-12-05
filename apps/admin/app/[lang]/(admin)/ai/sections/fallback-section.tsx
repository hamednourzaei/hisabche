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
  EmptyState,
  Input,
  SelectField,
  Skeleton,
} from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import {
  useAdminAiFallbacks,
  useSaveAdminAiFallbacks,
  type AiFallbackDraft,
  type AiFallbackItem,
} from '@/hooks/use-admin-ai-admin'
import { AI_PROVIDER_OPTIONS, errorText } from './ai-section-shared'

// ─── Section: ordered fallback ───────────────────────────────────────────

function draftFrom(item: AiFallbackItem): AiFallbackDraft {
  return {
    position: item.position,
    provider: item.provider,
    model: item.model,
    baseUrl: item.baseUrl,
    timeoutMs: item.timeoutMs,
    isEnabled: item.isEnabled,
  }
}

export function FallbackSection() {
  const t = useTranslations()
  const { data, isLoading, isError, refetch } = useAdminAiFallbacks()
  const save = useSaveAdminAiFallbacks()
  const [drafts, setDrafts] = useState<AiFallbackDraft[]>([])
  const [stepUpOpen, setStepUpOpen] = useState(false)

  // New server data → fresh drafts; during render, against the last data taken.
  const [draftedFrom, setDraftedFrom] = useState<typeof data | null>(null)
  if (data !== draftedFrom) {
    setDraftedFrom(data)
    setDrafts((data ?? []).map(draftFrom))
  }

  if (isError) {
    return <ErrorState message={t('admin.ai.fallback.loadFailed')} onRetry={() => void refetch()} />
  }

  const update = (index: number, patch: Partial<AiFallbackDraft>): void => {
    setDrafts((current) =>
      current.map((entry, position) => (position === index ? { ...entry, ...patch } : entry)),
    )
  }

  const add = (): void => {
    if (drafts.length >= 9) return
    setDrafts((current) => [
      ...current,
      {
        position: current.length + 1,
        provider: 'openai',
        model: '',
        baseUrl: null,
        timeoutMs: 60_000,
        isEnabled: true,
      },
    ])
  }

  const remove = (index: number): void => {
    setDrafts((current) =>
      current
        .filter((_entry, position) => position !== index)
        .map((entry, position) => ({ ...entry, position: position + 1 })),
    )
  }

  return (
    <>
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('admin.ai.fallback.title')}</CardTitle>
          <CardDescription>{t('admin.ai.fallback.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 rounded-lg" />
              <Skeleton className="h-12 rounded-lg" />
            </div>
          ) : drafts.length === 0 ? (
            <EmptyState
              title={t('admin.ai.fallback.empty')}
              description={t('admin.ai.fallback.emptyHint')}
            />
          ) : (
            <ul className="space-y-3">
              {drafts.map((entry, index) => (
                <li
                  key={`${entry.position}-${index}`}
                  className="rounded-lg border border-[hsl(var(--border-default))] p-3"
                >
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="space-y-1.5">
                      <span className="text-xs text-[hsl(var(--fg-secondary))]">
                        {t('admin.ai.fallback.position', { position: index + 1 })}
                      </span>
                      <SelectField
                        value={entry.provider}
                        onChange={(value) =>
                          update(index, { provider: value as 'anthropic' | 'openai' })
                        }
                        options={AI_PROVIDER_OPTIONS}
                        aria-label={t('admin.ai.provider')}
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-xs text-[hsl(var(--fg-secondary))]">
                        {t('admin.ai.model')}
                      </span>
                      <Input
                        value={entry.model}
                        onChange={(event) => update(index, { model: event.target.value })}
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-xs text-[hsl(var(--fg-secondary))]">
                        {t('admin.ai.fallback.timeout')}
                      </span>
                      <Input
                        type="number"
                        min={1000}
                        max={300000}
                        value={entry.timeoutMs}
                        onChange={(event) =>
                          update(index, { timeoutMs: Number(event.target.value) })
                        }
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-xs text-[hsl(var(--fg-secondary))]">
                        {t('admin.ai.baseUrl')}
                      </span>
                      <Input
                        value={entry.baseUrl ?? ''}
                        onChange={(event) =>
                          update(index, {
                            baseUrl: event.target.value.trim() ? event.target.value.trim() : null,
                          })
                        }
                        placeholder="—"
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-sm text-[hsl(var(--fg-primary))]">
                      <input
                        type="checkbox"
                        checked={entry.isEnabled}
                        onChange={(event) => update(index, { isEnabled: event.target.checked })}
                      />
                      {t('admin.ai.fallback.enabled')}
                    </label>
                    <Button variant="ghost" size="sm" onClick={() => remove(index)}>
                      {t('admin.ai.fallback.remove')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={add} disabled={drafts.length >= 9}>
              {t('admin.ai.fallback.add')}
            </Button>
            <Button
              type="button"
              onClick={() => setStepUpOpen(true)}
              disabled={save.isPending || drafts.some((entry) => !entry.model.trim())}
            >
              {save.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>

          {save.isError ? (
            <p className="text-xs text-[hsl(var(--color-destructive))]" role="alert">
              {errorText(save.error, t('admin.error.generic'))}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <StepUpDialog
        open={stepUpOpen}
        onOpenChange={setStepUpOpen}
        title={t('admin.ai.fallback.confirmTitle')}
        description={t('admin.ai.fallback.confirmDesc', { count: drafts.length })}
        onConfirm={async ({ stepUpTimestamp }) => {
          await save.mutateAsync({ entries: drafts, stepUpTimestamp })
          setStepUpOpen(false)
        }}
      />
    </>
  )
}
