'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { usePublicPortalHome } from '@hisabche/api'
import { Badge } from '../badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'

export interface EngagementPublicPortalContainerProps {
  slug: string
  section: 'home' | 'book' | 'inquire' | 'approve' | 'group' | 'passport'
  token?: string | undefined
}

export function EngagementPublicPortalContainer({
  slug,
  section,
  token,
}: EngagementPublicPortalContainerProps) {
  const t = useTranslations('engagement')
  const { data, isLoading, isError } = usePublicPortalHome(slug)

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('publicPortalTitle')}</CardTitle>
          <CardDescription>{`${slug} · ${section}${token ? ` · ${token.slice(0, 8)}` : ''}`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && <div className="text-sm text-muted-foreground">...</div>}
          {isError && <div className="text-sm text-destructive">{t('labels.defaultOffHint')}</div>}
          {data && (
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span>{t('engines.livePulse')}</span>
                <Badge>
                  {data.livePulse.enabled ? data.livePulse.color : t('labels.disabled')}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>{t('engines.instantInquiry')}</span>
                <Badge>
                  {data.features.instantInquiry ? t('labels.enabled') : t('labels.disabled')}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>{t('engines.decisionGuide')}</span>
                <Badge>
                  {data.features.decisionGuide ? t('labels.enabled') : t('labels.disabled')}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>{t('engines.groupBuying')}</span>
                <Badge>
                  {data.features.groupBuying ? t('labels.enabled') : t('labels.disabled')}
                </Badge>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
