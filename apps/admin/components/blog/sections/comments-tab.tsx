'use client'

// ============================================
// Comments — the moderation queue.
// ============================================

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { apiErrorMessage } from '@hisabche/api'
import { BLOG_COMMENT_STATUSES, type BlogCommentStatus } from '@hisabche/validation'

import { Button, EmptyState, PaginationBar, Skeleton } from '@/components/ui'
import { ErrorState } from '@/components/admin-shell/admin-ui'
import { useAdminLocale } from '@/hooks/use-admin-locale'
import { adminDateTime } from '@/lib/admin-format'
import { useBlogCommentQueue, useModerateBlogComment } from '@/hooks/use-admin-blog'

import { PAGE_SIZE } from './shared'

export function CommentsTab({ lang }: { lang: string }) {
  const dateLocale = useAdminLocale()
  const t = useTranslations()
  const [status, setStatus] = useState<BlogCommentStatus>('pending')
  const [page, setPage] = useState(0)
  const queue = useBlogCommentQueue(status, page, PAGE_SIZE)
  const moderate = useModerateBlogComment()

  const total = queue.data?.total ?? 0
  const from = total === 0 ? 0 : page * PAGE_SIZE + 1
  const to = Math.min((page + 1) * PAGE_SIZE, total)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {BLOG_COMMENT_STATUSES.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={status === s ? 'default' : 'outline'}
            onClick={() => {
              setStatus(s)
              setPage(0)
            }}
          >
            {t(`admin.blog.commentStatus.${s}`)}
          </Button>
        ))}
      </div>
      {queue.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : queue.isError ? (
        <ErrorState
          message={apiErrorMessage(queue.error, t('admin.blog.errors.load'))}
          onRetry={() => void queue.refetch()}
        />
      ) : (queue.data?.comments.length ?? 0) === 0 ? (
        <EmptyState title={t('admin.blog.emptyComments')} />
      ) : (
        <ul className="space-y-2">
          {queue.data?.comments.map((c) => (
            <li
              key={c.id}
              className="space-y-2 rounded-2xl border border-border bg-card p-3 text-sm"
            >
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {c.authorName ?? t('admin.blog.unknownAuthor')}
                </span>
                <time dateTime={c.createdAt} suppressHydrationWarning>
                  {adminDateTime(c.createdAt, dateLocale)}
                </time>
                {c.post ? (
                  <Link className="hover:underline" href={`/${lang}/blog/${c.post.id}`}>
                    {c.post.title}
                  </Link>
                ) : null}
                {c.parentId ? <span>{t('admin.blog.isReply')}</span> : null}
              </p>
              <p className="whitespace-pre-line">{c.body}</p>
              {status === 'pending' || status === 'spam' || status === 'rejected' ? (
                <div className="flex flex-wrap gap-2">
                  {(['approved', 'rejected', 'spam'] as const)
                    .filter((next) => next !== status)
                    .map((next) => (
                      <Button
                        key={next}
                        size="sm"
                        variant={next === 'approved' ? 'default' : 'outline'}
                        disabled={moderate.isPending}
                        onClick={() => moderate.mutate({ id: c.id, status: next })}
                      >
                        {t(`admin.blog.moderate.${next}`)}
                      </Button>
                    ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <PaginationBar
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        busy={queue.isFetching}
        onPage={setPage}
        showingLabel={t('admin.pagination.showing', { from, to, total })}
        previousLabel={t('admin.pagination.previous')}
        nextLabel={t('admin.pagination.next')}
      />
    </div>
  )
}
