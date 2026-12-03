'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ExternalLink, MessageCircle, Package, Phone, Search, ShoppingBag } from 'lucide-react'
import { usePublicShowcase } from '@hisabche/api'
import { formatMoney, formatNumber, type KnownCurrency } from '@hisabche/formatting'
import { Badge } from '../badge'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../dialog'
import { Input } from '../input'

export interface PublicShowcaseViewProps {
  slug: string
  linkToken?: string | undefined
}

export function PublicShowcaseView({ slug, linkToken }: PublicShowcaseViewProps) {
  const t = useTranslations('publicExperience')
  const tShowcase = useTranslations('publicShowcase')
  const locale = useLocale()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { data, isLoading, isError, error } = usePublicShowcase(slug, page, linkToken)

  const errCode =
    (error as { code?: string; response?: { data?: { code?: string } } } | null)?.code ??
    (error as { response?: { data?: { code?: string } } } | null)?.response?.data?.code

  const filtered = useMemo(() => {
    const items = data?.items ?? []
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (i) => i.title.toLowerCase().includes(q) || (i.category?.toLowerCase().includes(q) ?? false),
    )
  }, [data?.items, search])

  const selected = useMemo(
    () => filtered.find((i) => i.itemId === selectedId) ?? null,
    [filtered, selectedId],
  )

  if (isLoading) {
    return (
      <main className="mx-auto max-w-5xl p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div
              key={k}
              className="h-56 animate-pulse rounded-2xl bg-[hsl(var(--surface-muted))]"
            />
          ))}
        </div>
      </main>
    )
  }

  if (isError || !data) {
    const msg =
      errCode === 'PUBLIC_LINK_REVOKED'
        ? tShowcase('errors.linkRevoked')
        : errCode === 'PUBLIC_LINK_EXPIRED'
          ? tShowcase('errors.linkExpired')
          : errCode === 'PUBLIC_LINK_NOT_FOUND'
            ? tShowcase('errors.linkNotFound')
            : errCode === 'PUBLIC_LINK_REQUIRED'
              ? tShowcase('errors.linkRequired')
              : t('errors.notFound')
    return (
      <main className="mx-auto max-w-xl p-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('showcase.unavailableTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[hsl(var(--fg-secondary))]">
            <p>{msg}</p>
            <a
              href={`/${locale}/public-experience`}
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[hsl(var(--border-default))] px-3 py-2 text-xs font-medium text-[hsl(var(--fg-primary))]"
            >
              {tShowcase('banner.createNewLink')}
            </a>
          </CardContent>
        </Card>
      </main>
    )
  }

  const whatsappClean = data.contactCta.whatsapp?.replace(/\D/g, '')

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4">
      {data.linkWarning === true ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-2xl border border-[hsl(var(--color-warning))] bg-[hsl(var(--color-warning)/0.1)] p-3 text-sm text-[hsl(var(--fg-primary))] sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            {data.linkStatus === 'revoked'
              ? tShowcase('banner.revokedWarning')
              : tShowcase('banner.expiredWarning')}
          </span>
          <a
            href={`/${locale}/public-experience`}
            className="inline-flex min-h-[36px] shrink-0 items-center rounded-xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-3 py-1.5 text-xs font-medium"
          >
            {tShowcase('banner.createNewLink')}
          </a>
        </div>
      ) : null}
      <header className="flex flex-col gap-3 rounded-2xl border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[hsl(var(--fg-primary))]">{data.name}</h1>
          <p className="mt-1 text-xs text-[hsl(var(--fg-secondary))]">
            {t('showcase.itemsCount', { count: data.total })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.contactCta.phone ? (
            <a
              href={`tel:${data.contactCta.phone}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[hsl(var(--border-default))] px-3 py-2 text-sm font-medium text-[hsl(var(--fg-primary))]"
            >
              <Phone className="size-4" aria-hidden="true" />
              <span>{t('cta.call')}</span>
            </a>
          ) : null}
          {whatsappClean ? (
            <a
              href={`https://wa.me/${whatsappClean}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[hsl(var(--color-primary))] px-4 py-2 text-sm font-medium text-white"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              <span>{data.contactCta.ctaLabel || t('cta.whatsapp')}</span>
            </a>
          ) : null}
        </div>
      </header>

      <div className="relative">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[hsl(var(--fg-tertiary))]"
          aria-hidden="true"
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('showcase.searchPlaceholder')}
          className="ps-9"
          aria-label={t('showcase.searchPlaceholder')}
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-[hsl(var(--fg-secondary))]">
            <Package className="size-8 text-[hsl(var(--fg-tertiary))]" aria-hidden="true" />
            <span>{t('showcase.empty')}</span>
          </CardContent>
        </Card>
      ) : (
        <div
          className={
            data.layout === 'list' || data.layout === 'menu'
              ? 'space-y-3'
              : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
          }
        >
          {filtered.map((item) => (
            <Card
              key={item.itemId}
              className="overflow-hidden transition-colors hover:border-[hsl(var(--color-primary)/0.5)]"
            >
              {item.images[0] ? (
                <img
                  src={item.images[0]}
                  alt={item.title}
                  className="h-44 w-full object-cover"
                  loading="lazy"
                />
              ) : null}
              <CardContent className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-[hsl(var(--fg-primary))]">
                    {item.title}
                  </h2>
                  {item.stockStatus !== 'hidden' ? (
                    <Badge
                      variant={item.stockStatus === 'out_of_stock' ? 'destructive' : 'secondary'}
                    >
                      {item.stockCount !== null
                        ? `${formatNumber(item.stockCount, locale, 0)} ${item.unit ?? ''}`
                        : t(`stock.${item.stockStatus}`)}
                    </Badge>
                  ) : null}
                </div>
                {item.category ? (
                  <p className="text-xs text-[hsl(var(--fg-tertiary))]">{item.category}</p>
                ) : null}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm font-bold text-[hsl(var(--color-primary))] tabular-nums">
                    {item.priceMinor !== null && item.currency
                      ? formatMoney(item.priceMinor, item.currency as KnownCurrency, locale)
                      : t('showcase.priceOnRequest')}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedId(item.itemId)}
                  >
                    <ShoppingBag className="me-1 size-3.5" aria-hidden="true" />
                    {t('showcase.details')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {data.total > data.limit ? (
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {t('pagination.prev')}
          </Button>
          <span className="text-xs text-[hsl(var(--fg-secondary))]">
            {formatNumber(page, locale, 0)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page * data.limit >= data.total}
            onClick={() => setPage((p) => p + 1)}
          >
            {t('pagination.next')}
          </Button>
        </div>
      ) : null}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
          </DialogHeader>
          {selected ? (
            <div className="space-y-3 text-sm">
              {selected.images[0] ? (
                <img
                  src={selected.images[0]}
                  alt={selected.title}
                  className="max-h-64 w-full rounded-xl object-cover"
                />
              ) : null}
              <p className="font-semibold text-[hsl(var(--color-primary))]">
                {selected.priceMinor !== null && selected.currency
                  ? formatMoney(selected.priceMinor, selected.currency as KnownCurrency, locale)
                  : t('showcase.priceOnRequest')}
              </p>
              {whatsappClean ? (
                <a
                  href={`https://wa.me/${whatsappClean}?text=${encodeURIComponent(selected.title)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--color-primary))] px-4 py-2 font-medium text-white"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  <span>{t('cta.inquireItem')}</span>
                </a>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </main>
  )
}
