'use client'

// ============================================
// apps/admin/components/blog/post-cover-card.tsx
// ============================================

import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Card, Input } from '@/components/ui'

import { type FormState } from './post-editor-types'

export interface PostCoverCardProps {
  form: FormState
  patch: (patch: Partial<FormState>) => void
  errorFor: (field: string) => string | null
  onUpload: (
    file: File,
    handlers: { onSuccess: (url: string) => void; onError: (error: unknown) => void },
  ) => void
  onError: (error: unknown) => void
}

export function PostCoverCard({ form, patch, errorFor, onUpload, onError }: PostCoverCardProps) {
  const t = useTranslations()
  return (
    <Card className="space-y-3 p-4">
      <h2 className="text-sm font-semibold">{t('admin.blog.fields.cover')}</h2>
      {form.coverUrl ? (
        // eslint-plugin-next prefers next/image; the admin preview is a
        // thumbnail of an arbitrary upload, not a page's LCP.
        <Image
          unoptimized
          src={form.coverUrl}
          alt={form.coverAlt}
          width={1200}
          height={630}
          className="aspect-[1200/630] w-full rounded-lg object-cover"
        />
      ) : null}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        aria-label={t('admin.blog.fields.coverUpload')}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file)
            onUpload(file, {
              onSuccess: (url) => patch({ coverUrl: url }),
              onError,
            })
        }}
      />
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">{t('admin.blog.fields.coverAlt')}</span>
        <Input
          name="coverAlt"
          value={form.coverAlt}
          onChange={(e) => patch({ coverAlt: e.target.value })}
        />
        {errorFor('coverAlt') ? (
          <span className="text-xs text-destructive">{errorFor('coverAlt')}</span>
        ) : null}
      </label>
    </Card>
  )
}
