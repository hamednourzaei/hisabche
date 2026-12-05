'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  QrCode,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { PUBLIC_EXPERIENCE_BY_INDUSTRY, type IndustryKey } from '@hisabche/validation'
import {
  apiErrorMessage,
  useAvailability,
  useBookingPages,
  useBookingPageServices,
  useCreateAvailabilityException,
  useCreateBookingPage,
  useCreatePublicLink,
  useCreateShowcase,
  useDecidePublicBooking,
  useDeleteAvailabilityException,
  useDeletePublicLink,
  useMyCapabilities,
  usePendingBookings,
  useProducts,
  useProduct,
  usePublicLinks,
  useReplaceAvailabilityRules,
  useRevokePublicLink,
  useSendPublicLink,
  useShowcaseItems,
  useShowcases,
  useUpdateBookingPage,
  useUpdateShowcase,
  useUpsertBookingPageServices,
  useUpsertShowcaseItems,
  useWorkspaceProfile,
  type PublicLinkRecord,
} from '@hisabche/api'
import { useDateFormat } from '../../../hooks/use-date-format'
import { DataTable } from '../data-table/data-table'
import type { TableColumn } from '../data-table/table-types'
import { PageShellHeader, PageTemplate } from '../page-template'
import { SegmentedControl } from '../segmented-control'
import { SelectField } from '../select-field'
import { Badge } from '../badge'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { BookingPageContactEditor } from './booking-page-contact-editor'

type HubTab = 'showcases' | 'bookingPages' | 'links' | 'approvals'

/** The server's `customerLink.outcome` on an approval, read without trusting its shape. */
function customerLinkOutcome(result: unknown): string | null {
  if (typeof result !== 'object' || result === null) return null
  const link = (result as { customerLink?: unknown }).customerLink
  if (typeof link !== 'object' || link === null) return null
  const outcome = (link as { outcome?: unknown }).outcome
  return typeof outcome === 'string' ? outcome : null
}

