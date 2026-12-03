'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Calendar, CheckCircle2, Clock, Sparkles, UserCheck } from 'lucide-react'
import {
  useCreatePublicBooking,
  usePublicBookingPage,
  usePublicBookingSlots,
  type PublicSlotOption,
} from '@hisabche/api'
import { formatMoney, toIsoDay, type KnownCurrency } from '@hisabche/formatting'
import { Badge } from '../badge'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { Input } from '../input'

export interface PublicBookingViewProps {
  slug: string
  linkToken?: string | undefined
}

export function PublicBookingView({ slug, linkToken }: PublicBookingViewProps) {
  const t = useTranslations('publicExperience')
  const tShowcase = useTranslations('publicShowcase')
  const locale = useLocale()
  const pageQuery = usePublicBookingPage(slug, linkToken)

  const [selectedServiceId, setSelectedServiceId] = useState('')
  const [selectedStaffId, setSelectedStaffId] = useState<string>('any')
  const [selectedDate, setSelectedDate] = useState(() => toIsoDay(new Date()))
  const [selectedSlot, setSelectedSlot] = useState<PublicSlotOption | null>(null)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [alternatives, setAlternatives] = useState<PublicSlotOption[]>([])
  const [bookedResult, setBookedResult] = useState<{
    appointmentId: string
    status: string
    confirmationMode: 'manual' | 'automatic'
    startTime: string
    bookingToken: string
  } | null>(null)

  const activeServiceId = selectedServiceId || pageQuery.data?.services[0]?.serviceProductId || ''
  const activeService = useMemo(
    () => pageQuery.data?.services.find((s) => s.serviceProductId === activeServiceId) ?? null,
    [pageQuery.data?.services, activeServiceId],
  )

  const slotsQuery = usePublicBookingSlots(slug, {
    serviceProductId: activeServiceId,
    ...(selectedStaffId !== 'any' ? { staffEmployeeId: selectedStaffId } : {}),
    dateFrom: selectedDate,
    dateTo: selectedDate,
  })

  const bookMutation = useCreatePublicBooking(slug)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeServiceId || !selectedSlot || !customerName.trim() || !customerPhone.trim()) return
    setAlternatives([])
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      const res = await bookMutation.mutateAsync({
        serviceProductId: activeServiceId,
        staffEmployeeId: selectedSlot.staffEmployeeId,
        resourceId: selectedSlot.resourceId,
        startTime: selectedSlot.startTime,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        idempotencyKey,
        honeypot,
      })
      setBookedResult(res)
    } catch (err) {
      const data = (err as { response?: { data?: { alternatives?: PublicSlotOption[] } } })
        ?.response?.data
      if (Array.isArray(data?.alternatives)) {
        setAlternatives(data.alternatives)
      }
      void slotsQuery.refetch()
    }
  }

  if (pageQuery.isLoading) {
    return (
      <main className="mx-auto max-w-2xl p-4">
        <div className="h-64 animate-pulse rounded-2xl bg-[hsl(var(--surface-muted))]" />
      </main>
    )
  }

  if (pageQuery.isError || !pageQuery.data) {
    const errCode = (pageQuery.error as { response?: { data?: { code?: string } } } | null)
      ?.response?.data?.code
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
            <CardTitle>{t('booking.unavailableTitle')}</CardTitle>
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

  if (bookedResult) {
    const isConfirmed = bookedResult.status === 'confirmed'
    return (
      <main className="mx-auto max-w-xl p-4">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle2
                className={
                  isConfirmed
                    ? 'size-5 text-[hsl(var(--color-success))]'
                    : 'size-5 text-[hsl(var(--color-warning))]'
                }
                aria-hidden="true"
              />
              <CardTitle>
                {isConfirmed ? t('booking.confirmedTitle') : t('booking.pendingTitle')}
              </CardTitle>
            </div>
            <CardDescription>
              {isConfirmed ? t('booking.confirmedBody') : t('booking.pendingBody')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-xl bg-[hsl(var(--surface-muted))] p-3">
              <div className="flex items-center justify-between">
                <span>{t('booking.statusLabel')}</span>
                <Badge variant={isConfirmed ? 'default' : 'secondary'}>
                  {t(`booking.status.${bookedResult.status}`)}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[hsl(var(--fg-secondary))]">
                {new Date(bookedResult.startTime).toLocaleString(locale)}
              </p>
            </div>
            <a
              href={`/${locale}/p/booking/${encodeURIComponent(bookedResult.bookingToken)}`}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[hsl(var(--border-default))] px-4 py-2 text-sm font-medium"
            >
              {t('booking.manageBooking')}
            </a>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      {pageQuery.data.linkWarning === true ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-2xl border border-[hsl(var(--color-warning))] bg-[hsl(var(--color-warning)/0.1)] p-3 text-sm text-[hsl(var(--fg-primary))] sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            {pageQuery.data.linkStatus === 'revoked'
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
      <Card>
        <CardHeader>
          <CardTitle>{pageQuery.data.name}</CardTitle>
          <CardDescription>
            {pageQuery.data.confirmationMode === 'automatic'
              ? t('booking.autoConfirmHint')
              : t('booking.manualConfirmHint')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Step 1: Service */}
            <section className="space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="size-4 text-[hsl(var(--color-primary))]" aria-hidden="true" />
                <span>{t('booking.stepService')}</span>
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {pageQuery.data.services.map((svc) => (
                  <button
                    key={svc.serviceProductId}
                    type="button"
                    onClick={() => {
                      setSelectedServiceId(svc.serviceProductId)
                      setSelectedStaffId('any')
                      setSelectedSlot(null)
                    }}
                    className={`min-h-[44px] rounded-xl border p-3 text-start transition-colors ${
                      activeServiceId === svc.serviceProductId
                        ? 'border-[hsl(var(--color-primary))] bg-[hsl(var(--color-primary)/0.08)]'
                        : 'border-[hsl(var(--border-default))]'
                    }`}
                  >
                    <div className="font-medium">{svc.title}</div>
                    <div className="mt-1 flex items-center justify-between text-xs text-[hsl(var(--fg-secondary))]">
                      <span>{t('booking.minutes', { count: svc.durationMin })}</span>
                      {svc.priceMinor !== null && svc.currency ? (
                        <span>
                          {formatMoney(svc.priceMinor, svc.currency as KnownCurrency, locale)}
                        </span>
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Step 2: Staff (optional) */}
            {activeService && activeService.allowedStaffIds.length > 0 ? (
              <section className="space-y-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <UserCheck
                    className="size-4 text-[hsl(var(--color-primary))]"
                    aria-hidden="true"
                  />
                  <span>{t('booking.stepStaff')}</span>
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedStaffId === 'any' ? 'default' : 'outline'}
                    onClick={() => {
                      setSelectedStaffId('any')
                      setSelectedSlot(null)
                    }}
                  >
                    {t('booking.anyStaff')}
                  </Button>
                  {activeService.allowedStaffIds.map((sid, idx) => (
                    <Button
                      key={sid}
                      type="button"
                      size="sm"
                      variant={selectedStaffId === sid ? 'default' : 'outline'}
                      onClick={() => {
                        setSelectedStaffId(sid)
                        setSelectedSlot(null)
                      }}
                    >
                      {t('booking.staffOption', { index: idx + 1 })}
                    </Button>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Step 3: Date */}
            <section className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <Calendar className="size-4 text-[hsl(var(--color-primary))]" aria-hidden="true" />
                <span>{t('booking.stepDate')}</span>
              </label>
              <Input
                type="date"
                value={selectedDate}
                min={toIsoDay(new Date())}
                onChange={(e) => {
                  setSelectedDate(e.target.value)
                  setSelectedSlot(null)
                }}
              />
            </section>

            {/* Step 4: Free Slots */}
            <section className="space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Clock className="size-4 text-[hsl(var(--color-primary))]" aria-hidden="true" />
                <span>{t('booking.stepSlot')}</span>
              </h2>
              {slotsQuery.isLoading ? (
                <div className="text-xs text-[hsl(var(--fg-secondary))]">...</div>
              ) : (slotsQuery.data?.slots.length ?? 0) === 0 ? (
                <p className="rounded-xl bg-[hsl(var(--surface-muted))] p-3 text-xs text-[hsl(var(--fg-secondary))]">
                  {t('booking.noSlots')}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slotsQuery.data!.slots.map((slot) => {
                    const label = `${String(Math.floor(slot.startMinuteLocal / 60)).padStart(2, '0')}:${String(slot.startMinuteLocal % 60).padStart(2, '0')}`
                    const isPicked = selectedSlot?.startTime === slot.startTime
                    return (
                      <button
                        key={slot.startTime}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`min-h-[44px] rounded-xl border px-2 py-2 text-center text-sm font-medium tabular-nums ${
                          isPicked
                            ? 'border-[hsl(var(--color-primary))] bg-[hsl(var(--color-primary))] text-white'
                            : 'border-[hsl(var(--border-default))]'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              )}
              {alternatives.length > 0 ? (
                <div className="rounded-xl border border-[hsl(var(--color-warning))] bg-[hsl(var(--color-warning)/0.08)] p-3 text-xs">
                  <p className="font-medium">{t('booking.slotTakenAlternatives')}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {alternatives.map((alt) => (
                      <Button
                        key={alt.startTime}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedSlot(alt)}
                      >
                        {`${String(Math.floor(alt.startMinuteLocal / 60)).padStart(2, '0')}:${String(alt.startMinuteLocal % 60).padStart(2, '0')}`}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>

            {/* Step 5: Details */}
            <section className="space-y-3">
              <Input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t('booking.customerName')}
                aria-label={t('booking.customerName')}
              />
              <Input
                required
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder={t('booking.customerPhone')}
                aria-label={t('booking.customerPhone')}
              />
              {pageQuery.data.collectFields.notes ? (
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('booking.notes')}
                  aria-label={t('booking.notes')}
                />
              ) : null}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />
            </section>

            {bookMutation.isError && alternatives.length === 0 ? (
              <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
                {t('booking.submitError')}
              </p>
            ) : null}

            <Button
              type="submit"
              className="min-h-[44px] w-full"
              disabled={
                !selectedSlot ||
                !customerName.trim() ||
                !customerPhone.trim() ||
                bookMutation.isPending
              }
            >
              {pageQuery.data.confirmationMode === 'automatic'
                ? t('booking.submitAuto')
                : t('booking.submitManual')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
