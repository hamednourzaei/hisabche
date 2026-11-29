'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check } from 'lucide-react'
import { useGuideProgress, useMarkGuideStepsSeen } from '@hisabche/api'
import { SelectField } from '../select-field'
import { Button } from '../button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../dialog'

type OnboardingRole = 'owner' | 'cashier' | 'stockkeeper' | 'accountant' | 'manager'

const ROLE_STEP_KEYS: Readonly<
  Record<OnboardingRole, readonly ('currency' | 'warehouse' | 'till' | 'tax' | 'team')[]>
> = {
  owner: ['currency', 'warehouse', 'till', 'tax', 'team'],
  cashier: ['till'],
  stockkeeper: ['warehouse'],
  accountant: ['currency', 'tax'],
  manager: ['warehouse', 'till', 'team'],
}

export function RoleOnboardingPanel({ compactTrigger = false }: { compactTrigger?: boolean } = {}) {
  const t = useTranslations('extendedOps')
  const tCommon = useTranslations('common')
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState<OnboardingRole>('owner')
  const progress = useGuideProgress()
  const markSeen = useMarkGuideStepsSeen()

  const seenSet = new Set((progress.data?.steps ?? []).map((s) => s.stepId))
  const roleSteps = ROLE_STEP_KEYS[role]

  if (compactTrigger) {
    return (
      <>
        <section
          data-extended-panel="role-onboarding"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[hsl(var(--color-primary)/0.2)] bg-[hsl(var(--surface-elevated))] px-4 py-3 text-start"
        >
          <span className="text-sm font-semibold text-[hsl(var(--fg-primary))]">
            {t('ops.onboardingTitle')}
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => setOpen(true)}
            className="min-h-[44px] sm:min-h-[36px] rounded-xl bg-[image:var(--gradient-brand)] px-4 text-white shadow-sm hover:brightness-110"
          >
            {tCommon('open')}
          </Button>
        </section>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent size="lg">
            <DialogHeader>
              <DialogTitle>{t('ops.onboardingTitle')}</DialogTitle>
            </DialogHeader>
            <RoleOnboardingPanel />
          </DialogContent>
        </Dialog>
      </>
    )
  }

  return (
    <section
      data-extended-panel="role-onboarding"
      className="mx-auto mt-2 w-full min-w-0 max-w-6xl space-y-3 overflow-hidden rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-3.5 text-start sm:p-5"
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="min-w-0 break-words text-base font-bold text-[hsl(var(--fg-primary))]">
          {t('ops.onboardingTitle')}
        </h3>
        <div className="w-full min-w-0 sm:w-56">
          <SelectField
            value={role}
            onChange={(val) => setRole(val as OnboardingRole)}
            options={[
              { value: 'owner', label: t('ops.roles.owner') },
              { value: 'cashier', label: t('ops.roles.cashier') },
              { value: 'stockkeeper', label: t('ops.roles.stockkeeper') },
              { value: 'accountant', label: t('ops.roles.accountant') },
              { value: 'manager', label: t('ops.roles.manager') },
            ]}
          />
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
        {roleSteps.map((stepKey) => {
          const stepId = `role_onboarding:${role}:${stepKey}`
          const done = seenSet.has(stepId)
          return (
            <Button
              key={stepId}
              type="button"
              variant={done ? 'secondary' : 'outline'}
              className="flex h-auto min-h-[44px] w-full min-w-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-start whitespace-normal"
              disabled={markSeen.isPending}
              onClick={() => markSeen.mutate([{ stepId, routeId: '/settings' }])}
            >
              <span className="min-w-0 flex-1 break-words text-xs leading-relaxed sm:text-sm">
                {t(`ops.steps.${stepKey}`)}
              </span>
              {done ? (
                <Check className="h-4 w-4 shrink-0 text-[hsl(var(--color-primary))]" />
              ) : null}
            </Button>
          )
        })}
      </div>
    </section>
  )
}
