'use client'

import { useTranslations } from 'next-intl'
import { Image as ImageIcon } from 'lucide-react'

/**
 * Media library.
 *
 * ⚠️ There is NO `/api/cms/media` endpoint in the backend, so this screen must
 * not pretend otherwise: the previous version showed an «Upload» button that
 * did nothing and an English paragraph promising WebP conversion. Media is
 * attached per page today, and that is what this state says.
 */
export function CmsMediaClient() {
  const t = useTranslations()

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-foreground">{t('cms.media.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('cms.media.subtitle')}</p>
      </div>

      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-20 text-center">
        <ImageIcon className="mb-4 size-10 text-muted-foreground" aria-hidden="true" />
        <h3 className="text-lg font-semibold text-foreground">{t('cms.media.empty')}</h3>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">{t('cms.media.unavailable')}</p>
      </div>
    </div>
  )
}
