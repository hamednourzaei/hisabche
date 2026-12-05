'use client'

// ============================================
// apps/admin/components/blog/post-organise-card.tsx
// ============================================

import { useTranslations } from 'next-intl'

import { Card, SelectField } from '@/components/ui'
import { type AdminBlogTaxonomy } from '@/hooks/use-admin-blog'

import { type FormState } from './post-editor-types'

export interface PostOrganiseCardProps {
  form: FormState
  patch: (patch: Partial<FormState>) => void
  errorFor: (field: string) => string | null
  categories: AdminBlogTaxonomy[]
  tags: AdminBlogTaxonomy[]
}

export function PostOrganiseCard({
  form,
  patch,
  errorFor,
  categories,
  tags,
}: PostOrganiseCardProps) {
  const t = useTranslations()
  return (
    <Card className="space-y-3 p-4">
      <h2 className="text-sm font-semibold">{t('admin.blog.fields.organise')}</h2>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">{t('admin.blog.fields.category')}</span>
        <SelectField
          name="categoryId"
          data-field="categoryId"
          className="h-9 w-full"
          value={form.categoryId}
          onChange={(value) => patch({ categoryId: value })}
          options={[
            { value: '', label: t('admin.blog.fields.none') },
            ...categories.map((c) => ({ value: c.id, label: c.name })),
          ]}
          aria-label={t('admin.blog.fields.category')}
        />
        {errorFor('categoryId') ? (
          <span className="text-xs text-destructive">{errorFor('categoryId')}</span>
        ) : null}
      </label>
      <fieldset className="space-y-1" data-field="tagIds">
        <legend className="text-xs text-muted-foreground">{t('admin.blog.fields.tags')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => {
            const on = form.tagIds.includes(tag.id)
            return (
              <button
                key={tag.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  patch({
                    tagIds: on ? form.tagIds.filter((x) => x !== tag.id) : [...form.tagIds, tag.id],
                  })
                }
                className={
                  on
                    ? 'rounded-full bg-accent px-2.5 py-1 text-xs font-medium'
                    : 'rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground'
                }
              >
                {tag.name}
              </button>
            )
          })}
          {tags.length === 0 ? (
            <span className="text-xs text-muted-foreground">{t('admin.blog.fields.noTags')}</span>
          ) : null}
        </div>
        {errorFor('tagIds') ? (
          <span className="text-xs text-destructive">{errorFor('tagIds')}</span>
        ) : null}
      </fieldset>
    </Card>
  )
}
