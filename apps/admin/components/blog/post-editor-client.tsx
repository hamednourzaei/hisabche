'use client'

// Create or edit one article. The server is the authority on everything it
// can check — slug uniqueness, alt text, sanitised HTML, the publication
// rule — and its answers land on the field they belong to.
import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { apiErrorFields, apiErrorMessage } from '@hisabche/api'
import { BLOG_LOCALES, type BlogLocale, type BlogPostStatus } from '@hisabche/validation'

import { Card, Input, SelectField, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import {
  useAdminBlogPost,
  useBlogTaxonomy,
  useSaveBlogPost,
  useUploadBlogImage,
  type BlogSaveResult,
} from '@/hooks/use-admin-blog'

import { AiArticleButton } from './ai-article-button'
import { BlogEditor } from './blog-editor'
import { FaqEditor } from './faq-editor'
import { PostCoverCard } from './post-cover-card'
import { PostOrganiseCard } from './post-organise-card'
import { PostPublishPanel } from './post-publish-panel'
import { PostStatsCard, PostTranslationsCard } from './post-side-cards'
import { EMPTY, fromPost, toLocalInput, useServerText, type FormState } from './post-editor-types'
import { SeoPanel } from './seo-panel'

export function PostEditorClient({ id }: { id: string | null }) {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams<{ lang: string }>()
  const search = useSearchParams()
  const lang = params.lang ?? 'fa'
  const text = useServerText()

  const post = useAdminBlogPost(id)
  const save = useSaveBlogPost()
  const uploadCover = useUploadBlogImage()

  const [form, setForm] = useState<FormState>(() => {
    const locale = search.get('locale')
    return {
      ...EMPTY,
      locale: (BLOG_LOCALES as readonly string[]).includes(locale ?? '')
        ? (locale as BlogLocale)
        : 'fa',
      translationGroupId: search.get('group'),
    }
  })
  const [loadedId, setLoadedId] = useState<string | null>(null)
  // Bumped when a generated article is applied: the editor reads its content
  // once, at mount, so new content needs a new mount.
  const [aiVersion, setAiVersion] = useState(0)
  const [result, setResult] = useState<BlogSaveResult | null>(null)
  const [error, setError] = useState<unknown>(null)

  // Fill the form once per loaded post (not on every refetch — that would
  // throw away what the admin is typing).
  if (post.data && post.data.id !== loadedId) {
    setForm(fromPost(post.data))
    setLoadedId(post.data.id)
  }

  const categories = useBlogTaxonomy('categories', form.locale)
  const tags = useBlogTaxonomy('tags', form.locale)

  const fieldErrors = useMemo(() => apiErrorFields(error), [error])
  const errorFor = (field: string) => {
    const hit = fieldErrors.find((f) => f.field === field)
    return hit ? text(hit.message) : null
  }
  const generalError =
    error && fieldErrors.length === 0 ? apiErrorMessage(error, t('admin.blog.errors.save')) : null

  const patch = (p: Partial<FormState>) => setForm((prev) => ({ ...prev, ...p }))

  if (id && post.isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-2xl" />
        ))}
      </div>
    )
  }
  if (id && post.isError) {
    return (
      <ErrorState
        message={apiErrorMessage(post.error, t('admin.blog.errors.load'))}
        onRetry={() => void post.refetch()}
      />
    )
  }

  const submit = (status: BlogPostStatus) => {
    setError(null)
    setResult(null)
    save.mutate(
      {
        id,
        input: {
          locale: form.locale,
          slug: form.slug.trim(),
          title: form.title.trim(),
          excerpt: form.excerpt.trim() || null,
          contentJson: form.json ?? { type: 'doc', content: [] },
          contentHtml: form.html,
          faq: form.faq.filter((f) => f.q.trim() && f.a.trim()),
          coverUrl: form.coverUrl.trim() || null,
          coverAlt: form.coverAlt.trim() || null,
          metaTitle: form.metaTitle.trim() || null,
          metaDescription: form.metaDescription.trim() || null,
          focusKeyword: form.focusKeyword.trim() || null,
          keywords: form.keywords
            .split(/[,،]/)
            .map((k) => k.trim())
            .filter(Boolean),
          canonicalUrl: form.canonicalUrl.trim() || null,
          ogImageUrl: form.ogImageUrl.trim() || null,
          noindex: form.noindex,
          status,
          publishedAt: form.publishedAt ? new Date(form.publishedAt).toISOString() : null,
          categoryId: form.categoryId || null,
          tagIds: form.tagIds,
          translationGroupId: form.translationGroupId,
        },
      },
      {
        onSuccess: (data) => {
          setResult(data)
          setForm((prev) => ({
            ...prev,
            status: data.post.status,
            publishedAt: toLocalInput(data.post.publishedAt),
          }))
          if (!id) router.replace(`/${lang}/blog/${data.post.id}`)
        },
        onError: (err) => setError(err),
      },
    )
  }

  const current = post.data

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">{t('admin.blog.fields.locale')}</span>
              <SelectField
                name="locale"
                className="h-9 w-36"
                value={form.locale}
                disabled={Boolean(id)}
                onChange={(value) =>
                  patch({ locale: value as BlogLocale, categoryId: '', tagIds: [] })
                }
                options={BLOG_LOCALES.map((l) => ({
                  value: l,
                  label: t(`admin.blog.locales.${l}`),
                }))}
                aria-label={t('admin.blog.fields.locale')}
              />
            </label>
            {current?.authorName ? (
              <span className="text-xs text-muted-foreground">
                {t('admin.blog.fields.author')}: {current.authorName}
              </span>
            ) : null}
            <span className="ms-auto">
              <AiArticleButton
                locale={form.locale}
                topic={form.title}
                onApply={(article) => {
                  // ⚠️ `status` and `publishedAt` are NOT touched: a generated
                  // article stays whatever the form was (a draft, for a new
                  // post) until a person saves or publishes it.
                  const category = (categories.data ?? []).find(
                    (item) => item.name === article.categoryName,
                  )
                  patch({
                    title: article.title,
                    excerpt: article.excerpt,
                    html: article.html,
                    json: article.json,
                    faq: article.faq,
                    metaTitle: article.metaTitle,
                    metaDescription: article.metaDescription,
                    focusKeyword: article.focusKeyword,
                    keywords: article.keywords.join('، '),
                    // An existing post keeps its slug: changing it would break its URL.
                    ...(id ? {} : { slug: article.slug }),
                    ...(category ? { categoryId: category.id } : {}),
                  })
                  setAiVersion((value) => value + 1)
                }}
              />
            </span>
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t('admin.blog.fields.title')}</span>
            <Input
              name="title"
              value={form.title}
              className="h-11 text-lg font-semibold"
              onChange={(e) => patch({ title: e.target.value })}
            />
            {errorFor('title') ? (
              <span className="text-xs text-destructive">{errorFor('title')}</span>
            ) : null}
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t('admin.blog.fields.excerpt')}</span>
            <textarea
              name="excerpt"
              rows={2}
              maxLength={500}
              value={form.excerpt}
              onChange={(e) => patch({ excerpt: e.target.value })}
              className="w-full rounded-lg border border-border bg-background p-2 text-sm"
            />
          </label>
        </Card>

        <div data-field="contentHtml">
          <BlogEditor
            key={`${loadedId ?? 'new'}:${aiVersion}`}
            locale={form.locale}
            initialContent={form.json}
            onChange={({ html, json }) => patch({ html, json })}
          />
          {errorFor('contentHtml') ? (
            <p className="mt-1 text-xs text-destructive">{errorFor('contentHtml')}</p>
          ) : null}
        </div>

        <FaqEditor faq={form.faq} onChange={(faq) => patch({ faq })} />
      </div>
      <aside className="space-y-4">
        <PostPublishPanel
          id={id}
          form={form}
          current={current}
          submit={submit}
          savePending={save.isPending}
          generalError={generalError}
          result={result}
          errorFor={errorFor}
          patch={patch}
          onDeleted={() => router.replace(`/${lang}/blog`)}
        />

        <PostOrganiseCard
          form={form}
          patch={patch}
          errorFor={errorFor}
          categories={categories.data ?? []}
          tags={tags.data ?? []}
        />

        <PostCoverCard
          form={form}
          patch={patch}
          errorFor={errorFor}
          onUpload={(file, handlers) => uploadCover.mutate(file, handlers)}
          onError={(error) => setError(error)}
        />

        <SeoPanel
          locale={form.locale}
          title={form.title}
          html={form.html}
          fields={form}
          onChange={(p) => patch(p)}
          errorFor={errorFor}
        />

        {current ? <PostTranslationsCard current={current} lang={lang} /> : null}

        {current ? <PostStatsCard current={current} /> : null}
      </aside>
    </div>
  )
}
