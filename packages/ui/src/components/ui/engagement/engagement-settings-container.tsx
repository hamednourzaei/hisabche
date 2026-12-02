'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { DEFAULT_ENGAGEMENT_SETTINGS, type EngagementSettings } from '@hisabche/validation'
import { useEngagementSettings, useUpdateEngagementSettings } from '@hisabche/api'
import { Badge } from '../badge'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { Input } from '../input'

const ENGINE_KEYS: ReadonlyArray<keyof EngagementSettings> = [
  'instantInquiry',
  'visualApproval',
  'livePulse',
  'decisionGuide',
  'digitalPassport',
  'groupConsultation',
  'notifyMe',
  'confirmationCard',
  'groupBuying',
  'peerTradeNetwork',
]

export function EngagementSettingsContainer() {
  const t = useTranslations('engagement')
  const { data } = useEngagementSettings()
  const update = useUpdateEngagementSettings()

  const [slug, setSlug] = React.useState('my-shop')
  const [draft, setDraft] = React.useState<EngagementSettings>(DEFAULT_ENGAGEMENT_SETTINGS)

  React.useEffect(() => {
    if (data) {
      setSlug(data.slug)
      setDraft(data.settings)
    }
  }, [data])

  const toggleEngine = (key: keyof EngagementSettings) => {
    setDraft((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        enabled: !prev[key].enabled,
      },
    }))
  }

  return (
    <div className="space-y-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('settingsTitle')}</CardTitle>
          <CardDescription>{t('labels.defaultOffHint')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{t('labels.slug')}:</span>
            <Input className="max-w-xs" value={slug} onChange={(e) => setSlug(e.target.value)} />
            <Button
              disabled={update.isPending}
              onClick={() => update.mutate({ slug, settings: draft })}
            >
              {t('actions.saveSettings')}
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {ENGINE_KEYS.map((key) => {
              const enabled = draft[key].enabled
              return (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-border bg-card p-3"
                >
                  <span className="text-sm font-medium">{t(`engines.${key}`)}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant={enabled ? 'default' : 'secondary'}>
                      {enabled ? t('labels.enabled') : t('labels.disabled')}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => toggleEngine(key)}>
                      {enabled ? t('labels.disabled') : t('labels.enabled')}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