export function PublicExperienceHubContainer() {
  const t = useTranslations('publicExperience')
  const tRoot = useTranslations()
  const locale = useLocale()
  const caps = useMyCapabilities()
  const profileQuery = useWorkspaceProfile()

  const industryGating = useMemo(() => {
    const types = (profileQuery.data?.businessTypes ?? []) as IndustryKey[]
    if (types.length === 0) return { allowShowcase: true, allowBooking: true }
    let allowShowcase = false
    let allowBooking = false
    for (const key of types) {
      const rule = PUBLIC_EXPERIENCE_BY_INDUSTRY[key]
      if (!rule) {
        allowShowcase = true
        allowBooking = true
        continue
      }
      if (rule.showcaseState !== 'not_applicable') allowShowcase = true
      if (rule.bookingState !== 'not_applicable') allowBooking = true
    }
    return { allowShowcase, allowBooking }
  }, [profileQuery.data?.businessTypes])

  const canManageShowcases = caps.can('showcase.manage') === true && industryGating.allowShowcase
  const canManageBookingPages =
    caps.can('bookingpage.manage') === true && industryGating.allowBooking
  const canCreateLinks = caps.can('publiclink.create') === true
  const canSendLinks = caps.can('publiclink.send') === true
  const canApproveBookings = caps.can('booking.approve') === true && industryGating.allowBooking
  const canViewBookings =
    (caps.can('booking.view_all') === true || caps.can('booking.view_own') === true) &&
    industryGating.allowBooking
  const canManageAvailability =
    caps.can('availability.manage_own') === true && industryGating.allowBooking

  const availableTabs = useMemo(() => {
    const list: Array<{ value: HubTab; label: string }> = []
    if (canManageShowcases) list.push({ value: 'showcases', label: t('hub.tabs.showcases') })
    if (canManageBookingPages || canManageAvailability) {
      list.push({ value: 'bookingPages', label: t('hub.tabs.bookingPages') })
    }
    if (canCreateLinks || canSendLinks) list.push({ value: 'links', label: t('hub.tabs.links') })
    if (canViewBookings) list.push({ value: 'approvals', label: t('hub.tabs.approvals') })
    return list
  }, [
    canManageShowcases,
    canManageBookingPages,
    canManageAvailability,
    canCreateLinks,
    canSendLinks,
    canViewBookings,
    t,
  ])

  const [tab, setTab] = useState<HubTab>('showcases')
  const activeTab: HubTab = availableTabs.some((x) => x.value === tab)
    ? tab
    : (availableTabs[0]?.value ?? 'links')

  // Gate every query behind explicit capability check (denied = 0 queries).
  const showcasesQuery = useShowcases(canManageShowcases || canCreateLinks || canSendLinks)
  const bookingPagesQuery = useBookingPages(
    canManageBookingPages || canCreateLinks || canSendLinks || canViewBookings,
  )
  const productsQuery = useProducts({ page: 1, limit: 100 })
  const availabilityQuery = useAvailability(canManageBookingPages || canManageAvailability)
  const linksQuery = usePublicLinks(canCreateLinks || canSendLinks)
  const pendingQuery = usePendingBookings(canViewBookings)

  const createShowcase = useCreateShowcase()
  const updateShowcase = useUpdateShowcase()
  const upsertShowcaseItems = useUpsertShowcaseItems()
  const createBookingPage = useCreateBookingPage()
  const updateBookingPage = useUpdateBookingPage()
  const upsertServices = useUpsertBookingPageServices()
  const replaceRules = useReplaceAvailabilityRules()
  const createException = useCreateAvailabilityException()
  const deleteException = useDeleteAvailabilityException()
  const createLink = useCreatePublicLink()
  const revokeLink = useRevokePublicLink()
  const deleteLink = useDeletePublicLink()
  const sendLink = useSendPublicLink()
  const decideBooking = useDecidePublicBooking()
  const { date: formatDate } = useDateFormat()

  const [scName, setScName] = useState('')
  const [scSlug, setScSlug] = useState('')
  const [scLayout, setScLayout] = useState<'grid' | 'list' | 'menu'>('grid')
  const [scStockDisplay, setScStockDisplay] = useState<'none' | 'status' | 'count'>('status')
  const [scShowPrice, setScShowPrice] = useState(true)
  const [scVisibility, setScVisibility] = useState<'public' | 'link_only'>('public')
  const [selectedShowcaseId, setSelectedShowcaseId] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [pickedProductIds, setPickedProductIds] = useState<string[] | null>(null)

  const effectiveShowcaseId = selectedShowcaseId || showcasesQuery.data?.[0]?.id || ''
  const showcaseItemsQuery = useShowcaseItems(effectiveShowcaseId, canManageShowcases)
  const effectivePickedProductIds =
    pickedProductIds ?? (showcaseItemsQuery.data ?? []).map((i) => i.product_id)

  const [bpName, setBpName] = useState('')
  const [bpSlug, setBpSlug] = useState('')
  const [bpMode, setBpMode] = useState<'manual' | 'automatic'>('manual')
  const [bpTimezone, setBpTimezone] = useState(locale === 'af' ? 'Asia/Kabul' : 'Asia/Tehran')
  const [bpVisibility, setBpVisibility] = useState<'public' | 'link_only'>('public')
  const [bpWhatsapp, setBpWhatsapp] = useState('')
  const [bpTelegram, setBpTelegram] = useState('')
  const [selectedPageId, setSelectedPageId] = useState('')
  const [bpServiceId, setBpServiceId] = useState('')
  const [bpDuration, setBpDuration] = useState('30')
  // The service's usual length (5 Dec 2026) is the slot length on the page —
  // until the owner types one for this page, which then wins.
  const [bpDurationTouched, setBpDurationTouched] = useState(false)
  const bpServiceDetail = useProduct(bpServiceId || undefined)
  const bpServiceLength =
    typeof (bpServiceDetail.data as { sessionDurationMin?: unknown } | undefined)
      ?.sessionDurationMin === 'number'
      ? (bpServiceDetail.data as { sessionDurationMin: number }).sessionDurationMin
      : null
  const effectiveBpDuration =
    !bpDurationTouched && bpServiceLength !== null ? String(bpServiceLength) : bpDuration
  const [bpBufferBefore, setBpBufferBefore] = useState('0')
  const [bpBufferAfter, setBpBufferAfter] = useState('0')

  const effectivePageId = selectedPageId || bookingPagesQuery.data?.[0]?.id || ''
  const pageServicesQuery = useBookingPageServices(effectivePageId, canManageBookingPages)

  const [linkTargetType, setLinkTargetType] = useState<'showcase' | 'booking_page'>('showcase')
  const [linkTargetId, setLinkTargetId] = useState('')
  const [linkLocale, setLinkLocale] = useState<'fa' | 'af' | 'en'>(
    locale === 'af' || locale === 'en' ? locale : 'fa',
  )
  const [generatedQr, setGeneratedQr] = useState<{
    shareUrl: string
    qrDataUrl: string
    qrSvg: string
  } | null>(null)
  const [recentShareUrls, setRecentShareUrls] = useState<Record<string, string>>({})
  const [sendPhone, setSendPhone] = useState('')
  const [declineReason, setDeclineReason] = useState('')

  const linkTargetsById = useMemo(() => {
    const map = new Map<
      string,
      { name: string; slug: string; status: 'draft' | 'active' | 'archived' }
    >()
    for (const sc of showcasesQuery.data ?? []) {
      map.set(sc.id, { name: sc.name, slug: sc.slug, status: sc.status })
    }
    for (const bp of bookingPagesQuery.data ?? []) {
      map.set(bp.id, { name: bp.name, slug: bp.slug, status: bp.status })
    }
    return map
  }, [showcasesQuery.data, bookingPagesQuery.data])

  const linkColumns = useMemo<TableColumn<PublicLinkRecord>[]>(
    () => [
      {
        id: 'title',
        labelKey: 'publicExperience.hub.links.columns.title',
        labelFallback: 'عنوان',
        locked: true,
        sortValue: (link) => linkTargetsById.get(link.target_id)?.name ?? link.target_type,
        render: (link) => {
          const target = linkTargetsById.get(link.target_id)
          const targetLabel =
            link.target_type === 'showcase' ? t('hub.tabs.showcases') : t('hub.tabs.bookingPages')
          return (
            <div className="space-y-0.5">
              <div className="font-medium text-[hsl(var(--fg-primary))]">
                {target ? target.name : targetLabel}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[hsl(var(--fg-secondary))]">
                <span>{target ? `/${target.slug}` : link.target_type}</span>
                {target && target.status !== 'active' ? (
                  <Badge variant="secondary">{t('hub.links.draftWarning')}</Badge>
                ) : null}
                <span>·</span>
                <span>{t('hub.links.views', { count: link.view_count })}</span>
                {link.revoked_at ? (
                  <Badge variant="destructive">{t('hub.links.revoked')}</Badge>
                ) : null}
              </div>
            </div>
          )
        },
      },
      {
        id: 'createdAt',
        labelKey: 'publicExperience.hub.links.columns.createdAt',
        labelFallback: 'تاریخ ایجاد',
        sortValue: (link) => link.created_at,
        render: (link) => (
          <span className="text-xs text-[hsl(var(--fg-secondary))]">
            {formatDate(link.created_at)}
          </span>
        ),
      },
      {
        id: 'viewLink',
        labelKey: 'publicExperience.hub.links.columns.viewLink',
        labelFallback: 'نمایش لینک',
        render: (link) => {
          const target = linkTargetsById.get(link.target_id)
          const directShareUrl = recentShareUrls[link.id]
          const routeSegment = link.target_type === 'showcase' ? 'showcase' : 'book'
          const fallbackUrl = target ? `/${locale}/p/${target.slug}/${routeSegment}` : null
          const href = directShareUrl ?? fallbackUrl

          if (!href) {
            return <span className="text-xs text-[hsl(var(--fg-tertiary))]">—</span>
          }

          return (
            <div className="flex items-center gap-1.5">
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[hsl(var(--border-default))] px-2.5 py-1 text-xs font-medium text-[hsl(var(--fg-primary))] hover:bg-[hsl(var(--surface-muted))]"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>{t('hub.links.viewLink')}</span>
              </a>
              {directShareUrl ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={t('hub.links.copyLink')}
                  onClick={() => {
                    void navigator.clipboard?.writeText(directShareUrl)
                    toast.success(t('hub.links.copied'))
                  }}
                >
                  <Copy className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          )
        },
      },
      {
        id: 'actions',
        labelKey: 'publicExperience.hub.links.columns.actions',
        labelFallback: 'عملیات',
        locked: true,
        render: (link) => (
          <div className="flex flex-wrap items-center gap-1.5">
            {canSendLinks && !link.revoked_at ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!sendPhone.trim() || sendLink.isPending}
                onClick={() =>
                  void sendLink.mutateAsync({
                    linkId: link.id,
                    recipientPhone: sendPhone.trim(),
                    channel: 'whatsapp',
                  })
                }
              >
                <Send className="me-1 size-3" aria-hidden="true" />
                {t('cta.whatsapp')}
              </Button>
            ) : null}
            {canCreateLinks && !link.revoked_at ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={revokeLink.isPending}
                onClick={() => void revokeLink.mutateAsync(link.id)}
              >
                <XCircle className="me-1 size-3" aria-hidden="true" />
                {t('hub.links.revoke')}
              </Button>
            ) : null}
            {canCreateLinks ? (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={deleteLink.isPending}
                onClick={async () => {
                  try {
                    await deleteLink.mutateAsync(link.id)
                  } catch (err) {
                    toast.error(apiErrorMessage(err, t('errors.forbidden')))
                  }
                }}
              >
                <Trash2 className="me-1 size-3" aria-hidden="true" />
                {t('hub.links.delete')}
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [
      canCreateLinks,
      canSendLinks,
      deleteLink,
      formatDate,
      linkTargetsById,
      locale,
      recentShareUrls,
      revokeLink,
      sendLink,
      sendPhone,
      t,
    ],
  )

  if (caps.isLoading) {
    return (
      <PageTemplate template="hub">
        <PageShellHeader title={t('hub.title')} subtitle={t('hub.subtitle')} />
        <div className="h-40 animate-pulse rounded-2xl bg-[hsl(var(--surface-muted))]" />
      </PageTemplate>
    )
  }

  if (availableTabs.length === 0) {
    return (
      <PageTemplate template="hub">
        <PageShellHeader title={t('hub.title')} subtitle={t('hub.subtitle')} />
        <Card>
          <CardContent className="py-8 text-center text-sm text-[hsl(var(--fg-secondary))]">
            {t('errors.forbidden')}
          </CardContent>
        </Card>
      </PageTemplate>
    )
  }

  return (
    <PageTemplate template="hub">
      <PageShellHeader title={t('hub.title')} subtitle={t('hub.subtitle')} />
      <div className="space-y-4">
        <SegmentedControl
          label={t('hub.title')}
          value={activeTab}
          onChange={(v) => setTab(v as HubTab)}
          options={availableTabs}
        />

        {activeTab === 'showcases' && canManageShowcases ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('hub.showcase.createTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input
                  value={scName}
                  onChange={(e) => setScName(e.target.value)}
                  placeholder={t('hub.showcase.namePlaceholder')}
                />
                <Input
                  value={scSlug}
                  onChange={(e) => setScSlug(e.target.value)}
                  placeholder={t('hub.showcase.slugPlaceholder')}
                />
                <div className="grid grid-cols-2 gap-2">
                  <SelectField
                    value={scLayout}
                    onChange={(v) => setScLayout(v as 'grid' | 'list' | 'menu')}
                    options={[
                      { value: 'grid', label: t('hub.showcase.layoutGrid') },
                      { value: 'list', label: t('hub.showcase.layoutList') },
                      { value: 'menu', label: t('hub.showcase.layoutMenu') },
                    ]}
                  />
                  <SelectField
                    value={scStockDisplay}
                    onChange={(v) => setScStockDisplay(v as 'none' | 'status' | 'count')}
                    options={[
                      { value: 'status', label: t('hub.showcase.stockStatus') },
                      { value: 'count', label: t('hub.showcase.stockCount') },
                      { value: 'none', label: t('hub.showcase.stockNone') },
                    ]}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <SelectField
                    value={scVisibility}
                    onChange={(v) => setScVisibility(v as 'public' | 'link_only')}
                    options={[
                      { value: 'public', label: 'Public' },
                      { value: 'link_only', label: 'Link Only' },
                    ]}
                  />
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[hsl(var(--border-default))] px-3 py-2 text-xs">
                    <input
                      type="checkbox"
                      checked={scShowPrice}
                      onChange={(e) => setScShowPrice(e.target.checked)}
                    />
                    <span>{t('cta.order')} / Price</span>
                  </label>
                </div>
                <Button
                  type="button"
                  disabled={!scName.trim() || !scSlug.trim() || createShowcase.isPending}
                  onClick={async () => {
                    try {
                      const created = await createShowcase.mutateAsync({
                        name: scName.trim(),
                        slug: scSlug.trim(),
                        status: 'active',
                        visibilityMode: scVisibility,
                        layout: scLayout,
                        showPrice: scShowPrice,
                        stockDisplay: scStockDisplay,
                        contactCta: {},
                      })
                      setSelectedShowcaseId(created.id)
                      setPickedProductIds([])
                      setScName('')
                      setScSlug('')
                      toast.success(t('hub.showcase.save'))
                    } catch (err) {
                      toast.error(apiErrorMessage(err, t('errors.forbidden')))
                    }
                  }}
                >
                  {t('hub.showcase.save')}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('hub.showcase.itemsTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <SelectField
                      value={effectiveShowcaseId}
                      onChange={(v) => {
                        setSelectedShowcaseId(v)
                        setPickedProductIds(null)
                      }}
                      options={(showcasesQuery.data ?? []).map((s) => ({
                        value: s.id,
                        label: `${s.name} (/${s.slug}) [${s.status}]`,
                      }))}
                      placeholder={t('hub.showcase.pickShowcase')}
                    />
                  </div>
                  {effectiveShowcaseId ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const current = (showcasesQuery.data ?? []).find(
                          (s) => s.id === effectiveShowcaseId,
                        )
                        if (!current) return
                        const nextStatus = current.status === 'active' ? 'draft' : 'active'
                        void updateShowcase
                          .mutateAsync({ id: current.id, status: nextStatus })
                          .then(() => toast.success(nextStatus))
                          .catch((err) => toast.error(apiErrorMessage(err, t('errors.forbidden'))))
                      }}
                    >
                      {(showcasesQuery.data ?? []).find((s) => s.id === effectiveShowcaseId)
                        ?.status === 'active'
                        ? 'Archive/Draft'
                        : 'Activate'}
                    </Button>
                  ) : null}
                  {(() => {
                    const current = (showcasesQuery.data ?? []).find(
                      (s) => s.id === effectiveShowcaseId,
                    )
                    return current ? (
                      <a
                        href={`/${locale}/p/${current.slug}/showcase`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-[hsl(var(--border-default))] px-2"
                      >
                        <ExternalLink className="size-4" aria-hidden="true" />
                      </a>
                    ) : null
                  })()}
                </div>
                <Input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="..."
                />
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-[hsl(var(--border-default))] p-2">
                  {(productsQuery.data?.products ?? [])
                    .filter((p) =>
                      !productSearch.trim()
                        ? true
                        : p.name.toLowerCase().includes(productSearch.trim().toLowerCase()),
                    )
                    .map((p) => {
                      const pid = p.id ?? ''
                      const checked = effectivePickedProductIds.includes(pid)
                      return (
                        <label
                          key={pid}
                          className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-[hsl(var(--surface-muted))]"
                        >
                          <span>{p.name}</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setPickedProductIds(
                                checked
                                  ? effectivePickedProductIds.filter((x) => x !== pid)
                                  : [...effectivePickedProductIds, pid],
                              )
                            }
                          />
                        </label>
                      )
                    })}
                </div>
                <Button
                  type="button"
                  disabled={!effectiveShowcaseId || upsertShowcaseItems.isPending}
                  onClick={async () => {
                    if (!effectiveShowcaseId) return
                    try {
                      await upsertShowcaseItems.mutateAsync({
                        showcaseId: effectiveShowcaseId,
                        items: effectivePickedProductIds.map((productId, sortOrder) => ({
                          productId,
                          sortOrder,
                          customImages: [],
                        })),
                      })
                      toast.success(t('hub.showcase.saveItems'))
                    } catch (err) {
                      toast.error(apiErrorMessage(err, t('errors.forbidden')))
                    }
                  }}
                >
                  {t('hub.showcase.saveItems')}
                </Button>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {activeTab === 'bookingPages' && (canManageBookingPages || canManageAvailability) ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {canManageBookingPages ? (
              <Card>
                <CardHeader>
                  <CardTitle>{t('hub.booking.createTitle')}</CardTitle>
                  <CardDescription>{t('hub.booking.modeExplain')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Input
                    value={bpName}
                    onChange={(e) => setBpName(e.target.value)}
                    placeholder={t('hub.booking.namePlaceholder')}
                  />
                  <Input
                    value={bpSlug}
                    onChange={(e) => setBpSlug(e.target.value)}
                    placeholder={t('hub.booking.slugPlaceholder')}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <SelectField
                      value={bpMode}
                      onChange={(v) => setBpMode(v as 'manual' | 'automatic')}
                      options={[
                        { value: 'manual', label: t('hub.booking.modeManual') },
                        { value: 'automatic', label: t('hub.booking.modeAutomatic') },
                      ]}
                    />
                    <SelectField
                      value={bpTimezone}
                      onChange={setBpTimezone}
                      options={[
                        { value: 'Asia/Tehran', label: 'Asia/Tehran' },
                        { value: 'Asia/Kabul', label: 'Asia/Kabul' },
                        { value: 'Asia/Dubai', label: 'Asia/Dubai' },
                        { value: 'UTC', label: 'UTC' },
                      ]}
                    />
                  </div>
                  <SelectField
                    value={bpVisibility}
                    onChange={(v) => setBpVisibility(v as 'public' | 'link_only')}
                    options={[
                      { value: 'public', label: 'Public' },
                      { value: 'link_only', label: 'Link Only' },
                    ]}
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Input
                      value={bpWhatsapp}
                      onChange={(e) => setBpWhatsapp(e.target.value)}
                      placeholder={t('hub.booking.contactWhatsapp')}
                      aria-label={t('hub.booking.contactWhatsapp')}
                      inputMode="tel"
                      dir="ltr"
                    />
                    <Input
                      value={bpTelegram}
                      onChange={(e) => setBpTelegram(e.target.value)}
                      placeholder={t('hub.booking.contactTelegram')}
                      aria-label={t('hub.booking.contactTelegram')}
                      dir="ltr"
                    />
                  </div>
                  <Button
                    type="button"
                    disabled={!bpName.trim() || !bpSlug.trim() || createBookingPage.isPending}
                    onClick={async () => {
                      try {
                        const created = await createBookingPage.mutateAsync({
                          name: bpName.trim(),
                          slug: bpSlug.trim(),
                          status: 'active',
                          visibilityMode: bpVisibility,
                          confirmationMode: bpMode,
                          leadTimeMin: 60,
                          horizonDays: 30,
                          holdTtlSec: 300,
                          pendingExpireMin: 1440,
                          requirePhoneOtp: false,
                          collectFields: { name: true, phone: true, notes: true },
                          timezone: bpTimezone,
                          ...(bpWhatsapp.trim() ? { contactWhatsapp: bpWhatsapp.trim() } : {}),
                          ...(bpTelegram.trim() ? { contactTelegram: bpTelegram.trim() } : {}),
                        })
                        setSelectedPageId(created.id)
                        setBpName('')
                        setBpSlug('')
                        toast.success(t('hub.booking.save'))
                      } catch (err) {
                        toast.error(apiErrorMessage(err, t('errors.forbidden')))
                      }
                    }}
                  >
                    {t('hub.booking.save')}
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>{t('hub.booking.serviceAndHoursTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {canManageBookingPages ? (
                  <>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <SelectField
                          value={effectivePageId}
                          onChange={setSelectedPageId}
                          options={(bookingPagesQuery.data ?? []).map((b) => ({
                            value: b.id,
                            label: `${b.name} (/${b.slug}) [${b.status}]`,
                          }))}
                        />
                      </div>
                      {effectivePageId ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const current = (bookingPagesQuery.data ?? []).find(
                              (b) => b.id === effectivePageId,
                            )
                            if (!current) return
                            const nextMode =
                              current.confirmation_mode === 'manual' ? 'automatic' : 'manual'
                            void updateBookingPage
                              .mutateAsync({ id: current.id, confirmationMode: nextMode })
                              .then(() => toast.success(nextMode))
                              .catch((err) =>
                                toast.error(apiErrorMessage(err, t('errors.forbidden'))),
                              )
                          }}
                        >
                          {(bookingPagesQuery.data ?? []).find((b) => b.id === effectivePageId)
                            ?.confirmation_mode === 'manual'
                            ? t('hub.booking.modeAutomatic')
                            : t('hub.booking.modeManual')}
                        </Button>
                      ) : null}
                    </div>
                    {(() => {
                      const current = (bookingPagesQuery.data ?? []).find(
                        (b) => b.id === effectivePageId,
                      )
                      return current ? (
                        <BookingPageContactEditor
                          key={current.id}
                          whatsapp={current.contact_whatsapp ?? null}
                          telegram={current.contact_telegram ?? null}
                          saving={updateBookingPage.isPending}
                          onSave={(contact) =>
                            void updateBookingPage
                              .mutateAsync({ id: current.id, ...contact })
                              .then(() => toast.success(t('hub.booking.contactSaved')))
                              .catch((err) =>
                                toast.error(apiErrorMessage(err, t('errors.forbidden'))),
                              )
                          }
                          labels={{
                            whatsapp: t('hub.booking.contactWhatsapp'),
                            telegram: t('hub.booking.contactTelegram'),
                            hint: t('hub.booking.contactHint'),
                            save: t('hub.booking.contactSave'),
                          }}
                        />
                      ) : null
                    })()}
                    <div className="grid grid-cols-4 gap-2">
                      <div className="col-span-2">
                        <SelectField
                          value={bpServiceId}
                          onChange={(value) => {
                            setBpServiceId(value)
                            setBpDurationTouched(false)
                          }}
                          options={(productsQuery.data?.products ?? []).map((p) => ({
                            value: p.id ?? '',
                            label: p.name,
                          }))}
                          placeholder={t('hub.booking.pickService')}
                        />
                      </div>
                      <Input
                        type="number"
                        value={effectiveBpDuration}
                        onChange={(e) => {
                          setBpDurationTouched(true)
                          setBpDuration(e.target.value)
                        }}
                        placeholder="30"
                      />
                      <Input
                        type="number"
                        value={bpBufferAfter}
                        onChange={(e) => setBpBufferAfter(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <Button
                      type="button"
                      disabled={!effectivePageId || !bpServiceId || upsertServices.isPending}
                      onClick={async () => {
                        if (!effectivePageId || !bpServiceId) return
                        const existing = (pageServicesQuery.data ?? []).filter(
                          (s) => s.service_product_id !== bpServiceId,
                        )
                        const merged = [
                          ...existing.map((s, idx) => ({
                            serviceProductId: s.service_product_id,
                            resourceId: s.resource_id ?? undefined,
                            durationMin: s.duration_min,
                            bufferBeforeMin: s.buffer_before_min,
                            bufferAfterMin: s.buffer_after_min,
                            priceDisplay: s.price_display,
                            allowedStaffIds: s.allowed_staff_ids,
                            sortOrder: idx,
                          })),
                          {
                            serviceProductId: bpServiceId,
                            durationMin: Math.max(5, Number(effectiveBpDuration) || 30),
                            bufferBeforeMin: Math.max(0, Number(bpBufferBefore) || 0),
                            bufferAfterMin: Math.max(0, Number(bpBufferAfter) || 0),
                            priceDisplay: 'live' as const,
                            allowedStaffIds: [],
                            sortOrder: existing.length,
                          },
                        ]
                        try {
                          await upsertServices.mutateAsync({
                            bookingPageId: effectivePageId,
                            services: merged,
                          })
                          setBpServiceId('')
                          setBpDurationTouched(false)
                          setBpBufferBefore('0')
                          toast.success(t('hub.booking.saveService'))
                        } catch (err) {
                          toast.error(apiErrorMessage(err, t('errors.forbidden')))
                        }
                      }}
                    >
                      {t('hub.booking.saveService')}
                    </Button>
                    {(pageServicesQuery.data ?? []).length > 0 ? (
                      <div className="space-y-1">
                        {(pageServicesQuery.data ?? []).map((svc) => {
                          const prodName =
                            (productsQuery.data?.products ?? []).find(
                              (p) => p.id === svc.service_product_id,
                            )?.name ?? svc.service_product_id
                          return (
                            <div
                              key={svc.id}
                              className="flex items-center justify-between rounded-lg border border-[hsl(var(--border-default))] px-2.5 py-1.5 text-xs"
                            >
                              <span>
                                {prodName} · {svc.duration_min}m
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  const remaining = (pageServicesQuery.data ?? [])
                                    .filter((x) => x.service_product_id !== svc.service_product_id)
                                    .map((s, idx) => ({
                                      serviceProductId: s.service_product_id,
                                      resourceId: s.resource_id ?? undefined,
                                      durationMin: s.duration_min,
                                      bufferBeforeMin: s.buffer_before_min,
                                      bufferAfterMin: s.buffer_after_min,
                                      priceDisplay: s.price_display,
                                      allowedStaffIds: s.allowed_staff_ids,
                                      sortOrder: idx,
                                    }))
                                  void upsertServices.mutateAsync({
                                    bookingPageId: effectivePageId,
                                    services: remaining,
                                  })
                                }}
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </Button>
                            </div>
                          )
                        })}
                      </div>
                    ) : null}
                  </>
                ) : null}
                {canManageAvailability ? (
                  <div className="space-y-2 border-t border-[hsl(var(--border-default))] pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[hsl(var(--fg-secondary))]">
                        {t('hub.booking.rulesCount', {
                          count: availabilityQuery.data?.rules.length ?? 0,
                        })}
                      </p>
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={replaceRules.isPending}
                          onClick={() =>
                            void replaceRules
                              .mutateAsync(
                                [0, 1, 2, 3, 4, 6].map((weekday) => ({
                                  weekday,
                                  startMinute: 540,
                                  endMinute: 1020,
                                  resourceId: effectivePageId || undefined,
                                })),
                              )
                              .then(() => toast.success(t('hub.booking.saveService')))
                              .catch((err) =>
                                toast.error(apiErrorMessage(err, t('errors.forbidden'))),
                              )
                          }
                        >
                          9:00–17:00
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={createException.isPending}
                          onClick={() => {
                            const start = new Date()
                            start.setUTCHours(0, 0, 0, 0)
                            start.setUTCDate(start.getUTCDate() + 1)
                            const end = new Date(start.getTime() + 86_400_000)
                            void createException
                              .mutateAsync({
                                startAt: start.toISOString(),
                                endAt: end.toISOString(),
                                type: 'holiday',
                              })
                              .then(() => toast.success(t('hub.booking.saveService')))
                              .catch((err) =>
                                toast.error(apiErrorMessage(err, t('errors.forbidden'))),
                              )
                          }}
                        >
                          + Holiday
                        </Button>
                      </div>
                    </div>
                    {(availabilityQuery.data?.exceptions ?? []).map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between rounded-lg border border-[hsl(var(--border-default))] px-2 py-1 text-xs"
                      >
                        <span>
                          {ex.type}: {new Date(ex.startAt).toLocaleDateString(locale)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void deleteException.mutateAsync(ex.id)}
                        >
                          <Trash2 className="size-3" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {activeTab === 'links' && (canCreateLinks || canSendLinks) ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {canCreateLinks ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <QrCode className="size-4" aria-hidden="true" />
                    <span>{t('hub.links.createTitle')}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <SelectField
                    value={linkTargetType}
                    onChange={(v) => {
                      setLinkTargetType(v as 'showcase' | 'booking_page')
                      setLinkTargetId('')
                    }}
                    options={[
                      { value: 'showcase', label: t('hub.tabs.showcases') },
                      { value: 'booking_page', label: t('hub.tabs.bookingPages') },
                    ]}
                  />
                  <SelectField
                    value={linkTargetId}
                    onChange={setLinkTargetId}
                    options={(linkTargetType === 'showcase'
                      ? (showcasesQuery.data ?? [])
                      : (bookingPagesQuery.data ?? [])
                    ).map((item) => ({
                      value: item.id,
                      label: `${item.name} (/${item.slug})${item.status === 'active' ? '' : ` — ${t('hub.links.draftWarning')}`}`,
                    }))}
                    placeholder={t('hub.links.pickTarget')}
                  />
                  <SelectField
                    value={linkLocale}
                    onChange={(v) => setLinkLocale(v as 'fa' | 'af' | 'en')}
                    options={[
                      { value: 'fa', label: 'فارسی (fa)' },
                      { value: 'af', label: 'دری (af)' },
                      { value: 'en', label: 'English (en)' },
                    ]}
                  />
                  <p className="text-xs text-[hsl(var(--fg-secondary))]">
                    {t('hub.links.draftHelp')}
                  </p>
                  <Button
                    type="button"
                    disabled={
                      !linkTargetId ||
                      createLink.isPending ||
                      !(
                        linkTargetType === 'showcase' ? showcasesQuery.data : bookingPagesQuery.data
                      )?.some((item) => item.id === linkTargetId && item.status === 'active')
                    }
                    onClick={async () => {
                      try {
                        const res = await createLink.mutateAsync({
                          targetType: linkTargetType,
                          targetId: linkTargetId,
                          channel: 'qr',
                          locale: linkLocale,
                        })
                        setGeneratedQr({
                          shareUrl: res.shareUrl,
                          qrDataUrl: res.qrDataUrl,
                          qrSvg: res.qrSvg,
                        })
                        setRecentShareUrls((prev) => ({
                          ...prev,
                          [res.link.id]: res.shareUrl,
                        }))
                      } catch (err) {
                        const code = (err as { response?: { data?: { code?: string } } } | null)
                          ?.response?.data?.code
                        toast.error(
                          code === 'PUBLIC_TARGET_NOT_ACTIVE'
                            ? t('errors.targetInactive')
                            : apiErrorMessage(err, t('errors.forbidden')),
                        )
                      }
                    }}
                  >
                    <Link2 className="me-1 size-4" aria-hidden="true" />
                    {t('hub.links.generate')}
                  </Button>

                  {generatedQr ? (
                    <div className="space-y-2 rounded-xl border border-[hsl(var(--border-default))] p-3">
                      <img
                        src={generatedQr.qrDataUrl}
                        alt="QR"
                        className="mx-auto size-40 rounded-lg bg-white p-2"
                      />
                      <div className="flex items-center gap-2">
                        <Input readOnly value={generatedQr.shareUrl} />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void navigator.clipboard?.writeText(generatedQr.shareUrl)}
                        >
                          <Copy className="size-4" aria-hidden="true" />
                        </Button>
                        <a
                          href={generatedQr.qrDataUrl}
                          download="hisabche-qr.png"
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-[hsl(var(--border-default))] px-2"
                        >
                          <Download className="size-4" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>{t('hub.links.listTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {canSendLinks ? (
                  <Input
                    value={sendPhone}
                    onChange={(e) => setSendPhone(e.target.value)}
                    placeholder={t('hub.links.recipientPhone')}
                  />
                ) : null}
                <DataTable
                  tableId="public-experience-links"
                  t={(key, fallback) => {
                    const v = tRoot(key as Parameters<typeof tRoot>[0])
                    return v && v !== key ? v : (fallback ?? key)
                  }}
                  rows={linksQuery.data ?? []}
                  columns={linkColumns}
                  rowKey={(link) => link.id}
                  cardOrder={['title', 'createdAt', 'viewLink', 'actions']}
                />
              </CardContent>
            </Card>
          </div>
        ) : null}

        {activeTab === 'approvals' && canViewBookings ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('hub.approvals.title')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {canApproveBookings ? (
                <Input
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder={t('hub.approvals.declineReasonPlaceholder')}
                />
              ) : null}
              {(pendingQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-[hsl(var(--fg-secondary))]">
                  {t('hub.approvals.empty')}
                </p>
              ) : (
                Object.entries(
                  (pendingQuery.data ?? []).reduce<Record<string, typeof pendingQuery.data>>(
                    (acc, bk) => {
                      const dayKey = bk.start_time.slice(0, 10)
                      const list = acc[dayKey] ?? []
                      list.push(bk)
                      acc[dayKey] = list
                      return acc
                    },
                    {},
                  ),
                ).map(([dayKey, dayBookings]) => (
                  <div key={dayKey} className="space-y-2">
                    <div className="text-xs font-semibold text-[hsl(var(--fg-secondary))]">
                      {new Date(`${dayKey}T12:00:00Z`).toLocaleDateString(locale, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                    {(dayBookings ?? []).map((bk) => {
                      const hasConflict = (pendingQuery.data ?? []).some(
                        (other) =>
                          other.id !== bk.id &&
                          other.staff_employee_id &&
                          other.staff_employee_id === bk.staff_employee_id &&
                          new Date(other.start_time).getTime() < new Date(bk.end_time).getTime() &&
                          new Date(other.end_time).getTime() > new Date(bk.start_time).getTime(),
                      )
                      return (
                        <div
                          key={bk.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[hsl(var(--border-default))] p-3 text-sm"
                        >
                          <div>
                            <div className="flex items-center gap-2 font-semibold">
                              <span>{bk.customer_snapshot?.name ?? '—'}</span>
                              {hasConflict ? (
                                <Badge variant="destructive">{t('errors.slotConflict')}</Badge>
                              ) : null}
                            </div>
                            <div className="text-xs text-[hsl(var(--fg-secondary))]">
                              {bk.customer_snapshot?.phone ?? ''} ·{' '}
                              {new Date(bk.start_time).toLocaleString(locale)}
                            </div>
                          </div>
                          {canApproveBookings ? (
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={decideBooking.isPending}
                                onClick={() =>
                                  void decideBooking
                                    .mutateAsync({ id: bk.id, decision: 'approve' })
                                    .then((result: unknown) => {
                                      toast.success(t('hub.approvals.approve'))
                                      // Who the visitor became (5 Dec 2026): said, never assumed.
                                      const outcome = customerLinkOutcome(result)
                                      if (outcome === 'created')
                                        toast.success(t('hub.approvals.customerCreated'))
                                      else if (outcome === 'linked')
                                        toast.success(t('hub.approvals.customerLinked'))
                                      else if (outcome === 'ambiguous')
                                        toast.warning(t('hub.approvals.customerAmbiguous'))
                                    })
                                    .catch((err) =>
                                      toast.error(apiErrorMessage(err, t('errors.forbidden'))),
                                    )
                                }
                              >
                                <Check className="me-1 size-3.5" aria-hidden="true" />
                                {t('hub.approvals.approve')}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={decideBooking.isPending}
                                onClick={() =>
                                  void decideBooking
                                    .mutateAsync({
                                      id: bk.id,
                                      decision: 'decline',
                                      ...(declineReason.trim()
                                        ? { reason: declineReason.trim() }
                                        : {}),
                                    })
                                    .then(() => toast.success(t('hub.approvals.decline')))
                                    .catch((err) =>
                                      toast.error(apiErrorMessage(err, t('errors.forbidden'))),
                                    )
                                }
                              >
                                <XCircle className="me-1 size-3.5" aria-hidden="true" />
                                {t('hub.approvals.decline')}
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </PageTemplate>
  )
}
