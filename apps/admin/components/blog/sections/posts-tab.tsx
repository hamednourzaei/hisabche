'use client'

// ============================================
// Posts — filters, the table, and the page it is on.
// ============================================

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { apiErrorMessage } from '@hisabche/api'
import {
  BLOG_LOCALES,
  BLOG_POST_STATUSES,
  type BlogLocale,
  type BlogPostStatus,
} from '@hisabche/validation'

import {
  DataTable,
  EmptyState,
  Input,
  PaginationBar,
  SelectField,
  Skeleton,
  type TableColumn,
} from '@/components/ui'
import { ErrorState, useAdminTableT } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminNumber, UNKNOWN_VALUE } from '@/lib/admin-format'
import { cn } from '@/lib/utils'
import { useAdminBlogPosts, type AdminBlogPostSummary } from '@/hooks/use-admin-blog'

import { PAGE_SIZE } from './shared'

// The dot beside each status: one colour, one meaning.

export const STATUS_TONE: Record<BlogPostStatus, string> = {
  draft: 'bg-[hsl(var(--fg-tertiary))]',
  scheduled: 'bg-[hsl(var(--color-warning))]',
  published: 'bg-[hsl(var(--color-success))]',
}

export function PostsTab({ lang }: { lang: string }) {
  const t = useTranslations()
  const [locale, setLocale] = useState<BlogLocale | undefined>(undefined)
  const [status, setStatus] = useState<BlogPostStatus | undefined>(undefined)
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const posts = useAdminBlogPosts({
    locale,
    status,
    q: q.trim() || undefined,
    page,
    pageSize: PAGE_SIZE,
  })

  const total = posts.data?.total ?? 0
  const from = total === 0 ? 0 : page * PAGE_SIZE + 1
  const to = Math.min((page + 1) * PAGE_SIZE, total)
  const displayLocale = useAdminLocale()
  const tableT = useAdminTableT()
  const columns: TableColumn<AdminBlogPostSummary>[] = [
    {
      id: 'title',
      labelKey: 'admin.blog.columns.title',
      locked: true,
      render: (p) => (
        <div className="min-w-0">
          <Link
            href={`/${lang}/blog/${p.id}`}
            className="font-medium text-foreground hover:underline"
          >
            {p.title}
          </Link>
          <span className="block truncate font-mono text-xs text-muted-foreground" dir="ltr">
            /{p.locale}/blog/{p.slug}
          </span>
        </div>
      ),
      sortValue: (p) => p.title,
    },
    {
      id: 'locale',
      labelKey: 'admin.blog.columns.locale',
      showFrom: 'md',
      render: (p) => t(`admin.blog.locales.${p.locale}`),
      sortValue: (p) => p.locale,
    },
    {
      id: 'status',
      labelKey: 'admin.blog.columns.status',
      render: (p) => (
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn('h-2 w-2 shrink-0 rounded-full', STATUS_TONE[p.status])}
          />
          {t(`admin.blog.status.${p.status}`)}
          {p.noindex ? <span className="text-xs text-muted-foreground">noindex</span> : null}
        </span>
      ),
      sortValue: (p) => p.status,
    },
    {
      id: 'views',
      labelKey: 'admin.blog.stats.views',
      align: 'end',
      showFrom: 'md',
      render: (p) => (
        <span className="tabular-nums">{adminNumber(p.stats.views, displayLocale)}</span>
      ),
      sortValue: (p) => p.stats.views,
    },
    {
      id: 'likes',
      labelKey: 'admin.blog.stats.likes',
      align: 'end',
      showFrom: 'lg',
      render: (p) => (
        <span className="tabular-nums">
          {adminNumber(p.stats.likes, displayLocale)} /{' '}
          {adminNumber(p.stats.dislikes, displayLocale)}
        </span>
      ),
      sortValue: (p) => p.stats.likes,
    },
    {
      id: 'rating',
      labelKey: 'admin.blog.stats.rating',
      align: 'end',
      showFrom: 'lg',
      render: (p) => (
        <span className="tabular-nums">
          {p.stats.ratingAvg === null
            ? UNKNOWN_VALUE
            : `${adminNumber(p.stats.ratingAvg, displayLocale, 1)} (${adminNumber(p.stats.ratingCount, displayLocale)})`}
        </span>
      ),
      sortValue: (p) => p.stats.ratingAvg,
    },
    {
      id: 'comments',
      labelKey: 'admin.blog.stats.comments',
      align: 'end',
      render: (p) => (
        <span className="tabular-nums">
          {adminNumber(p.stats.comments, displayLocale)}
          {p.stats.pendingComments
            ? ` + ${adminNumber(p.stats.pendingComments, displayLocale)}`
            : ''}
        </span>
      ),
      sortValue: (p) => p.stats.comments,
    },
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SelectField
          className="h-11 w-full sm:w-44"
          value={locale ?? ''}
          onChange={(value) => {
            setLocale((value || undefined) as BlogLocale | undefined)
            setPage(0)
          }}
          options={[
            { value: '', label: t('admin.blog.filters.allLocales') },
            ...BLOG_LOCALES.map((l) => ({ value: l, label: t(`admin.blog.locales.${l}`) })),
          ]}
          aria-label={t('admin.blog.fields.locale')}
        />
        <SelectField
          className="h-11 w-full sm:w-44"
          value={status ?? ''}
          onChange={(value) => {
            setStatus((value || undefined) as BlogPostStatus | undefined)
            setPage(0)
          }}
          options={[
            { value: '', label: t('admin.blog.filters.allStatuses') },
            ...BLOG_POST_STATUSES.map((s) => ({
              value: s,
              label: t(`admin.blog.status.${s}`),
            })),
          ]}
          aria-label={t('admin.blog.filters.status')}
        />
        <Input
          className="h-11 max-w-xs"
          value={q}
          placeholder={t('admin.blog.filters.search')}
          aria-label={t('admin.blog.filters.search')}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(0)
          }}
        />
      </div>

      {posts.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      ) : posts.isError ? (
        <ErrorState
          message={apiErrorMessage(posts.error, t('admin.blog.errors.load'))}
          onRetry={() => void posts.refetch()}
        />
      ) : (posts.data?.posts.length ?? 0) === 0 ? (
        <EmptyState
          title={t('admin.blog.emptyPosts')}
          description={t('admin.blog.emptyPostsHint')}
        />
      ) : (
        <DataTable
          tableId="admin-blog-posts"
          t={tableT}
          rows={posts.data?.posts ?? []}
          columns={columns}
          rowKey={(p) => p.id}
          paginate={false}
          minWidthClass="min-w-[900px]"
        />
      )}
      <PaginationBar
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        busy={posts.isFetching}
        onPage={setPage}
        showingLabel={t('admin.pagination.showing', { from, to, total })}
        previousLabel={t('admin.pagination.previous')}
        nextLabel={t('admin.pagination.next')}
      />
    </div>
  )
}
