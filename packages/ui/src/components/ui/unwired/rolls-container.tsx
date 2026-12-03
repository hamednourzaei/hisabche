'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Scissors } from 'lucide-react'
import {
  useCreateRoll,
  useLocalRoll,
  useMyCapabilities,
  useRollAction,
  useRollDetail,
  useRolls,
  useRollsReport,
} from '@hisabche/api'
import { PageShellHeader, PageTemplate } from '../page-template'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'

export function RollsContainer() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('inventory.read') === true
  const canWrite = caps.can('inventory.configure') === true

  const rolls = useRolls(canRead)
  const report = useRollsReport(canRead)
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined)
  const detail = useRollDetail(selectedId)
  const localDetail = useLocalRoll(selectedId ?? null)
  const createRoll = useCreateRoll()
  const cutRoll = useRollAction('cut')
  const consumeRoll = useRollAction('consume')
  const returnRoll = useRollAction('return')

  const [code, setCode] = useState('')
  const [lengthMeters, setLengthMeters] = useState('50')

  if (!canRead) {
    return (
      <PageTemplate template="hub">
        <PageShellHeader title={t('rolls.title')} subtitle={t('rolls.subtitle')} />
        <Card>
          <CardContent className="py-8 text-center text-sm text-[hsl(var(--fg-secondary))]">
            {t('common.forbidden')}
          </CardContent>
        </Card>
      </PageTemplate>
    )
  }

  return (
    <PageTemplate template="hub">
      <PageShellHeader title={t('rolls.title')} subtitle={t('rolls.subtitle')} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scissors className="size-4" aria-hidden="true" />
              <span>{t('rolls.listTitle')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {canWrite ? (
              <div className="flex gap-2">
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={t('rolls.codePlaceholder')}
                />
                <Input
                  type="number"
                  className="w-28"
                  value={lengthMeters}
                  onChange={(e) => setLengthMeters(e.target.value)}
                />
                <Button
                  type="button"
                  disabled={!code.trim() || createRoll.isPending}
                  onClick={async () => {
                    await createRoll.mutateAsync({
                      code: code.trim(),
                      lengthMeters: Number(lengthMeters) || 50,
                    })
                    setCode('')
                  }}
                >
                  {t('rolls.create')}
                </Button>
              </div>
            ) : null}
            {(rolls.data ?? []).map((r) => {
              const id = String(r.id ?? '')
              return (
                <div
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[hsl(var(--border-default))] p-3 text-sm"
                >
                  <button
                    type="button"
                    className="font-medium underline"
                    onClick={() => setSelectedId(id)}
                  >
                    {String(r.code ?? id)}
                  </button>
                  {canWrite ? (
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void cutRoll.mutateAsync({ id, meters: 1 })}
                      >
                        {t('rolls.cut')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void consumeRoll.mutateAsync({ id, meters: 1 })}
                      >
                        {t('rolls.consume')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void returnRoll.mutateAsync({ id, meters: 1 })}
                      >
                        {t('rolls.return')}
                      </Button>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('rolls.reportTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-[hsl(var(--fg-secondary))]">
            <pre className="overflow-x-auto rounded-xl bg-[hsl(var(--surface-muted))] p-3">
              {JSON.stringify(detail.data ?? localDetail.data ?? report.data ?? {}, null, 2)}
            </pre>
          </CardContent>
        </Card>
      </div>
    </PageTemplate>
  )
}
