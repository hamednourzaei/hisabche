'use client'

import { memo, useState } from 'react'
import { useTranslations } from 'next-intl'

import { Button } from '../button'
import { Badge } from '../badge'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { SegmentedControl } from '../segmented-control'

const DOCUMENTED_STATES = [
  'default',
  'hover',
  'focus-visible',
  'active',
  'disabled',
  'loading',
  'error',
  'empty',
  'read-only',
  'offline',
  'sync-pending',
  'permission-denied',
] as const

type DensityMode = 'comfortable' | 'compact' | 'touch'

/**
 * Living UI Contract Gallery (`/ui-lab`).
 * Renders core primitives across all 12 documented states, density modes, and themes.
 */
export const UiLabContainer = memo(function UiLabContainer() {
  const t = useTranslations()
  const [density, setDensity] = useState<DensityMode>('comfortable')
  const [segment, setSegment] = useState<'all' | 'active' | 'archived'>('all')

  return (
    <div
      data-testid="ui-lab-root"
      data-density={density}
      className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 p-4 sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[hsl(var(--border-default))] pb-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[hsl(var(--fg-primary))]">
            {t('common.designSystem', { defaultMessage: 'UI Contract & Design System Lab' })}
          </h1>
          <p className="text-sm text-[hsl(var(--fg-secondary))]">
            {DOCUMENTED_STATES.length} states · DTCG tokens · RTL/LTR logical CSS
          </p>
        </div>
        <SegmentedControl
          label="Density"
          value={density}
          onChange={setDensity}
          options={[
            { value: 'comfortable', label: 'Comfortable' },
            { value: 'compact', label: 'Compact' },
            { value: 'touch', label: 'Touch (44px+)' },
          ]}
        />
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Button Variants & Touch Targets</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant="default">Primary Action</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="success">Success</Button>
            <Button loading>Saving</Button>
            <Button disabled>Disabled</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inputs, Badges & Segmented Control</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="default">Default</Badge>
              <Badge variant="secondary">Offline</Badge>
              <Badge variant="outline">Sync Pending</Badge>
              <Badge variant="destructive">Error</Badge>
            </div>
            <Input aria-label="Sample input" placeholder="1,250,000 AFN" />
            <SegmentedControl
              label="Filter"
              value={segment}
              onChange={setSegment}
              options={[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {DOCUMENTED_STATES.map((stateName) => (
          <div
            key={stateName}
            data-ui-state={stateName}
            className="rounded-[var(--radius-md)] border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-3"
          >
            <div className="text-xs font-semibold text-[hsl(var(--fg-secondary))]">{stateName}</div>
            <div className="mt-2 flex items-center gap-2">
              <Button
                size={density === 'compact' ? 'sm' : 'default'}
                disabled={stateName === 'disabled' || stateName === 'permission-denied'}
                loading={stateName === 'loading'}
                variant={stateName === 'error' ? 'destructive' : 'default'}
              >
                {stateName}
              </Button>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
})
