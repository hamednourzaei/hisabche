'use client'

// ============================================
// apps/admin/components/blog/editor-panels.tsx
//
// The two panels the toolbar opens: insert a link, insert an image with its alt
// text. Both read the same upload/article endpoints as the rest of the console.
// ============================================

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { type Editor } from '@tiptap/react'
import { apiErrorMessage } from '@hisabche/api'
import { type BlogLocale } from '@hisabche/validation'

import { Button, Input } from '@/components/ui'
import { useAdminBlogPosts, useUploadBlogImage } from '@/hooks/use-admin-blog'

export function ImageAltEditor({ editor, alt }: { editor: Editor; alt: string }) {
  const t = useTranslations()
  const [value, setValue] = useState(alt)
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim())
          editor.chain().focus().updateAttributes('image', { alt: value.trim() }).run()
      }}
    >
      <Input
        className="h-8 w-56"
        value={value}
        required
        aria-label={t('admin.blog.editor.imageAlt')}
        placeholder={t('admin.blog.editor.imageAlt')}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button type="submit" size="sm">
        {t('admin.blog.editor.apply')}
      </Button>
    </form>
  )
}

/**
 * A link: an article of this blog (searched, same language, published) or any
 * URL. Internal links are stored with the locale prefix; the server still
 * checks and adds `nofollow` for links into the app.
 */
export function LinkPanel({
  editor,
  locale,
  onDone,
}: {
  editor: Editor
  locale: BlogLocale
  onDone: () => void
}) {
  const t = useTranslations()
  const [href, setHref] = useState((editor.getAttributes('link').href as string | undefined) ?? '')
  const [query, setQuery] = useState('')
  const search = useAdminBlogPosts({
    locale,
    status: 'published',
    q: query || undefined,
    page: 0,
    pageSize: 8,
  })

  const apply = (url: string) => {
    const chain = editor.chain().focus().extendMarkRange('link')
    if (url.trim()) chain.setLink({ href: url.trim() }).run()
    else chain.unsetLink().run()
    onDone()
  }

  return (
    <div className="space-y-2 border-t border-border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          dir="ltr"
          className="h-9 min-w-64 flex-1"
          value={href}
          placeholder="https://… /fa/blog/…"
          aria-label={t('admin.blog.editor.linkUrl')}
          onChange={(e) => setHref(e.target.value)}
        />
        <Button type="button" size="sm" onClick={() => apply(href)}>
          {t('admin.blog.editor.apply')}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => apply('')}>
          {t('admin.blog.editor.unlink')}
        </Button>
      </div>
      <Input
        className="h-9"
        value={query}
        placeholder={t('admin.blog.editor.searchArticles')}
        aria-label={t('admin.blog.editor.searchArticles')}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="max-h-48 space-y-1 overflow-y-auto">
        {(search.data?.posts ?? []).map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="w-full rounded-lg px-2 py-1 text-start hover:bg-accent"
              onClick={() => apply(`/${locale}/blog/${p.slug}`)}
            >
              {p.title}{' '}
              <span className="text-xs text-muted-foreground" dir="ltr">
                /{locale}/blog/{p.slug}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ImagePanel({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const t = useTranslations()
  const upload = useUploadBlogImage()
  const [file, setFile] = useState<File | null>(null)
  const [alt, setAlt] = useState('')
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      className="flex flex-wrap items-end gap-2 border-t border-border p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault()
        if (!file || !alt.trim()) return
        setError(null)
        upload.mutate(file, {
          onSuccess: (url) => {
            editor.chain().focus().setImage({ src: url, alt: alt.trim() }).run()
            onDone()
          },
          onError: (err) => setError(apiErrorMessage(err, t('admin.blog.errors.upload'))),
        })
      }}
    >
      <label className="space-y-1">
        <span className="block text-xs text-muted-foreground">
          {t('admin.blog.editor.imageFile')}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          required
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      <label className="flex-1 space-y-1">
        <span className="block text-xs text-muted-foreground">
          {t('admin.blog.editor.imageAlt')}
        </span>
        <Input value={alt} required onChange={(e) => setAlt(e.target.value)} />
      </label>
      <Button type="submit" size="sm" disabled={upload.isPending || !file || !alt.trim()}>
        {upload.isPending ? t('admin.blog.editor.uploading') : t('admin.blog.editor.insertImage')}
      </Button>
      {error ? (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  )
}
