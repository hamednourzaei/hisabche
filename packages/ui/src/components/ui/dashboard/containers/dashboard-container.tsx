// packages/ui/src/components/ui/dashboard/containers/dashboard-container.tsx
'use client'

import { useSearchParams } from 'next/navigation'
import {
  industryHomeFor,
  isScheduleFirstIndustry,
  profileAllowsCapability,
} from '@hisabche/validation'
import { useTranslations } from 'next-intl'
import { useCallback, useState } from 'react'

import { DashboardView } from '../dashboard-view'
import { resolveRoleStartScreen, type StartScreenRole } from '../DashboardRegistry'
import { WorkQueueContainer } from '../../work-queue/containers/work-queue-container'
import { type DateRange, type PresetKey } from '../date-range-picker'
import {
  apiErrorMessage,
  apiErrorCode,
  useDeleteCustomUnit,
  useMyCapabilities,
  useOperationalProfile,
  useProducts,
  useCustomers,
  useInvoices,
  useServiceDeliverySessions,
  useOperationalCalendar,
  useCreateOperationalEvent,
  useUpdateOperationalEvent,
  useRescheduleOperationalEvent,
  useCancelOperationalEvent,
  useArchiveOperationalEvent,
  useSetAppointmentStatus,
  useRescheduleAppointment,
} from '@hisabche/api'
import { useAuthStore } from '@hisabche/store'
import { X } from 'lucide-react'
import { FirstValueChecklist } from '../first-value-checklist'
import { usePageLook } from '../../../../lib/page-look'
import { useBusinessProfile } from '../../../../hooks/use-business-profile'
import { TranslationJobsPanel } from '../translation-jobs-panel'
import { IndustryHomeStrip } from '../industry-home-strip'
import { useActionAvailability } from '../../../../lib/capability'
// import { NAV_ITEMS } from '../../../../lib/menu/nav-items'
import { RegisterCustomizer } from '../../register-customizer'
import { useDashboardData } from '../../../../hooks/dashboard/use-dashboard-data'
import { fmt } from '../../../../lib/dashboard/dashboard-format'
import { openAdvancesText as advancesTextOf } from '../../../../lib/dashboard/open-advances-text'
import { useDisplayBasis } from '../../../../hooks/dashboard/use-display-basis'
import { DisplayBasisPicker } from '../display-basis-picker'
import { ExchangeRateDialog, useLatestCustomUnits } from '../exchange-rate-dialog'
import { ConfirmDialog } from '../../dialog'
import { AiAssistantLauncher } from '../../ai/ai-assistant-launcher'
import { localizePath } from '@hisabche/ui-contract'
import { useLocalePush, useRouteLang } from '../../../../hooks/use-locale-push'
import { useTerminology } from '../../../../hooks/use-terminology'
import { formatNumber, toIsoDay } from '@hisabche/formatting'
import { useIntlLocale } from '../../../../hooks/use-intl-locale'
import { ManufacturingDashboardCard } from '../../manufacturing/manufacturing-dashboard-card'
import { SalonOperationsCard } from '../salon-operations-card'
import { LowStockVariantsCard } from '../low-stock-variants-card'
import { TodaySessionsCard } from '../today-sessions-card'
import { PackageCreditsLowCard } from '../package-credits-low-card'
import { OpenRepairTicketsCard } from '../open-repair-tickets-card'
import { OwnerCommandCenterSection } from '../owner-command-center'
import { nameOfCurrency } from '../../../../lib/currency-name'

// ─── Types ─────────────────────────────────────────────────────────────────

// ─── Main Container ──────────────────────────────────────────────────────

/** What a person may switch off on their own dashboard. Stable ids, never positions. */
export const DASHBOARD_PARTS = [
  'workQueue',
  'kpis',
  'chart',
  'insights',
  'activities',
  'manufacturing',
] as const

/** Never hidden from the menu: the way home, and the way to undo anything. */
export const MENU_ALWAYS: readonly string[] = ['/dashboard', '/settings']

