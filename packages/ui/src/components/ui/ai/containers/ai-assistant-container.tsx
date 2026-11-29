'use client'

// ============================================
// packages/ui/src/components/ui/ai/containers/ai-assistant-container.tsx
//
// The assistant as a PAGE, at its own URL.
//
// ---------------------------------------------------------------------------
// WHY THIS EXISTS ALONGSIDE THE FLOATING BUTTON
//
// `AiAssistantLauncher` opens a popup over whatever screen you are on. That is
// right for «what does this number mean» while looking at the number, and
// wrong for everything else: the popup cannot be linked to, cannot be kept
// open beside another window, loses its thread when the route changes, and on
// a phone covers the page it is about.
//
// A route can be bookmarked, opened in a second window, and reached from the
// menu by someone who never noticed a floating button.
//
// ---------------------------------------------------------------------------
// ⚠️ IT DOES NOT RENDER NOTHING WHEN THERE IS NO PROVIDER
//
// The launcher hides itself entirely when `isConfigured` is false, and that is
// correct for a floating button — advertising a feature the account cannot use
// is worse than not advertising it.
//
// A PAGE cannot do that. Someone navigated here on purpose; a blank screen
// tells them the product is broken. So the unconfigured state is stated, with
// what has to happen and who can do it. That is the whole difference between a
// button that quietly stays away and a page that has to answer for itself.
// ============================================

import * as React from 'react'

import { useLocale, useTranslations } from 'next-intl'
import { formatNumber } from '@hisabche/formatting'
import type { ThreadMessageLike } from '@assistant-ui/react'
import { Sparkles } from 'lucide-react'

import {
  useAiAvailability,
  useAiPipelineSettings,
  useAskAi,
  type AiQuotaExceeded,
} from '@hisabche/api'

import { AiActionTool } from '../ai-action-tool'
import { AiAssistantPanel } from '../ai-assistant-panel'
import { DocumentReadTool } from '../document-read-tool'
import { DocumentTranslateTool } from '../document-translate-tool'
import { cn } from '../../../../lib/utils'
import { SegmentedControl } from '../../segmented-control'
import { aiErrorText } from '../../../../lib/ai-error-text'
import { useActionAvailability } from '../../../../lib/capability'
import { CloudRequiredNotice } from '../../cloud-required-notice'

const ASSISTANT_MODES = ['ask', 'do', 'translate', 'read'] as const
type AssistantMode = (typeof ASSISTANT_MODES)[number]

const MODE_LABEL: Record<AssistantMode, { key: string; fallback: string }> = {
  ask: { key: 'ai.modeAsk', fallback: 'پرسش از دفترها' },
  do: { key: 'ai.modeDo', fallback: 'انجام کار' },
  translate: { key: 'ai.modeTranslate', fallback: 'ترجمه‌ی سند' },
  read: { key: 'ai.modeRead', fallback: 'خواندن سند' },
}

export function AiAssistantContainer() {
  // ⚠️ RESOLVED HERE, NOT PASSED IN. Every other container in this package
  // reads its own strings — the page that renders it is a server component and
  // cannot hand a function across that boundary. Desktop mounts the same
  // component through its next-intl shim.
  const translate = useTranslations()

  /**
   * ⚠️ NON-THROWING. `next-intl`'s `t()` throws on a missing key, and this
   * screen reads a dozen. One absent string would replace the whole assistant
   * with an error boundary — for a missing label.
   */
  const tr = React.useCallback(
    (key: string, fallback?: string): string => {
      try {
        const value = translate(key as Parameters<typeof translate>[0])
        return value && value !== key ? value : (fallback ?? key)
      } catch {
        return fallback ?? key
      }
    },
    [translate],
  )

  const actionAvailability = useActionAvailability('ai.assistant')

  if (actionAvailability.requiresOnline) {
    return (
      <Shell t={tr}>
        <CloudRequiredNotice variant="fullscreen" title={tr('ai.title', 'دستیار هوشمند')} />
      </Shell>
    )
  }

  return <AiAssistantContent tr={tr} />
}

