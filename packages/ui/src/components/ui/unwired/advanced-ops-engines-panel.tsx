'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { z } from 'zod'
import { Cpu } from 'lucide-react'
import {
  useAllocateJointCost,
  useColdStorageLogs,
  useCreateColdStorageLog,
  useCreateOperationalChecklist,
  useCrossSellPairs,
  useGenerateShelfLabels,
  useMyCapabilities,
  useOperationalChecklists,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { ConfirmDialog } from '../dialog'
import { Input } from '../input'
import { SelectField } from '../select-field'
import { StructuredDataView } from './structured-kv'

type OpsEngineId = 'jointCost' | 'coldStorage' | 'checklist' | 'shelfLabels'

const opsEngineSchemas: Record<OpsEngineId, z.ZodTypeAny> = {
  jointCost: z.object({
    totalCostMinor: z.coerce.number().int().positive(),
    batchId: z.string().trim().min(1),
  }),
  coldStorage: z.object({
    zoneName: z.string().trim().min(1),
    temperatureC: z.coerce.number().min(-60).max(50),
  }),
  checklist: z.object({
    title: z.string().trim().min(2),
    shift: z.string().trim().min(1),
  }),
  shelfLabels: z.object({
    productIdsCsv: z.string().trim().min(1),
  }),
}

export function AdvancedOpsEnginesPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canWrite = caps.can('invoice.create') === true

  const crossSell = useCrossSellPairs()
  const coldStorage = useColdStorageLogs()
  const checklists = useOperationalChecklists()

  const allocateJoint = useAllocateJointCost()
  const addColdLog = useCreateColdStorageLog()
  const addChecklist = useCreateOperationalChecklist()
  const shelfLabels = useGenerateShelfLabels()

  const [engine, setEngine] = useState<OpsEngineId>('coldStorage')
  const [primaryValue, setPrimaryValue] = useState('')
  const [secondaryValue, setSecondaryValue] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [output, setOutput] = useState<unknown>(null)

  const validateAndBuild = () => {
    setFieldError(null)
    if (engine === 'jointCost') {
      const parsed = opsEngineSchemas.jointCost.safeParse({
        totalCostMinor: primaryValue,
        batchId: secondaryValue,
      })
      if (!parsed.success) {
        setFieldError(parsed.error.issues[0]?.message ?? 'Invalid input')
        return null
      }
      return parsed.data
    }
    if (engine === 'coldStorage') {
      const parsed = opsEngineSchemas.coldStorage.safeParse({
        zoneName: primaryValue,
        temperatureC: secondaryValue,
      })
      if (!parsed.success) {
        setFieldError(parsed.error.issues[0]?.message ?? 'Invalid input')
        return null
      }
      return parsed.data
    }
    if (engine === 'checklist') {
      const parsed = opsEngineSchemas.checklist.safeParse({
        title: primaryValue,
        shift: secondaryValue || 'morning',
      })
      if (!parsed.success) {
        setFieldError(parsed.error.issues[0]?.message ?? 'Invalid input')
        return null
      }
      return parsed.data
    }
    const parsed = opsEngineSchemas.shelfLabels.safeParse({ productIdsCsv: primaryValue })
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Invalid input')
      return null
    }
    return {
      productIds: (parsed.data as { productIdsCsv: string }).productIdsCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    }
  }

  const execute = async () => {
    const payload = validateAndBuild()
    if (!payload) return
    if (engine === 'jointCost') {
      setOutput(await allocateJoint.mutateAsync(payload as never))
    } else if (engine === 'coldStorage') {
      setOutput(await addColdLog.mutateAsync(payload as never))
    } else if (engine === 'checklist') {
      setOutput(await addChecklist.mutateAsync(payload as never))
    } else {
      setOutput(await shelfLabels.mutateAsync(payload as never))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Cpu className="size-4" aria-hidden="true" />
          <span>{t('engines.runnerTitle')}</span>
        </CardTitle>
        <CardDescription>{t('engines.runnerHelp')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <SelectField
          value={engine}
          onChange={(v) => {
            setEngine(v as OpsEngineId)
            setFieldError(null)
          }}
          options={[
            { value: 'coldStorage', label: 'Cold Storage Log' },
            { value: 'checklist', label: 'Operational Checklist' },
            { value: 'jointCost', label: 'Joint Cost Allocation' },
            { value: 'shelfLabels', label: 'Shelf Labels' },
          ]}
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={primaryValue}
            onChange={(e) => setPrimaryValue(e.target.value)}
            placeholder={
              engine === 'jointCost'
                ? 'Total cost (minor)'
                : engine === 'coldStorage'
                  ? 'Zone name'
                  : engine === 'checklist'
                    ? 'Checklist title'
                    : 'Product IDs (comma-separated)'
            }
          />
          {engine !== 'shelfLabels' ? (
            <Input
              value={secondaryValue}
              onChange={(e) => setSecondaryValue(e.target.value)}
              placeholder={
                engine === 'jointCost' ? 'Batch ID' : engine === 'coldStorage' ? 'Temp °C' : 'Shift'
              }
            />
          ) : null}
        </div>
        {fieldError ? (
          <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
            {fieldError}
          </p>
        ) : null}
        {canWrite ? (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (!validateAndBuild()) return
              setConfirmOpen(true)
            }}
          >
            {t('common.run')}
          </Button>
        ) : null}
        <StructuredDataView
          data={
            output ?? {
              crossSellPairs: Array.isArray(crossSell.data) ? crossSell.data.length : 0,
              coldStorageLogs: Array.isArray(coldStorage.data) ? coldStorage.data.length : 0,
              checklists: Array.isArray(checklists.data) ? checklists.data.length : 0,
            }
          }
        />
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={t('engines.runnerTitle')}
          description={t('engines.runnerHelp')}
          confirmLabel={t('common.confirm')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => {
            setConfirmOpen(false)
            void execute()
          }}
        />
      </CardContent>
    </Card>
  )
}
