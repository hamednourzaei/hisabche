'use client'

// ============================================
// Taxonomy — categories and tags, one locale at a time.
// ============================================

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { apiErrorMessage } from '@hisabche/api'
import { BLOG_LOCALES, type BlogLocale } from '@hisabche/validation'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  Input,
} from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import {
  useBlogTaxonomy,
  useDeleteBlogTaxonomy,
  useSaveBlogTaxonomy,
  type AdminBlogTaxonomy,
  type BlogTaxonomyKind,
} from '@/hooks/use-admin-blog'

export function TaxonomyTab() {
  const t = useTranslations()
  const [locale, setLocale] = useState<BlogLocale>('fa')
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {BLOG_LOCALES.map((l) => (
          <Button
            key={l}
            size="sm"
            variant={locale === l ? 'default' : 'outline'}
            onClick={() => setLocale(l)}
          >
            {t(`admin.blog.locales.${l}`)}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <TaxonomyList kind="categories" locale={locale} />
        <TaxonomyList kind="tags" locale={locale} />
      </div>
    </div>
  )
}

function TaxonomyList({ kind, locale }: { kind: BlogTaxonomyKind; locale: BlogLocale }) {
  const t = useTranslations()
  const items = useBlogTaxonomy(kind, locale)
  const saveItem = useSaveBlogTaxonomy(kind)
  const removeItem = useDeleteBlogTaxonomy(kind)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminBlogTaxonomy | null>(null)

  return (
    <Card className="space-y-3 p-4">
      <h2 className="text-sm font-semibold">{t(`admin.blog.taxonomy.${kind}`)}</h2>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          setError(null)
          saveItem.mutate(
            {
              id: null,
              locale,
              slug: slug.trim(),
              name: name.trim(),
              description: description.trim() || null,
            },
            {
              onSuccess: () => {
                setName('')
                setSlug('')
                setDescription('')
              },
              onError: (err) => setError(apiErrorMessage(err, t('admin.blog.errors.save'))),
            },
          )
        }}
      >
        <Input
          name="name"
          required
          value={name}
          placeholder={t('admin.blog.taxonomy.name')}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          name="slug"
          required
          dir="ltr"
          value={slug}
          placeholder={t('admin.blog.taxonomy.slug')}
          onChange={(e) => setSlug(e.target.value)}
        />
        {kind === 'categories' ? (
          <textarea
            name="description"
            rows={2}
            value={description}
            placeholder={t('admin.blog.taxonomy.description')}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-border bg-background p-2 text-sm"
          />
        ) : null}
        <Button type="submit" size="sm" disabled={saveItem.isPending}>
          {t('admin.blog.taxonomy.add')}
        </Button>
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </form>
      {items.isError ? (
        <ErrorState
          message={apiErrorMessage(items.error, t('admin.blog.errors.load'))}
          onRetry={() => void items.refetch()}
        />
      ) : (
        <ul className="divide-y divide-border text-sm">
          {(items.data ?? []).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {item.name}{' '}
                <span className="text-xs text-muted-foreground" dir="ltr">
                  {item.slug}
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={removeItem.isPending}
                onClick={() => setDeleteTarget(item)}
              >
                {t('admin.blog.taxonomy.delete')}
              </Button>
            </li>
          ))}
          {(items.data ?? []).length === 0 && !items.isLoading ? (
            <li className="py-2 text-xs text-muted-foreground">{t('admin.blog.taxonomy.empty')}</li>
          ) : null}
        </ul>
      )}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.blog.taxonomy.confirmDelete')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('admin.blog.taxonomy.deleteDesc', { name: deleteTarget?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                const target = deleteTarget
                setDeleteTarget(null)
                if (target) removeItem.mutate(target.id)
              }}
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
