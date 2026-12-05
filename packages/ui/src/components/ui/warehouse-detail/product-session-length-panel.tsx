'use client'

// ============================================
// A service's usual length (owner, 5 Dec 2026). The calendar's booking form
// ends a booking at start + this; onboarding writes it with the first service.
// Services and packages only — the container never mounts it for goods, and the
// server refuses a length on goods anyway. Blank clears it (NULL = not stated).
// Mount with `key={productId + current}` so a fresh value starts a fresh field.
// ============================================

import { useState } from 'react'
import { apiErrorMessage, useUpdateProduct } from '@hisabche/api'
import { parseSessionMinutes } from '../../../lib/session-minutes'

import { Button } from '../button'
import { Input } from '../input'

export interface ProductSessionLengthPanelProps {
  t: (key: string, fallback?: string) => string
  productId: string
  /** The stored length in minutes; null when not stated. */
  current: number | null
}

export function ProductSessionLengthPanel({
  t,
  productId,
  current,
}: ProductSessionLengthPanelProps) {
  const update = useUpdateProduct()
  const [value, setValue] = useState(current === null ? '' : String(current))
  const [message, setMessage] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)
  const minutes = parseSessionMinutes(value)

  const save = () => {
    if (minutes === undefined) return
    setMessage(null)
    update.mutate(
      { id: productId, sessionDurationMin: minutes },
      {
        onSuccess: () => setMessage({ tone: 'ok', text: t('product.sessionLengthSaved') }),
        onError: (cause) =>
          setMessage({
            tone: 'error',
            text: apiErrorMessage(cause, t('product.sessionLengthSaveFailed')),
          }),
      },
    )
  }

  return (
    <section
      data-guide="product-session-length"
      className="space-y-2 rounded-xl border border-[hsl(var(--border-default))] p-4"
    >
      <h3 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
        {t('product.sessionLength')}
      </h3>
      <p className="text-xs text-[hsl(var(--fg-secondary))]">{t('product.sessionLengthHint')}</p>
      <div className="flex flex-wrap items-start gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="numeric"
          aria-label={t('product.sessionLength')}
          aria-invalid={minutes === undefined}
          placeholder={t('product.sessionLengthPlaceholder')}
          className="min-h-[44px] max-w-[160px]"
        />
        <Button
          type="button"
          variant="outline"
          disabled={minutes === undefined || update.isPending}
          onClick={save}
        >
          {t('product.sessionLengthSave')}
        </Button>
      </div>
      {minutes === undefined ? (
        <p className="text-xs text-[hsl(var(--color-destructive))]">
          {t('product.sessionLengthInvalid')}
        </p>
      ) : null}
      {message ? (
        <p
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={
            message.tone === 'error'
              ? 'text-xs text-[hsl(var(--color-destructive))]'
              : 'text-xs text-[hsl(var(--color-success))]'
          }
        >
          {message.text}
        </p>
      ) : null}
    </section>
  )
}
