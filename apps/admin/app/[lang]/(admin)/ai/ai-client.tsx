// ============================================
// apps/admin/app/[lang]/(admin)/ai/ai-client.tsx
//
// The AI tab: one SegmentedControl over six sections, each in its own file.
//
// Three rules this screen keeps:
//
//  1. THE KEY FIELD IS ALWAYS EMPTY. No endpoint returns the stored key, so
//     «empty» means «leave it alone» — both the hook and the server strip a
//     blank key for that reason.
//  2. AN UNKNOWN NUMBER IS «—». A cost with no price row, tokens the provider
//     did not report, and a spend that includes an unpriced question all render
//     as unknown. None of them is ever zero.
//  3. EVERY WRITE GOES THROUGH STEP-UP. The server refuses a write without a
//     TOTP check from the last five minutes, so each mutating section opens
//     StepUpDialog and passes the timestamp it returns.
// ============================================

'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import { SegmentedControl } from '@/components/ui'

import { AuditSection } from './sections/audit-section'
import { BudgetsSection } from './sections/budgets-section'
import { ConfigSection } from './sections/config-section'
import { FallbackSection } from './sections/fallback-section'
import { PromptsSection } from './sections/prompts-section'
import { UsageSection } from './sections/usage-section'
import type { RestoreRequest } from './sections/ai-section-shared'

const SECTIONS = ['config', 'fallback', 'usage', 'budgets', 'prompts', 'audit'] as const
type AiSection = (typeof SECTIONS)[number]

export function AiClient() {
  const t = useTranslations()
  const [section, setSection] = useState<AiSection>('config')
  const [restore, setRestore] = useState<RestoreRequest | null>(null)

  return (
    <div className="space-y-5">
      <SegmentedControl
        label={t('admin.ai.title')}
        value={section}
        onChange={setSection}
        options={SECTIONS.map((value) => ({
          value,
          label: t(`admin.ai.section.${value}`),
        }))}
      />

      {section === 'config' ? <ConfigSection restore={restore} /> : null}
      {section === 'fallback' ? <FallbackSection /> : null}
      {section === 'usage' ? <UsageSection /> : null}
      {section === 'budgets' ? <BudgetsSection /> : null}
      {section === 'prompts' ? (
        <PromptsSection
          onUse={(content) => {
            setRestore({ content })
            setSection('config')
          }}
        />
      ) : null}
      {section === 'audit' ? <AuditSection /> : null}
    </div>
  )
}
