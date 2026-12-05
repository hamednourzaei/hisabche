'use client'

import { useTranslations } from 'next-intl'
import { HubTabs, useHubTab } from '@/components/ui'
import { BlogAdminClient } from '@/components/blog/blog-admin-client'
import { CmsPagesClient } from '@/components/cms/cms-pages-client'
import { CmsMediaClient } from '@/components/cms/cms-media-client'
import { CmsGlobalsClient } from '@/components/cms/cms-globals-client'

/**
 * Content hub — every editorial surface behind one URL and `?tab=`.
 *
 * The CMS used to live outside the hub (pages/media/globals were reachable by
 * typing the URL only), so the console's navigation described a smaller
 * product than it shipped. Each tab is the existing client, not a copy.
 */
const CONTENT_TABS = ['blog', 'pages', 'media', 'globals'] as const
type ContentTab = (typeof CONTENT_TABS)[number]

export function ContentClient() {
  const t = useTranslations()
  const [tab, setTab] = useHubTab<ContentTab>(CONTENT_TABS)

  return (
    <div className="space-y-6">
      <HubTabs
        label={t('admin.hubs.content.title')}
        items={[
          { id: 'blog', label: t('admin.hubs.content.blog') },
          { id: 'pages', label: t('admin.hubs.content.pages') },
          { id: 'media', label: t('admin.hubs.content.media') },
          { id: 'globals', label: t('admin.hubs.content.globals') },
        ]}
        active={tab}
        onSelect={setTab}
      />

      {tab === 'blog' && <BlogAdminClient />}
      {tab === 'pages' && <CmsPagesClient />}
      {tab === 'media' && <CmsMediaClient />}
      {tab === 'globals' && <CmsGlobalsClient />}
    </div>
  )
}
