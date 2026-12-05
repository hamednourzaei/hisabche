'use client'

// ============================================
// apps/admin/components/blog/post-publish-panel.tsx
//
// Publishing, scheduling, deleting — with the step that matters visible: the
// panel says which status is stored and what the server answered.
// ============================================

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { type BlogPostStatus } from '@hisabche/validation'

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
import { useDeleteBlogPost, type AdminBlogPost, type BlogSaveResult } from '@/hooks/use-admin-blog'

import { type FormState, useServerText } from './post-editor-types'

export interface PostPublishPanelProps {
  id: string | null
  form: FormState
  current: AdminBlogPost | undefined
  submit: (status: BlogPostStatus) => void
  savePending: boolean
  generalError: string | null
  result: BlogSaveResult | null
  errorFor: (field: string) => string | null
  patch: (patch: Partial<FormState>) => void
  onDeleted: () => void
}

export function PostPublishPanel({
  id,
  form,
  current,
  submit,
  savePending,
  generalError,
  result,
  errorFor,
  patch,
  onDeleted,
}: PostPublishPanelProps) {
  const t = useTranslations()
  const text = useServerText()
  const remove = useDeleteBlogPost()
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <Card className="space-y-3 p-4">
      <h2 className="text-sm font-semibold">{t('admin.blog.publish.title')}</h2>
      <p className="text-xs text-muted-foreground">
        {t('admin.blog.publish.current')}: {t(`admin.blog.status.${form.status}`)}
      </p>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">{t('admin.blog.publish.date')}</span>
        <Input
          type="datetime-local"
          name="publishedAt"
          dir="ltr"
          value={form.publishedAt}
          onChange={(e) => patch({ publishedAt: e.target.value })}
        />
        <span className="block text-xs text-muted-foreground">
          {t('admin.blog.publish.dateHint')}
        </span>
        {errorFor('publishedAt') ? (
          <span className="text-xs text-destructive">{errorFor('publishedAt')}</span>
        ) : null}
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={savePending}
          onClick={() => submit('draft')}
        >
          {t('admin.blog.publish.saveDraft')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={savePending || !form.publishedAt}
          onClick={() => submit('scheduled')}
        >
          {t('admin.blog.publish.schedule')}
        </Button>
        <Button type="button" disabled={savePending} onClick={() => submit('published')}>
          {t('admin.blog.publish.publish')}
        </Button>
      </div>
      {current && current.status !== 'draft' ? (
        <a
          href={`https://hisabche.com/${current.locale}/blog/${current.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-xs text-[hsl(var(--color-primary))] hover:underline"
        >
          {t('admin.blog.publish.view')}
        </a>
      ) : null}
      {generalError ? (
        <p role="alert" className="text-xs text-destructive">
          {generalError}
        </p>
      ) : null}
      {result ? (
        <div role="status" className="space-y-1 text-xs">
          <p className="text-success">{t('admin.blog.publish.saved')}</p>
          {result.revalidated === 'failed' ? (
            <p className="text-warning">{t('admin.blog.publish.revalidateFailed')}</p>
          ) : null}
          {result.revalidated === 'disabled' ? (
            <p className="text-muted-foreground">{t('admin.blog.publish.revalidateDisabled')}</p>
          ) : null}
          {result.warnings.map((w, i) => (
            <p key={`${w.message}-${i}`} className="text-warning">
              {text(w.message)}
            </p>
          ))}
        </div>
      ) : null}
      {id ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            disabled={remove.isPending}
            onClick={() => setConfirmDelete(true)}
          >
            {t('admin.blog.publish.delete')}
          </Button>
          <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('admin.blog.publish.confirmDelete')}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t('admin.blog.publish.deleteDesc', {
                    title: current?.title || form.title,
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => {
                    setConfirmDelete(false)
                    remove.mutate(id, {
                      onSuccess: onDeleted,
                    })
                  }}
                >
                  {t('common.delete')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </Card>
  )
}
