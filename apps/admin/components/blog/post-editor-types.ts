'use client'

// ============================================
// apps/admin/components/blog/post-editor-types.ts
//
// The form model and the three conversions the editor needs. They live outside
// the screen so a card can be moved without dragging the whole state with it.
// ============================================

import { useTranslations } from 'next-intl'

import { type BlogFaqItem, type BlogLocale, type BlogPostStatus } from '@hisabche/validation'

import type { AdminBlogPost } from '@/hooks/use-admin-blog'

import type { SeoFields } from './seo-panel'

export interface FormState extends SeoFields {
  locale: BlogLocale
  title: string
  excerpt: string
  html: string
  json: Record<string, unknown> | null
  faq: BlogFaqItem[]
  coverUrl: string
  coverAlt: string
  status: BlogPostStatus
  /** `datetime-local` value (the admin's clock). */
  publishedAt: string
  categoryId: string
  tagIds: string[]
  translationGroupId: string | null
}

export const EMPTY: FormState = {
  locale: 'fa',
  title: '',
  excerpt: '',
  html: '',
  json: null,
  faq: [],
  coverUrl: '',
  coverAlt: '',
  status: 'draft',
  publishedAt: '',
  categoryId: '',
  tagIds: [],
  translationGroupId: null,
  focusKeyword: '',
  keywords: '',
  metaTitle: '',
  metaDescription: '',
  slug: '',
  canonicalUrl: '',
  ogImageUrl: '',
  noindex: false,
}

/** ISO → `YYYY-MM-DDTHH:mm` in the browser's zone, for datetime-local. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromPost(post: AdminBlogPost): FormState {
  return {
    locale: post.locale,
    title: post.title,
    excerpt: post.excerpt,
    html: post.contentHtml,
    json: post.contentJson,
    faq: post.faq,
    coverUrl: post.coverUrl ?? '',
    coverAlt: post.coverAlt ?? '',
    status: post.status,
    publishedAt: toLocalInput(post.publishedAt),
    categoryId: post.categoryId ?? '',
    tagIds: post.tagIds,
    translationGroupId: post.translationGroupId,
    focusKeyword: post.focusKeyword ?? '',
    keywords: post.keywords.join('، '),
    metaTitle: post.metaTitle ?? '',
    metaDescription: post.metaDescription ?? '',
    slug: post.slug,
    canonicalUrl: post.canonicalUrl ?? '',
    ogImageUrl: post.ogImageUrl ?? '',
    noindex: post.noindex,
  }
}

/** `blog.errors.imageAlt:2` → the translated sentence with its value. */
export function useServerText() {
  const t = useTranslations()
  return (message: string) => {
    const [key, ...rest] = message.split(':')
    const value = rest.join(':')
    if (!key || !key.startsWith('blog.')) return message
    return t(key, { index: value, href: value, claim: value })
  }
}
