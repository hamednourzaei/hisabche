'use client'

// ============================================
// apps/admin/components/blog/faq-editor.tsx
// ============================================

import { useTranslations } from 'next-intl'
import { type BlogFaqItem } from '@hisabche/validation'

import { Button, Card, Input } from '@/components/ui'

export function FaqEditor({
  faq,
  onChange,
}: {
  faq: BlogFaqItem[]
  onChange: (faq: BlogFaqItem[]) => void
}) {
  const t = useTranslations()
  return (
    <Card className="space-y-3 p-4">
      <h2 className="text-sm font-semibold">{t('admin.blog.faq.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('admin.blog.faq.hint')}</p>
      {faq.map((item, index) => (
        <div key={index} className="space-y-2 rounded-xl border border-border p-3">
          <Input
            value={item.q}
            placeholder={t('admin.blog.faq.question')}
            aria-label={t('admin.blog.faq.question')}
            onChange={(e) =>
              onChange(faq.map((f, i) => (i === index ? { ...f, q: e.target.value } : f)))
            }
          />
          <textarea
            rows={2}
            value={item.a}
            placeholder={t('admin.blog.faq.answer')}
            aria-label={t('admin.blog.faq.answer')}
            onChange={(e) =>
              onChange(faq.map((f, i) => (i === index ? { ...f, a: e.target.value } : f)))
            }
            className="w-full rounded-lg border border-border bg-background p-2 text-sm"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange(faq.filter((_, i) => i !== index))}
          >
            {t('admin.blog.faq.remove')}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onChange([...faq, { q: '', a: '' }])}
      >
        {t('admin.blog.faq.add')}
      </Button>
    </Card>
  )
}
