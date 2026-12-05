'use client'

import { useTranslations } from 'next-intl'

import { EmptyState } from '@/components/ui'

/**
 * Media library.
 *
 * ⚠️ There is NO `/api/cms/media` endpoint in the backend, so this screen must
 * not pretend otherwise: the previous version showed an «Upload» button that
 * did nothing and an English paragraph promising WebP conversion. Media is
 * attached per page today, and that is what this state says — through the same
 * `EmptyState` every other empty surface uses.
 */
export function CmsMediaClient() {
  const t = useTranslations()

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-foreground">{t('cms.media.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('cms.media.subtitle')}</p>
      </div>

      <EmptyState title={t('cms.media.empty')} description={t('cms.media.unavailable')} />
    </div>
  )
}