function AiAssistantContent({ tr }: { tr: (key: string, fallback?: string) => string }) {
  const [messages, setMessages] = React.useState<ThreadMessageLike[]>([])
  const [exceeded, setExceeded] = React.useState<AiQuotaExceeded | null>(null)
  // Asking the books, translating a document (#20) or reading a picture of one
  // (#16). Same provider, same allowance.
  const [mode, setMode] = React.useState<AssistantMode>('ask')

  const {
    data: availability,
    isLoading,
    isError: availabilityFailed,
    refetch,
  } = useAiAvailability()
  const ask = useAskAi()
  // «انجام کار» is offered when the business turned it on — or to the owner,
  // who is the one person that can. Nobody else is shown a mode that can only
  // tell them it is off.
  const { data: pipeline } = useAiPipelineSettings()
  const offersActions = pipeline?.enabled === true || pipeline?.canManage === true
  const modes = ASSISTANT_MODES.filter((value) => value !== 'do' || offersActions)

  const send = React.useCallback(
    (text: string) => {
      setExceeded(null)
      setMessages((prev) => [...prev, { role: 'user', content: [{ type: 'text', text }] }])

      ask.mutate(text, {
        onSuccess: (result) => {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: [{ type: 'text', text: result.answer }] },
          ])
        },
        onError: (error) => {
          const quota = (error as Error & { quotaExceeded?: AiQuotaExceeded }).quotaExceeded
          if (quota) {
            // ⚠️ NOT appended to the thread. Running out of questions is not an
            // ANSWER, and putting it in the transcript would make it read as
            // though the assistant said it.
            setExceeded(quota)
            return
          }
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: [{ type: 'text', text: aiErrorText(error, tr) }],
            },
          ])
        },
      })
    },
    [ask, tr],
  )

  // ─── Not ready yet ───
  if (isLoading) {
    return (
      <Shell t={tr}>
        <div className="flex flex-1 items-center justify-center">
          <span className="text-sm text-[hsl(var(--fg-tertiary))]">
            {tr('common.loading', 'در حال بارگذاری…')}
          </span>
        </div>
      </Shell>
    )
  }

  // ─── The server did not answer ───
  // ⚠️ Not «not configured» (QA-AI-DOWN): a server that is down and a provider
  // nobody set up are two different messages for two different people.
  if (availabilityFailed) {
    return (
      <Shell t={tr}>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md space-y-3 text-center">
            <h2 className="text-base font-semibold text-[hsl(var(--fg-primary))]">
              {tr('ai.serverDownTitle', 'دستیار در دسترس نیست')}
            </h2>
            <p className="text-sm leading-relaxed text-[hsl(var(--fg-secondary))]">
              {tr(
                'ai.serverDown',
                'سرور دستیار همین حالا در دسترس نیست. اتصال را بررسی کنید و کمی بعد دوباره بپرسید.',
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-[var(--radius-md)] border border-[hsl(var(--border-default))] px-3 py-1.5 text-sm text-[hsl(var(--fg-primary))] hover:bg-[hsl(var(--surface-muted))]"
            >
              {tr('common.retry', 'تلاش دوباره')}
            </button>
          </div>
        </div>
      </Shell>
    )
  }

  // ─── No provider ───
  if (!availability?.isConfigured) {
    return (
      <Shell t={tr}>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md text-center">
            <div
              className={cn(
                'mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl',
                'bg-[hsl(var(--color-primary)/0.10)]',
              )}
            >
              <Sparkles className="size-6 text-[hsl(var(--color-primary))]" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-[hsl(var(--fg-primary))]">
              {tr('ai.notConfiguredTitle', 'دستیار هنوز فعال نشده است')}
            </h2>
            {/* ⚠️ Says WHO can fix it. «Not configured» on its own sends the
                person looking through their own settings for a switch that is
                not there — the provider is set by the platform, not by the
                workspace. */}
            <p className="mt-2 text-sm leading-relaxed text-[hsl(var(--fg-secondary))]">
              {tr(
                'ai.notConfiguredBody',
                'برای فعال شدن دستیار، مدیر سامانه باید ارائه‌دهنده‌ی هوش مصنوعی را تنظیم کند. تا آن زمان این صفحه کار نمی‌کند.',
              )}
            </p>
          </div>
        </div>
      </Shell>
    )
  }

  // ─── Ready ───
  const quota = availability.quota
  const spent = exceeded !== null

  return (
    <Shell t={tr} remaining={quota?.remaining ?? null} mode={mode} modes={modes} onMode={setMode}>
      {mode === 'do' && offersActions ? (
        <AiActionTool topupContact={availability.topupContact} />
      ) : mode === 'translate' ? (
        <DocumentTranslateTool topupContact={availability.topupContact} />
      ) : mode === 'read' ? (
        <DocumentReadTool topupContact={availability.topupContact} />
      ) : (
        <AiAssistantPanel
          t={tr}
          messages={messages}
          isRunning={ask.isPending}
          onSend={send}
          disabled={spent}
          notice={
            spent ? (
              <p className="text-xs leading-relaxed text-[hsl(var(--color-warning))]">
                {tr('ai.quotaExceeded', 'سهم پرسش‌های شما تمام شده است.')}{' '}
                {availability.topupContact}
              </p>
            ) : undefined
          }
        />
      )}
    </Shell>
  )
}

/** The page frame: title, remaining allowance, and a column that fills the screen. */
function Shell({
  t,
  remaining,
  mode,
  modes,
  onMode,
  children,
}: {
  t: (key: string, fallback?: string) => string
  remaining?: number | null
  /** Given only when the assistant is usable: an unconfigured page has one thing to say. */
  mode?: AssistantMode
  /** The modes this person is offered, in order. */
  modes?: readonly AssistantMode[]
  onMode?: (mode: AssistantMode) => void
  children: React.ReactNode
}) {
  const locale = useLocale()
  return (
    // ⚠️ A FIXED HEIGHT, NOT `min-h`. The transcript scrolls inside itself and
    // the composer stays at the bottom; with `min-h` the page grows instead and
    // the input walks off the end of a long conversation.
    <div className="flex h-[calc(100dvh-11rem)] lg:h-[calc(100dvh-8rem)] flex-col gap-3">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-lg font-bold text-[hsl(var(--fg-primary))]">
          <Sparkles
            className="size-5 shrink-0 text-[hsl(var(--color-primary))]"
            aria-hidden="true"
          />
          {t('ai.title', 'دستیار هوشمند')}
        </h1>

        {/* Real number or nothing. A «—» where a count belongs reads as a
            broken value rather than as an absent one. */}
        {typeof remaining === 'number' ? (
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-xs',
              'bg-[hsl(var(--surface-muted))] text-[hsl(var(--fg-secondary))]',
            )}
          >
            {t('ai.remaining', 'پرسش باقی‌مانده')}:{' '}
            <span className="tabular-nums">{formatNumber(remaining, locale)}</span>
          </span>
        ) : null}
      </header>

      {mode && onMode ? (
        <SegmentedControl
          label={t('ai.title', 'دستیار')}
          options={(modes ?? ASSISTANT_MODES).map((value) => ({
            value,
            label: t(MODE_LABEL[value].key, MODE_LABEL[value].fallback),
          }))}
          value={mode}
          onChange={onMode}
          className="shrink-0"
        />
      ) : null}

      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl',
          'border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))]',
        )}
      >
        {children}
      </div>
    </div>
  )
}

export default AiAssistantContainer