export function DashboardContainer() {
  const tOriginal = useTranslations()
  const t = useCallback(
    (key: string, fallback?: string): string => {
      try {
        const v = tOriginal(key as Parameters<typeof tOriginal>[0])
        return v && v !== key ? v : (fallback ?? key)
      } catch (err) {
        console.error('[DEBUG dashboard] t() threw for key:', key, err)
        return fallback ?? key
      }
    },
    [tOriginal],
  )
  const push = useLocalePush()
  const intlLocale = useIntlLocale()
  // advances-02: «held for customers / paid to suppliers», per currency.
  const routeLang = useRouteLang()

  // ─── State ──────────────────────────────────────────────────────────────

  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const today = new Date()
    const weekAgo = new Date(today)
    weekAgo.setDate(weekAgo.getDate() - 6)
    return { from: weekAgo, to: today }
  })

  // ─── What this person shows on their dashboard ────────────────────────────
  // Their own choice (lib/page-look), never a permission. A part that is off
  // is not mounted below and not fetched by `useDashboardData`.
  const look = usePageLook('dashboard')
  // A saved look is the person's own arrangement and must win. Only without
  // one does the selected industry decide which section comes first.
  const { profile, declared, businessTypes, settled } = useBusinessProfile()
  const searchParams = useSearchParams()
  // The trade the home is built for: the first one the business declared.
  const primaryIndustry = businessTypes[0] ?? null
  const primaryHome = primaryIndustry ? industryHomeFor(primaryIndustry) : null
  const operationalProfile = useOperationalProfile()
  const { term, isUnresolved: terminologyUnresolved } = useTerminology()
  const authRole = useAuthStore((s) => s.user?.role)
  const access = useMyCapabilities().data
  const may = (capability: string) =>
    access === undefined || access.capabilities.includes(capability)
  const startRole: StartScreenRole =
    authRole === 'seller' ? 'cashier' : authRole === 'manager' ? 'branch_manager' : 'owner'
  const roleStart = resolveRoleStartScreen({
    role: startRole,
    dna: operationalProfile.data?.dna,
    tradeKey: profile.primary,
    can: may,
    blockedModules: access?.blockedModules ?? [],
  })
  const sectionOrder = look.customized
    ? DASHBOARD_PARTS
    : operationalProfile.data?.dna?.presentation?.dashboard?.partOrder?.length
      ? operationalProfile.data.dna.presentation.dashboard.partOrder
      : profile.dashboard
  const mayInsights = may('invoice.read') && may('customer.read') && may('product.read')

  // ─── Data ──────────────────────────────────────────────────────────────

  const {
    kpis,
    insights,
    salesChartData,
    rangeSalesTotal,
    previousRangeSalesTotal,
    pendingInvoiceCount,
    rangeLoading,
    recentActivities,
    kpiLoading,
    insightsLoading,
    chartLoading,
    activitiesLoading,
  } = useDashboardData(dateRange, {
    kpis: look.active('kpis'),
    // Permission first, then the person's own choice. While the capabilities
    // are not known yet the read is tried (the server decides); once they are,
    // a part the role does not include is never asked for.
    chart: look.active('chart') && may('invoice.read'),
    insights: look.active('insights') && mayInsights,
    activities: look.active('activities'),
  })

  // ─── Operational calendar (Wave C) ────────────────────────────────────────
  // One window, fetched once: ~4.5 months around today. The panel navigates
  // INSIDE it and its arrows stop at the edges, so the screen can never show an
  // empty month that simply was not read. The window is made in the state
  // initialiser — a `setState` inside an effect would render twice on mount.
  const [calendarWindow] = useState(() => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    const from = new Date(start)
    from.setDate(from.getDate() - 45)
    const to = new Date(start)
    to.setDate(to.getDate() + 90)
    return { from: from.toISOString(), to: to.toISOString() }
  })

  const calendarEnabled =
    may('calendar.read') &&
    (profileAllowsCapability(profile, 'resource_capacity', { declared, businessTypes }) ||
      profileAllowsCapability(profile, 'clinical_record', { declared, businessTypes }) ||
      profileAllowsCapability(profile, 'delivery_pod', { declared, businessTypes }) ||
      profileAllowsCapability(profile, 'fleet_dispatch', { declared, businessTypes }))

  const calendar = useOperationalCalendar(calendarWindow, calendarEnabled)
  const createCalendarEvent = useCreateOperationalEvent()
  const updateCalendarEvent = useUpdateOperationalEvent()
  const rescheduleCalendarEvent = useRescheduleOperationalEvent()
  const cancelCalendarEvent = useCancelOperationalEvent()
  const archiveCalendarEvent = useArchiveOperationalEvent()
  const setAppointmentStatus = useSetAppointmentStatus()
  const rescheduleAppointment = useRescheduleAppointment()
  // A refused booking change (409 clash, finished class) is said, not swallowed.
  const [calendarActionError, setCalendarActionError] = useState<string | null>(null)
  // Set only for an overlap the person may keep knowingly (group class).
  const [calendarRetry, setCalendarRetry] = useState<(() => void) | null>(null)
  const bookingFailed = (cause: unknown) =>
    setCalendarActionError(
      apiErrorMessage(cause, t('opsCalendar.bookingFailed', 'تغییر نوبت انجام نشد')),
    )

  // ⚠️ ONLY THE DEVICE KNOWS THIS (D10): the cloud route has no outbox to
  // count. `null` while unknown — the line is then not drawn, because «0 sales
  // waiting» and «we could not read» are different sentences.
  const pendingInvoicesLabel =
    pendingInvoiceCount !== null && pendingInvoiceCount > 0
      ? (tOriginal as unknown as (key: string, values?: Record<string, number>) => string)(
          'dashboard.pendingInvoices',
          { count: pendingInvoiceCount },
        )
      : null

  // ─── Callbacks ──────────────────────────────────────────────────────────

  const handleDateRangeChange = useCallback((range: DateRange, _preset: PresetKey) => {
    setDateRange(range)
  }, [])

  const handleAction = useCallback(
    (action: string) => {
      push(action)
    },
    [push],
  )

  // ─── Render ─────────────────────────────────────────────────────────────

  // ─── T10 — display basis ──────────────────────────────────────────────
  //
  // ⚠️ DISPLAY ONLY. The KPI numbers arriving from the API are in the
  // workspace's own currency and stay that way; this converts what is printed
  // and nothing else. Re-expressing posted balances by today's rate would make
  // last month's closed books report a different profit every morning. The
  // accounting operation that legitimately revalues is
  // `POST /currency/revalue`, which books the difference as a journal entry.
  const display = useDisplayBasis()
  const latestUnits = useLatestCustomUnits().units
  const removeUnit = useDeleteCustomUnit()
  // Removing a unit is a server write: offline the ✕ is not offered, like the rest of
  // the online-only actions (the same rule the customer delete follows).
  const canRemoveUnit = !useActionAvailability('settings.custom_units').requiresOnline
  const [unitError, setUnitError] = useState<string | null>(null)
  const [unitToRemove, setUnitToRemove] = useState<string | null>(null)
  const handleRemoveUnit = (name: string) => {
    setUnitToRemove(name)
  }
  const confirmRemoveUnit = () => {
    if (!unitToRemove) return
    const target = unitToRemove
    setUnitError(null)
    removeUnit.mutate(target, {
      onSuccess: () => setUnitToRemove(null),
      onError: (cause) => {
        setUnitToRemove(null)
        setUnitError(apiErrorMessage(cause, t('display.removeUnitFailed', 'حذف واحد انجام نشد')))
      },
    })
  }
  const [rateOpen, setRateOpen] = useState<'new' | 'edit' | null>(null)

  /**
   * `fmt`, but in whatever the user chose to read in.
   *
   * ⚠️ A missing rate returns a WORD, not a number. `convert` yields null when
   * no rate exists for the pair — which is the real state for most currencies
   * here — and printing the unconverted amount instead would put «۱۵٬۰۰۰٬۰۰۰»
   * under a heading that says grams.
   */
  const fmtInBasis = useCallback(
    (value: number): string => {
      const converted = display.convert(value)
      if (!converted.available || converted.value === null) {
        return t('display.noRate', 'نرخ ثبت نشده')
      }
      return fmt(converted.value)
    },
    [display, t],
  )

  const hasServiceDeliveryCapability =
    !declared ||
    profileAllowsCapability(profile, 'work_queue_sla', { declared, businessTypes }) ||
    profileAllowsCapability(profile, 'resource_capacity', { declared, businessTypes }) ||
    profileAllowsCapability(profile, 'package_credits', { declared, businessTypes }) ||
    profileAllowsCapability(profile, 'clinical_record', { declared, businessTypes })
  const prods = useProducts()
  const custs = useCustomers()
  const invs = useInvoices()
  const sess = useServiceDeliverySessions(undefined, { enabled: hasServiceDeliveryCapability })

  const hasProducts = Boolean(
    prods.data && (prods.data.products?.length > 0 || prods.data.total > 0),
  )
  const hasCustomers = Boolean(
    custs.data && (custs.data.customers?.length > 0 || custs.data.total > 0),
  )
  const hasInvoices = Boolean(invs.data && (invs.data.invoices?.length > 0 || invs.data.total > 0))
  // «The booked job» is done once there is a delivered session OR a booking on
  // the calendar (5 Dec 2026: a teacher books classes from the calendar, which
  // writes appointments, not sessions). Read from the calendar already loaded —
  // its window only, so a booking far outside it is not counted yet.
  const hasCalendarBooking = (calendar.data?.items ?? []).some(
    (item) => item.kind === 'appointment' && item.status !== 'cancelled',
  )
  const hasSessions = Boolean(sess.data && sess.data.length > 0) || hasCalendarBooking

  const canUseManufacturing =
    settled &&
    declared &&
    may('inventory.read') &&
    !(access?.blockedModules ?? []).includes('/manufacturing') &&
    (profileAllowsCapability(profile, 'recipe_bom', { declared, businessTypes }) ||
      profileAllowsCapability(profile, 'production_batch', { declared, businessTypes }) ||
      profileAllowsCapability(profile, 'quality_inspection', { declared, businessTypes }) ||
      profileAllowsCapability(profile, 'cost_allocation', { declared, businessTypes }))
  const showManufacturing = canUseManufacturing && look.shows('manufacturing')
  const showLowStockVariants =
    profile.dashboard.includes('lowStockVariants') && look.shows('lowStockVariants')
  const showTodaySessions =
    profile.dashboard.includes('todaySessions') && look.shows('todaySessions')
  const showPackageCreditsLow =
    profile.dashboard.includes('packageCreditsLow') && look.shows('packageCreditsLow')
  const showOpenRepairTickets =
    profile.dashboard.includes('openRepairTickets') && look.shows('openRepairTickets')
  const showSalonOperations =
    settled &&
    declared &&
    profileAllowsCapability(profile, 'resource_capacity', { declared, businessTypes }) &&
    (operationalProfile.data?.dna?.archetypeHint === 'SALON_MULTI_STAFF' ||
      operationalProfile.data?.dna?.archetypeHint === 'NAIL_TECH_BEAUTY' ||
      profile.primary === 'beautySalon') &&
    may('invoice.read')

  return (
    <div className="space-y-3 sm:space-y-3.5 pb-20 lg:pb-0">
      {/* §12 — what needs doing, above what happened.
          `capabilities` is empty deliberately: no endpoint reports the
          capabilities the SERVER granted this actor, and inventing a list
          client-side would be a guess standing in for authorization. The
          contract shows only items whose capability is `null` — conflicts,
          approvals and unsent changes — and keeps the rest hidden until a real
          source exists. Under-showing is the safe direction; the alternative
          offers a door that refuses to open. */}
      {look.shows('workQueue') ? (
        <WorkQueueContainer capabilities={[]} onNavigate={(route) => push(route)} />
      ) : null}

      {/* ─── T10 — «بر چه مبنایی ببینم» ────────────────────────────────
          A jeweller reads the day's takings in grams; a shop with dollar
          suppliers reads them in dollars. The picker only offers currencies
          the workspace has an actual rate for, so it cannot select a basis
          that would then render «نرخ ثبت نشده» on every card. */}
      <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-[hsl(var(--border-default)/0.6)] bg-[hsl(var(--surface-elevated)/0.6)] px-3 py-2">
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* T13 — renders nothing until a provider is configured. */}
          {/* The prefix comes from the route: `useLocale()` is the UI
              language, which desktop has too — `/fa/assistant` is a route
              only web serves, so the link dropped desktop on the dashboard. */}
          {/* The wrench: what this person shows on the dashboard and in their
              menu. Only parts their role includes are offered. */}
          <RegisterCustomizer
            groups={[
              {
                title: t('pageLook.dashboardParts', 'بخش‌های داشبورد'),
                look,
                items: DASHBOARD_PARTS.map((id) => ({
                  id,
                  label: t(`pageLook.dashboard.${id}`, id),
                })),
              },
            ]}
          />
          <AiAssistantLauncher t={t} fullPageHref={localizePath('/assistant', routeLang)} />
          <DisplayBasisPicker
            t={t}
            base={display.base}
            basis={display.basis}
            available={display.availableBases}
            onChange={display.setBasis}
            disabled={display.isLoading}
          />
          {/* Without a way to enter a rate the picker has one option and the
              feature is unreachable — `PUT /currency/rates` had no caller. */}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setRateOpen('new')}
            className="h-9 shrink-0 rounded-full border border-[hsl(var(--border-default))] px-3 text-xs text-[hsl(var(--fg-secondary))] hover:bg-[hsl(var(--surface-muted))]"
          >
            {t('display.exchangeButton', 'تبادل نرخ داشبورد')}
          </button>
          {/* «اصلاح قیمت» — only while reading in another currency: the rate
              behind every number on screen, opened on that currency. */}
          {display.basis !== display.base ? (
            <button
              type="button"
              data-edit-rate=""
              aria-haspopup="dialog"
              onClick={() => setRateOpen('edit')}
              className="h-9 shrink-0 rounded-full border border-[hsl(var(--border-default))] px-3 text-xs text-[hsl(var(--fg-secondary))] hover:bg-[hsl(var(--surface-muted))]"
            >
              {t('display.editRate', 'اصلاح قیمت')}
            </button>
          ) : null}
        </div>

        {/* A dialog over the page, at every width (owner, 18 Oct 2026): the
            inline strip pushed the dashboard down and broke into rows. */}
        <ExchangeRateDialog
          t={t}
          open={rateOpen !== null}
          title={
            rateOpen === 'edit'
              ? t('display.editRate', 'اصلاح قیمت')
              : t('display.rateDialogTitle', 'ثبت نرخ تبدیل ارز')
          }
          base={display.base}
          initialCurrency={rateOpen === 'edit' ? display.basis : undefined}
          onClose={() => setRateOpen(null)}
        />
        {latestUnits.length > 0 ? (
          // The units the business named itself, at their latest worth
          // (live audit #82): «۱ ماشین = ۵۰۰٬۰۰۰ افغانی».
          <ul className="flex w-full flex-wrap gap-1.5 text-[11px] text-[hsl(var(--fg-secondary))]">
            {latestUnits.map((unit) => (
              <li
                key={unit.name}
                className="inline-flex items-center gap-1.5 rounded-full bg-[hsl(var(--surface-muted))] ps-2.5 pe-1 py-1 tabular-nums"
              >
                <span>
                  {formatNumber(1, intlLocale)} {unit.name} ={' '}
                  {formatNumber(unit.perUnit, intlLocale, 2)}{' '}
                  {nameOfCurrency(t, display.base, display.base)}
                </span>
                {canRemoveUnit ? (
                  <button
                    type="button"
                    aria-label={t('display.removeUnit', 'حذف این واحد')}
                    title={t('display.removeUnit', 'حذف این واحد')}
                    disabled={removeUnit.isPending}
                    onClick={() => handleRemoveUnit(unit.name)}
                    className="inline-flex size-5 items-center justify-center rounded-full text-[hsl(var(--fg-tertiary))] hover:bg-[hsl(var(--surface-elevated))] hover:text-[hsl(var(--color-destructive))] disabled:opacity-50"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {unitError ? (
          <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
            {unitError}
          </p>
        ) : null}
      </div>

      {/* dashboard-fx-01: an invoice in another currency with no rate cannot be
          put in the books currency. It is left out of every figure — said
          here, where the figures are read, never added at 1 (§7.5). */}
      {(kpis?.unconvertedInvoices ?? 0) > 0 ? (
        <p
          role="note"
          data-unconverted-invoices
          className="mb-3 rounded-xl border border-[hsl(var(--color-warning)/0.4)] bg-[hsl(var(--color-warning)/0.08)] px-3 py-2 text-xs text-[hsl(var(--fg-secondary))]"
        >
          {t(
            'dashboard.unconvertedInvoices',
            '{count} فاکتور به ارز دیگر نرخ تبدیل ندارد و در این عددها نیامده است.',
          ).replace('{count}', formatNumber(kpis?.unconvertedInvoices ?? 0, intlLocale))}
        </p>
      ) : null}

      <DashboardView
        t={t}
        fmt={fmtInBasis}
        totalSales={kpis?.totalSales ?? 0}
        todaySales={kpis?.todaySales ?? 0}
        rangeSalesTotal={rangeSalesTotal}
        previousRangeSalesTotal={previousRangeSalesTotal}
        rangeLoading={rangeLoading}
        customerDebt={kpis?.customerDebt ?? 0}
        openAdvancesText={advancesTextOf(kpis, intlLocale, t('dashboard.openAdvancesNone', 'هیچ'))}
        warehouseValue={kpis?.warehouseValue ?? 0}
        negativeStockProducts={kpis?.negativeStockProducts ?? null}
        monthlyGrowth={kpis?.monthlyGrowth ?? null}
        kpiLoading={kpiLoading}
        insights={Array.isArray(insights) ? insights : []}
        insightsLoading={insightsLoading}
        salesChartData={salesChartData}
        chartLoading={chartLoading}
        pendingInvoicesLabel={pendingInvoicesLabel}
        dateRange={dateRange}
        activitiesLoading={activitiesLoading}
        recentActivities={recentActivities}
        onNavigate={(route) => push(route)}
        onInsightAction={handleAction}
        onDateRangeChange={handleDateRangeChange}
        show={{
          kpis: look.shows('kpis'),
          chart: look.shows('chart') && may('invoice.read'),
          insights: look.shows('insights') && mayInsights,
          activities: look.shows('activities'),
        }}
        order={sectionOrder}
        hiddenFigures={kpis?.hidden ?? []}
        calendarItems={calendarEnabled ? calendar.data?.items : undefined}
        calendarLoading={calendarEnabled && calendar.isLoading}
        calendarError={calendarEnabled && calendar.isError}
        calendarTruncated={calendar.data?.truncated ?? false}
        calendarCanManage={may('calendar.manage')}
        // ?view=schedule (the home strip's calendar tile) opens on the calendar too.
        scheduleFirst={
          isScheduleFirstIndustry(profile.primary) || searchParams?.get('view') === 'schedule'
        }
        calendarRange={calendarWindow}
        calendarCreating={createCalendarEvent.isPending}
        onCalendarCreateEvent={(input) =>
          createCalendarEvent.mutate({
            ...input,
            branchId: null,
            assigneeUserId: null,
            location: null,
            notes: null,
          })
        }
        onCalendarUpdateEvent={(input) => updateCalendarEvent.mutate(input)}
        onCalendarRescheduleEvent={(input) => rescheduleCalendarEvent.mutate(input)}
        onCalendarCancelEvent={(id) => cancelCalendarEvent.mutate(id)}
        onCalendarAppointmentStatus={(input) => {
          setCalendarActionError(null)
          setAppointmentStatus.mutate(input, { onError: bookingFailed })
        }}
        onCalendarRescheduleAppointment={(input) => {
          setCalendarActionError(null)
          setCalendarRetry(null)
          rescheduleAppointment.mutate(input, {
            onError: (cause) => {
              bookingFailed(cause)
              if (apiErrorCode(cause) === 'SCHEDULE_OVERLAP') {
                setCalendarRetry(() => () => {
                  setCalendarActionError(null)
                  setCalendarRetry(null)
                  rescheduleAppointment.mutate(
                    { ...input, allowOverlap: true },
                    { onError: bookingFailed },
                  )
                })
              }
            },
          })
        }}
        onCalendarActionRetry={calendarRetry ?? undefined}
        calendarActionError={calendarActionError}
        calendarCanBook={
          may('invoice.create') &&
          profileAllowsCapability(profile, 'resource_capacity', { declared, businessTypes })
        }
        onCalendarArchiveEvent={(id) => archiveCalendarEvent.mutate(id)}
      />

      {/* The trade's own home (5 Dec 2026): its main action and daily tiles, and —
          for a translator, photographer, printer or consultant — the jobs panel. */}
      {primaryIndustry ? <IndustryHomeStrip t={t} industry={primaryIndustry} /> : null}
      {primaryHome && primaryHome.jobsPanel !== 'none' ? (
        <TranslationJobsPanel
          t={t}
          lang={routeLang ?? 'fa'}
          withLanguages={primaryHome.jobsPanel === 'translation_jobs'}
        />
      ) : null}

      <FirstValueChecklist
        hasProducts={hasProducts}
        hasCustomers={hasCustomers}
        hasInvoices={hasInvoices}
        hasSessions={hasSessions}
        goals={operationalProfile.data?.onboarding?.answers.goals}
        unavailable={prods.isError || custs.isError || invs.isError}
      />

      {operationalProfile.data?.dna && (roleStart.setupGaps.length > 0 || terminologyUnresolved) ? (
        <div
          role="note"
          data-dna-setup-gaps={roleStart.setupGaps.join(',')}
          data-dna-terminology-unresolved={terminologyUnresolved ? 'true' : 'false'}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[hsl(var(--color-warning)/0.45)] bg-[hsl(var(--color-warning)/0.08)] px-4 py-2.5 text-sm"
        >
          <span className="text-[hsl(var(--fg-primary))]">
            {t(
              'dashboard.setupGapsPrompt',
              'برخی بخش‌های پروفایل کاری هنوز مشخص نشده‌اند؛ تنظیمات پایه را کامل کنید.',
            )}{' '}
            <span className="text-xs text-[hsl(var(--fg-secondary))]">
              ({term('transactionLabelKey')} / {term('itemLabelKey')})
            </span>
          </span>
          <button
            type="button"
            onClick={() => push('/settings')}
            className="text-xs font-semibold text-[hsl(var(--color-primary))] underline-offset-2 hover:underline"
          >
            {t('dashboard.completeSetupAction', 'تکمیل پروفایل کاری')}
          </button>
        </div>
      ) : null}

      {showManufacturing ||
      showLowStockVariants ||
      showTodaySessions ||
      showPackageCreditsLow ||
      showOpenRepairTickets ||
      showSalonOperations ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
          {canUseManufacturing ? (
            <>
              {look.shows('manufacturing') ? (
                <ManufacturingDashboardCard
                  t={t}
                  locale={intlLocale}
                  from={toIsoDay(dateRange.from)}
                  to={toIsoDay(dateRange.to)}
                  onOpen={() => push('/manufacturing')}
                />
              ) : null}
            </>
          ) : null}

          {showLowStockVariants ? (
            <LowStockVariantsCard
              t={t}
              locale={intlLocale}
              enabled={look.active('lowStockVariants')}
              onOpen={() => push('/warehouse')}
            />
          ) : null}

          {showTodaySessions ? (
            <TodaySessionsCard
              t={t}
              locale={intlLocale}
              enabled={look.active('todaySessions')}
              onOpen={() => push('/customers?tab=sessions')}
            />
          ) : null}

          {showPackageCreditsLow ? (
            <PackageCreditsLowCard
              t={t}
              locale={intlLocale}
              enabled={look.active('packageCreditsLow')}
              onOpen={() => push('/customers')}
            />
          ) : null}

          {showOpenRepairTickets ? (
            <OpenRepairTicketsCard
              t={t}
              locale={intlLocale}
              enabled={look.active('openRepairTickets')}
              onOpen={() => push('/customers?tab=sessions&view=repairs')}
            />
          ) : null}

          {showSalonOperations ? (
            <SalonOperationsCard
              t={t}
              locale={intlLocale}
              from={toIsoDay(dateRange.from)}
              to={toIsoDay(dateRange.to)}
              enabled={
                access !== undefined &&
                access.capabilities.includes('payroll.read') &&
                (profile.isGeneric ||
                  profile.primaryDefinition.requestedCapabilities.includes('resource_capacity'))
              }
            />
          ) : null}
        </div>
      ) : null}

      <OwnerCommandCenterSection
        t={t}
        fmtNumber={(val) => formatNumber(val, intlLocale)}
        can={may}
        hiddenFigureGroups={kpis?.hidden ?? []}
        blockedModules={access?.blockedModules ?? []}
        onNavigate={(href) => push(href)}
      />

      <ConfirmDialog
        open={unitToRemove !== null}
        onOpenChange={(next) => {
          if (!next) setUnitToRemove(null)
        }}
        title={t('common.delete', 'حذف')}
        description={t(
          'display.removeUnitConfirm',
          'این واحد حذف شود؟ فاکتورها و دفترها تغییر نمی‌کنند.',
        )}
        confirmLabel={t('common.delete', 'حذف')}
        cancelLabel={t('common.cancel', 'انصراف')}
        isPending={removeUnit.isPending}
        onConfirm={confirmRemoveUnit}
      />
    </div>
  )
}
