'use client'

// ============================================
// apps/admin/components/blog/post-side-cards.tsx
//
// Read-only panels beside the composer: where the translations are and what
// the article has done so far.
// ============================================

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { BLOG_LOCALES } from '@hisabche/validation'

import { Card } from '@/components/ui'
import { type AdminBlogPost } from '@/hooks/use-admin-blog'

export function PostTranslationsCard({ current, lang }: { current: AdminBlogPost; lang: string }) {
  const t = useTranslations()
  return (
    <Card className="space-y-2 p-4 text-xs">
      <h2 className="text-sm font-semibold">{t('admin.blog.translations.title')}</h2>
      {BLOG_LOCALES.filter((l) => l !== current.locale).map((l) => {
        const existing = current.translations.find((tr) => tr.locale === l)
        return (
          <p key={l} className="flex items-center justify-between gap-2">
            <span>{t(`admin.blog.locales.${l}`)}</span>
            {existing ? (
              <Link
                className="text-[hsl(var(--color-primary))] hover:underline"
                href={`/${lang}/blog/${existing.id}`}
              >
                {existing.title} ({t(`admin.blog.status.${existing.status}`)})
              </Link>
            ) : (
              <Link
                className="text-[hsl(var(--color-primary))] hover:underline"
                href={`/${lang}/blog/new?locale=${l}&group=${current.translationGroupId}`}
              >
                {t('admin.blog.translations.create')}
              </Link>
            )}
          </p>
        )
      })}
    </Card>
  )
}

export function PostStatsCard({ current }: { current: AdminBlogPost }) {
  const t = useTranslations()
  return (
    <Card className="grid grid-cols-2 gap-2 p-4 text-xs">
      <h2 className="col-span-2 text-sm font-semibold">{t('admin.blog.stats.title')}</h2>
      <span>{t('admin.blog.stats.views')}</span>
      <span className="tabular-nums">{current.stats.views}</span>
      <span>{t('admin.blog.stats.likes')}</span>
      <span className="tabular-nums">
        {current.stats.likes} / {current.stats.dislikes}
      </span>
      <span>{t('admin.blog.stats.rating')}</span>
      <span className="tabular-nums">
        {current.stats.ratingAvg === null
          ? '—'
          : `${current.stats.ratingAvg} (${current.stats.ratingCount})`}
      </span>
      <span>{t('admin.blog.stats.comments')}</span>
      <span className="tabular-nums">
        {current.stats.comments} + {current.stats.pendingComments}
      </span>
    </Card>
  )
}
