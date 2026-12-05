'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useParams } from 'next/navigation'

import { Button } from '@/components/ui'

import { CommentsTab } from './sections/comments-tab'
import { PostsTab } from './sections/posts-tab'
import { TaxonomyTab } from './sections/taxonomy-tab'

const TABS = ['posts', 'comments', 'taxonomy'] as const
type Tab = (typeof TABS)[number]

export function BlogAdminClient() {
  const t = useTranslations()
  const [tab, setTab] = useState<Tab>('posts')
  const { lang = 'fa' } = useParams<{ lang: string }>()

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label={t('admin.blog.tabs.label')}
        >
          {TABS.map((key) => (
            <Button
              key={key}
              role="tab"
              aria-selected={tab === key}
              size="sm"
              variant={tab === key ? 'default' : 'outline'}
              onClick={() => setTab(key)}
            >
              {t(`admin.blog.tabs.${key}`)}
            </Button>
          ))}
        </div>
        <Button asChild>
          <Link href={`/${lang}/blog/new`}>{t('admin.blog.newPost')}</Link>
        </Button>
      </div>
      {tab === 'posts' ? <PostsTab lang={lang} /> : null}
      {tab === 'comments' ? <CommentsTab lang={lang} /> : null}
      {tab === 'taxonomy' ? <TaxonomyTab /> : null}
    </div>
  )
}
