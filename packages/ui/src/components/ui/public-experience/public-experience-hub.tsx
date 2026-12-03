'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Check, Copy, Download, Link2, QrCode, Send, XCircle } from 'lucide-react'
import {
  useAvailability,
  useBookingPages,
  useCreateBookingPage,
  useCreatePublicLink,
  useCreateShowcase,
  useDecidePublicBooking,
  useMyCapabilities,
  usePendingBookings,
  useProducts,
  usePublicLinks,
  useReplaceAvailabilityRules,
  useRevokePublicLink,
  useSendPublicLink,
  useShowcases,
  useUpsertBookingPageServices,
  useUpsertShowcaseItems,
} from '@hisabche/api'
import { PageShellHeader, PageTemplate } from '../page-template'
import { SegmentedControl } from '../segmented-control'
import { SelectField } from '../select-field'
import { Badge } from '../badge'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { Input } from '../input'

type HubTab = 'showcases' | 'bookingPages' | 'links' | 'approvals'

export function PublicExperienceHubContainer() {
  const t = useTranslations('publicExperience')
  const locale = useLocale()
  const caps = useMyCapabilities()

  const canManageShowcases = caps.can('showcase.manage') === true
  const canManageBookingPages = caps.can('bookingpage.manage') === true
  const canCreateLinks = caps.can('publiclink.create') === true
  const canSendLinks = caps.can('publiclink.send') === true
  const canApproveBookings = caps.can('booking.approve') === true
  const canViewBookings =
    caps.can('booking.view_all') === true || caps.can('booking.view_own') === true
  const canManageAvailability = caps.can('availability.manage_own') === true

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
  const upsertShowcaseItems = useUpsertShowcaseItems()
  const createBookingPage = useCreateBookingPage()
  const upsertServices = useUpsertBookingPageServices()
  const replaceRules = useReplaceAvailabilityRules()
  const createLink = useCreatePublicLink()
  const revokeLink = useRevokePublicLink()
  const sendLink = useSendPublicLink()
  const decideBooking = useDecidePublicBooking()

  const [scName, setScName] = useState('')
  const [scSlug, setScSlug] = useState('')
  const [scLayout, setScLayout] = useState<'grid' | 'list' | 'menu'>('grid')
  const [scStockDisplay, setScStockDisplay] = useState<'none' | 'status' | 'count'>('status')
  const [selectedShowcaseId, setSelectedShowcaseId] = useState('')
  const [pickedProductIds, setPickedProductIds] = useState<string[]>([])

  const [bpName, setBpName] = useState('')
  const [bpSlug, setBpSlug] = useState('')
  const [bpMode, setBpMode] = useState<'manual' | 'automatic'>('manual')
  const [selectedPageId, setSelectedPageId] = useState('')
  const [bpServiceId, setBpServiceId] = useState('')
  const [bpDuration, setBpDuration] = useState('30')

  const [linkTargetType, setLinkTargetType] = useState<'showcase' | 'booking_page'>('showcase')
  const [linkTargetId, setLinkTargetId] = useState('')
  const [generatedQr, setGeneratedQr] = useState<{
    shareUrl: string
    qrDataUrl: string
    qrSvg: string
  } | null>(null)
  const [sendPhone, setSendPhone] = useState('')
  const [declineReason, setDeclineReason] = useState('')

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
                <Button
                  type="button"
                  disabled={!scName.trim() || !scSlug.trim() || createShowcase.isPending}
                  onClick={async () => {
                    const created = await createShowcase.mutateAsync({
                      name: scName.trim(),
                      slug: scSlug.trim(),
                      status: 'active',
                      layout: scLayout,
                      showPrice: true,
                      stockDisplay: scStockDisplay,
                      contactCta: {},
                    })
                    setSelectedShowcaseId(created.id)
                    setScName('')
                    setScSlug('')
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
                <SelectField
                  value={selectedShowcaseId || showcasesQuery.data?.[0]?.id || ''}
                  onChange={setSelectedShowcaseId}
                  options={(showcasesQuery.data ?? []).map((s) => ({
                    value: s.id,
                    label: `${s.name} (/${s.slug})`,
                  }))}
                  placeholder={t('hub.showcase.pickShowcase')}
                />
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-[hsl(var(--border-default))] p-2">
                  {(productsQuery.data?.products ?? []).map((p) => {
                    const pid = p.id ?? ''
                    const checked = pickedProductIds.includes(pid)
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
                            setPickedProductIds((prev) =>
                              checked ? prev.filter((x) => x !== pid) : [...prev, pid],
                            )
                          }
                        />
                      </label>
                    )
                  })}
                </div>
                <Button
                  type="button"
                  disabled={
                    !(selectedShowcaseId || showcasesQuery.data?.[0]?.id) ||
                    upsertShowcaseItems.isPending
                  }
                  onClick={() => {
                    const sid = selectedShowcaseId || showcasesQuery.data?.[0]?.id
                    if (!sid) return
                    void upsertShowcaseItems.mutateAsync({
                      showcaseId: sid,
                      items: pickedProductIds.map((productId, sortOrder) => ({
                        productId,
                        sortOrder,
                        customImages: [],
                      })),
                    })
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
                  <SelectField
                    value={bpMode}
                    onChange={(v) => setBpMode(v as 'manual' | 'automatic')}
                    options={[
                      { value: 'manual', label: t('hub.booking.modeManual') },
                      { value: 'automatic', label: t('hub.booking.modeAutomatic') },
                    ]}
                  />
                  <Button
                    type="button"
                    disabled={!bpName.trim() || !bpSlug.trim() || createBookingPage.isPending}
                    onClick={async () => {
                      const created = await createBookingPage.mutateAsync({
                        name: bpName.trim(),
                        slug: bpSlug.trim(),
                        status: 'active',
                        confirmationMode: bpMode,
                        leadTimeMin: 60,
                        horizonDays: 30,
                        holdTtlSec: 300,
                        pendingExpireMin: 1440,
                        requirePhoneOtp: false,
                        collectFields: { name: true, phone: true, notes: true },
                        timezone: 'Asia/Tehran',
                      })
                      setSelectedPageId(created.id)
                      setBpName('')
                      setBpSlug('')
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
                    <SelectField
                      value={selectedPageId || bookingPagesQuery.data?.[0]?.id || ''}
                      onChange={setSelectedPageId}
                      options={(bookingPagesQuery.data ?? []).map((b) => ({
                        value: b.id,
                        label: `${b.name} (/${b.slug})`,
                      }))}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <SelectField
                        value={bpServiceId}
                        onChange={setBpServiceId}
                        options={(productsQuery.data?.products ?? []).map((p) => ({
                          value: p.id ?? '',
                          label: p.name,
                        }))}
                        placeholder={t('hub.booking.pickService')}
                      />
                      <Input
                        type="number"
                        value={bpDuration}
                        onChange={(e) => setBpDuration(e.target.value)}
                        placeholder="30"
                      />
                    </div>
                    <Button
                      type="button"
                      disabled={!bpServiceId || upsertServices.isPending}
                      onClick={() => {
                        const pid = selectedPageId || bookingPagesQuery.data?.[0]?.id
                        if (!pid || !bpServiceId) return
                        void upsertServices.mutateAsync({
                          bookingPageId: pid,
                          services: [
                            {
                              serviceProductId: bpServiceId,
                              durationMin: Math.max(5, Number(bpDuration) || 30),
                              bufferBeforeMin: 0,
                              bufferAfterMin: 0,
                              priceDisplay: 'live',
                              allowedStaffIds: [],
                              sortOrder: 0,
                            },
                          ],
                        })
                      }}
                    >
                      {t('hub.booking.saveService')}
                    </Button>
                  </>
                ) : null}
                {canManageAvailability ? (
                  <p className="text-xs text-[hsl(var(--fg-secondary))]">
                    {t('hub.booking.rulesCount', {
                      count: availabilityQuery.data?.rules.length ?? 0,
                    })}
                  </p>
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
                      label: `${item.name} (/${item.slug})`,
                    }))}
                    placeholder={t('hub.links.pickTarget')}
                  />
                  <Button
                    type="button"
                    disabled={!linkTargetId || createLink.isPending}
                    onClick={async () => {
                      const res = await createLink.mutateAsync({
                        targetType: linkTargetType,
                        targetId: linkTargetId,
                        channel: 'qr',
                      })
                      setGeneratedQr({
                        shareUrl: res.shareUrl,
                        qrDataUrl: res.qrDataUrl,
                        qrSvg: res.qrSvg,
                      })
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
                {(linksQuery.data ?? []).map((link) => (
                  <div
                    key={link.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[hsl(var(--border-default))] p-3 text-xs"
                  >
                    <div>
                      <div className="font-medium">
                        {link.target_type} · {t('hub.links.views', { count: link.view_count })}
                      </div>
                      {link.revoked_at ? (
                        <Badge variant="destructive">{t('hub.links.revoked')}</Badge>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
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
                          variant="destructive"
                          onClick={() => void revokeLink.mutateAsync(link.id)}
                        >
                          {t('hub.links.revoke')}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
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
                (pendingQuery.data ?? []).map((bk) => (
                  <div
                    key={bk.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[hsl(var(--border-default))] p-3 text-sm"
                  >
                    <div>
                      <div className="font-semibold">{bk.customer_snapshot?.name ?? '—'}</div>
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
                            void decideBooking.mutateAsync({ id: bk.id, decision: 'approve' })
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
                            void decideBooking.mutateAsync({
                              id: bk.id,
                              decision: 'decline',
                              ...(declineReason.trim() ? { reason: declineReason.trim() } : {}),
                            })
                          }
                        >
                          <XCircle className="me-1 size-3.5" aria-hidden="true" />
                          {t('hub.approvals.decline')}
                        </Button>
                      </div>
                    ) : null}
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
