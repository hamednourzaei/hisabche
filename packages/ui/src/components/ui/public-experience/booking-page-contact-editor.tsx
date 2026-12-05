'use client'

// ============================================
// The owner's opt-in contact channels for one booking page (5 Dec 2026).
// Mount it with `key={page.id}`: its fields start from that page, and changing
// page starts a fresh editor (no effect copying props into state).
// Empty = not shown to visitors. The server validates and normalises.
// ============================================

import { useState } from 'react'

import { Button } from '../button'
import { Input } from '../input'

export interface BookingPageContactEditorProps {
  whatsapp: string | null
  telegram: string | null
  saving: boolean
  onSave: (contact: { contactWhatsapp: string | null; contactTelegram: string | null }) => void
  labels: { whatsapp: string; telegram: string; hint: string; save: string }
}

export function BookingPageContactEditor({
  whatsapp,
  telegram,
  saving,
  onSave,
  labels,
}: BookingPageContactEditorProps) {
  const [wa, setWa] = useState(whatsapp ?? '')
  const [tg, setTg] = useState(telegram ?? '')
  return (
    <div className="space-y-2 rounded-lg border border-[hsl(var(--border-default))] p-3">
      <p className="text-xs text-[hsl(var(--fg-secondary))]">{labels.hint}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Input
          value={wa}
          onChange={(e) => setWa(e.target.value)}
          placeholder={labels.whatsapp}
          aria-label={labels.whatsapp}
          inputMode="tel"
          dir="ltr"
        />
        <Input
          value={tg}
          onChange={(e) => setTg(e.target.value)}
          placeholder={labels.telegram}
          aria-label={labels.telegram}
          dir="ltr"
        />
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={saving}
        onClick={() =>
          onSave({
            contactWhatsapp: wa.trim() ? wa.trim() : null,
            contactTelegram: tg.trim() ? tg.trim() : null,
          })
        }
      >
        {labels.save}
      </Button>
    </div>
  )
}
