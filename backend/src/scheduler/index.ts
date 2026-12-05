// ============================================
// backend/src/scheduler/index.ts
// Cron Job Scheduler
//
// ⚠️ EVERY BACKEND INSTANCE STARTS THESE CRONS. With N instances each tick
// fires N times, so each task is wrapped in runScheduledOnce: the first
// instance to claim the tick's slot in Postgres runs it; the rest skip. A tick
// also cannot start while another instance's run of the same task is still
// open (docs/background-jobs-claim-migration.sql).
// ============================================

import cron from 'node-cron'
import { TrialExpirationWorker } from '../workers/trial-expiration.worker'
import { eventService } from '../services/event.service'
import { runScheduledOnce, slotOf } from '../services/distributed-work'
import { runDepreciationPosting } from '../workers/depreciation-posting.worker'
import { runInvoicePostingRecovery } from '../workers/invoice-posting-recovery.worker'
import { runInvoiceTaxRetry } from '../workers/invoice-tax-retry.worker'
import { automationService } from '../services/automation/automation.service'
import { escalationService } from '../services/workflow/escalation.service'
import { runDivergenceAlarm } from '../workers/divergence-alarm.worker'
import { supabase } from '../db'
import { MonitoringService } from '../services/monitoring/monitoring.service'

const trialWorker = new TrialExpirationWorker()

// ⚠️ EXPLICIT UTC, never the server's local time.
//
// node-cron uses the PROCESS timezone unless told otherwise, so the same
// deployment would run the midnight task at a different real moment on a machine
// with another TZ — and two instances with different TZs would each run the
// daily task in a different UTC-day slot. Every schedule here is UTC and every
// slot is derived from the epoch (slotOf), so neither depends on the host.
//
// Neither task follows a local-business-time rule: trial expiry compares
// timestamps, and event recovery is an interval. 00:00 UTC is 04:30 in Kabul
// (UTC+4:30, no DST) and 03:30 in Tehran (UTC+3:30). A future task that must
// run at a LOCAL business hour should pass that IANA zone here explicitly —
// node-cron then handles DST — not rely on the host's.
export const SCHEDULER_TIMEZONE = 'UTC'

const DAY_SECONDS = 24 * 60 * 60
const EVENT_RECOVERY_SECONDS = 3 * 60
/** The divergence alarm judges the last hour, so its slot is one hour wide. */
const ALARM_SLOT_SECONDS = 60 * 60

/** The daily trial-expiration pass — once per UTC day across all instances. */
export async function runTrialExpirationTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('trial-expiration', slotOf(DAY_SECONDS, now), async () => {
    console.log('⏰ Running Trial Expiration Worker...')
    await trialWorker.run()
  })
}

/** The event-log recovery pass — once per 3-minute slot across all instances. */
export async function runEventRecoveryTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce(
    'event-log-recovery',
    slotOf(EVENT_RECOVERY_SECONDS, now),
    async () => {
      const result = await eventService.processPending()
      if (result.processed > 0 || result.failed > 0) {
        console.log(`⏰ Event Log Recovery: processed=${result.processed} failed=${result.failed}`)
      }
    },
    // Shorter than the period: a run still open after this is presumed dead.
    EVENT_RECOVERY_SECONDS,
  )
}

/**
 * Capability #70 — the daily depreciation pass, once per UTC day across all
 * instances.
 *
 * ⚠️ DAILY, not monthly, and that is deliberate. `postDue` measures against each
 * row's own `on_date`, so a daily run posts one period and a run that missed ten
 * days posts ten — on their own accounting dates. Monthly scheduling would mean
 * a shop that was down on the 1st posted a whole month on the 2nd, and the whole
 * point of a precomputed schedule is that a late run is still correct.
 *
 * The daily cost is one indexed read of rows that are already `posted_at IS
 * NULL` — normally zero.
 */
/**
 * Posting completeness (5 Dec 2026): invoices committed without their journal
 * are finished every 10 minutes, once across all instances. Idempotent per
 * document; bounded per pass (workers/invoice-posting-recovery.worker.ts).
 */
export async function runPostingRecoveryTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('invoice-posting-recovery', slotOf(10 * 60, now), async () => {
    const result = await runInvoicePostingRecovery(now)
    if (result.unavailable) {
      console.warn(`⏰ Posting recovery unavailable: ${result.unavailable}`)
      return
    }
    if (result.candidates > 0) {
      console.log(
        `⏰ Posting recovery: candidates=${result.candidates} posted=${result.posted} ` +
          `already=${result.alreadyPosted} unresolved=${result.unresolved.length}`,
      )
    }
  })
}

/**
 * Tax failure auto-retry (5 Dec 2026): an invoice whose tax snapshot failed is
 * retried every 10 minutes, once across all instances (workers/invoice-tax-retry).
 */
export async function runTaxRetryTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('invoice-tax-retry', slotOf(10 * 60, now), async () => {
    const result = await runInvoiceTaxRetry(now)
    if (result.unavailable) {
      console.warn(`⏰ Tax retry unavailable: ${result.unavailable}`)
      return
    }
    if (result.candidates > 0) {
      console.log(
        `⏰ Tax retry: candidates=${result.candidates} computed=${result.computed} ` +
          `unresolved=${result.unresolved.length}`,
      )
    }
  })
}

export async function runDepreciationTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('depreciation-posting', slotOf(DAY_SECONDS, now), async () => {
    const result = await runDepreciationPosting()
    if (result.posted > 0 || result.errors.length > 0) {
      console.log(
        `⏰ Depreciation: workspaces=${result.workspaces} posted=${result.posted} ` +
          `skipped=${result.skipped} errors=${result.errors.length}`,
      )
    }
  })
}

/**
 * Capability #63 — the standing arrangements a business defined (recurring
 * invoices), once per UTC day across all instances.
 *
 * ⚠️ DAILY, AND LATE IS FINE. Each arrangement remembers the last day it was
 * evaluated and the pass walks every day after it, so a run that missed the 1st
 * issues the 1st's invoice the next morning, dated the 1st. The invoice itself
 * is idempotent per (arrangement, day), so a pass retried after a crash issues
 * nothing twice.
 */
export async function runAutomationTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('automation-daily', slotOf(DAY_SECONDS, now), async () => {
    const result = await automationService.runDue(now.toISOString().slice(0, 10))
    if (result.ran > 0 || result.failed > 0) {
      console.log(
        `⏰ Automation: evaluated=${result.evaluated} ran=${result.ran} ` +
          `skipped=${result.skipped} failed=${result.failed}`,
      )
    }
  })
}

/**
 * Capability #68 — approvals nobody answered, once per hour across all
 * instances. A step past its workflow's policy gains a higher role allowed to
 * act on it, and those people are told. Nothing is approved by this.
 */
export async function runEscalationTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('workflow-escalation', slotOf(60 * 60, now), async () => {
    const result = await escalationService.runDue(now)
    if (result.escalated > 0 || result.noOne > 0) {
      console.log(
        `⏰ Escalation: checked=${result.checked} escalated=${result.escalated} ` +
          `no-one=${result.noOne}`,
      )
    }
  })
}

const TIMED_AUTOMATION_SECONDS = 5 * 60
const MONITOR_ALERT_SECONDS = 60

/**
 * Automations that name a time of day (the automatic month-end), once per
 * five minutes across all instances. The daily pass never touches these and
 * this pass never touches the others, so nothing is evaluated by both.
 */
export async function runTimedAutomationTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('automation-timed', slotOf(TIMED_AUTOMATION_SECONDS, now), async () => {
    const result = await automationService.runDue(now.toISOString().slice(0, 10), {
      timed: true,
      now,
    })
    if (result.ran > 0 || result.failed > 0) {
      console.log(
        `⏰ Timed automation: evaluated=${result.evaluated} ran=${result.ran} ` +
          `skipped=${result.skipped} failed=${result.failed}`,
      )
    }
  })
}

/**
 * The divergence alarm — once per hour across all instances.
 *
 * ⚠️ THIS IS THE CONSUMER `core_divergence` DID NOT HAVE. The rows were being
 * written and read by nothing, so «zero divergence» meant «nobody looked».
 * Judged by the pure rule in `@hisabche/validation`; this tick only claims the
 * slot and reports.
 */
export async function runDivergenceAlarmTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('divergence-alarm', slotOf(ALARM_SLOT_SECONDS, now), async () => {
    const result = await runDivergenceAlarm(now)
    if (result.firing.length > 0 || result.errors.length > 0) {
      console.warn(
        `⚠️ Divergence alarm: firing=${result.firing.join(',') || 'none'} ` +
          `notified=${result.notified} errors=${result.errors.length} :: ${result.message}`,
      )
    }
  })
}

/**
 * V63 · M-3 — roll the closed hour into `request_metrics_hour`, then prune.
 * Once per hour across all instances; late and repeated runs are harmless
 * because the rollup is an idempotent UPSERT keyed by the hour.
 * Unified Core Observability (21 Nov 2026): the SAME tick also rolls and
 * prunes the core tables — no second timer. Until admin-core-monitoring-01
 * is applied, the core RPCs are absent (PGRST202) and that half is skipped;
 * the infrastructure rollup keeps working.
 */
export async function runMonitorRollupTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce('monitor-rollup', slotOf(60 * 60, now), async () => {
    const closed = new Date(now)
    closed.setUTCMinutes(0, 0, 0)
    closed.setUTCHours(closed.getUTCHours() - 1)

    const rolled = await supabase.rpc('admin_monitor_rollup_hour', {
      p_hour: closed.toISOString(),
    })
    if (rolled.error) throw rolled.error

    const pruned = await supabase.rpc('admin_monitor_prune', {
      p_keep_minute_days: 7,
      p_keep_hour_days: 90,
    })
    if (pruned.error) throw pruned.error

    const coreRolled = await supabase.rpc('admin_core_monitor_rollup_hour', {
      p_hour: closed.toISOString(),
    })
    if (coreRolled.error && (coreRolled.error as { code?: string }).code !== 'PGRST202') {
      throw coreRolled.error
    }

    const corePruned = await supabase.rpc('admin_core_monitor_prune', {
      p_keep_minute_days: 7,
      p_keep_hour_days: 90,
    })
    if (corePruned.error && (corePruned.error as { code?: string }).code !== 'PGRST202') {
      throw corePruned.error
    }
  })
}

/**
 * V63 · M-5 — evaluate the alert rules once a minute across all instances.
 * The email is deduplicated per rule per hour inside the service, so a rule
 * that keeps breaching is not a mail every sixty seconds.
 */
export async function runMonitorAlertsTick(now: Date = new Date()): Promise<boolean> {
  return runScheduledOnce(
    'monitor-alerts',
    slotOf(MONITOR_ALERT_SECONDS, now),
    async () => {
      const evaluations = await MonitoringService.evaluateAlerts({ notify: true, now })
      const breaching = evaluations.filter((row) => row.state === 'breaching')
      if (breaching.length > 0) {
        console.warn(
          `⚠️ Monitor alerts: ${breaching
            .map((row) => (row.coreId ? `${row.rule.metric}:${row.coreId}` : row.rule.metric))
            .join(',')}`,
        )
      }
    },
    MONITOR_ALERT_SECONDS,
  )
}

export function startScheduler() {
  console.log('🔄 Starting scheduler...')

  // ─── Trial Expiration Worker ──────────────
  // هر روز ساعت ۰۰:۰۰ اجرا می‌شود
  cron.schedule(
    '0 0 * * *',
    async () => {
      try {
        await runTrialExpirationTick()
      } catch (err) {
        console.error('❌ Trial Expiration Worker failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'trial-expiration' },
  )

  // ─── Event Log Recovery ───────────────────
  // ✅ FIX (Phase 2 — Event Architecture, محدودشده):
  // event.service.ts در emit() به‌صورت fire-and-forget بلافاصله
  // processEvent() را صدا می‌زند — این برای حالت عادی کافی است.
  // اما اگر سرور دقیقاً بین insert موفق در event_log و اتمام
  // processEvent کرش کند، آن رویداد برای همیشه pending می‌ماند،
  // چون قبلاً هیچ فراخوانی خودکار دیگری به processPending() وجود
  // نداشت (فقط از طریق POST /api/events/process به‌صورت دستی).
  // این cron همان نقش fallback recovery را ایفا می‌کند — نه
  // پردازش اصلی رویدادها.
  // هر ۳ دقیقه اجرا می‌شود.
  cron.schedule(
    '*/3 * * * *',
    async () => {
      try {
        await runEventRecoveryTick()
      } catch (err) {
        console.error('❌ Event Log Recovery failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'event-log-recovery' },
  )

  // ─── Depreciation Posting (#۷۰) ──────────────
  // روزی یک‌بار، UTC. هر ردیف با `posted_at IS NULL` در تاریخ خودش ثبت می‌شود،
  // پس یک اجرای دیرهنگام هم درست است — فقط دیر است.
  cron.schedule(
    '*/10 * * * *',
    async () => {
      try {
        await runPostingRecoveryTick()
      } catch (err) {
        console.error('❌ Invoice posting recovery failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'invoice-posting-recovery' },
  )

  // Tax failure auto-retry (Part C, 5 Dec 2026): its own tick, offset by 5 minutes.
  cron.schedule(
    '5-59/10 * * * *',
    async () => {
      try {
        await runTaxRetryTick()
      } catch (err) {
        console.error('❌ Invoice tax retry failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'invoice-tax-retry' },
  )

  cron.schedule(
    '15 0 * * *',
    async () => {
      try {
        await runDepreciationTick()
      } catch (err) {
        console.error('❌ Depreciation posting failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'depreciation-posting' },
  )

  // ─── Standing arrangements (#۶۳ فاکتور تکراری) ──────────────
  // روزی یک‌بار، UTC، بعد از استهلاک. اجرای دیرهنگام هم درست است: هر قرار
  // روزهای ازدست‌رفته را خودش می‌پیماید و فاکتور را به تاریخ همان روز می‌زند.
  cron.schedule(
    '30 0 * * *',
    async () => {
      try {
        await runAutomationTick()
      } catch (err) {
        console.error('❌ Automation pass failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'automation-daily' },
  )

  // ─── Timed automations (بستن خودکار ماه در ساعت تعیین‌شده) ──────────────
  // هر پنج دقیقه. فقط خودکارهایی که ساعت دارند؛ بقیه در گذر روزانه‌اند.
  cron.schedule(
    '*/5 * * * *',
    async () => {
      try {
        await runTimedAutomationTick()
      } catch (err) {
        console.error('❌ Timed automation pass failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'automation-timed' },
  )

  // ─── Approval escalation (#۶۸) ──────────────
  // هر ساعت، دقیقه‌ی ۵. فقط گردش‌کارهایی که سیاست ارجاع دارند خوانده می‌شوند؛
  // بدون سیاست، هیچ کاری نمی‌کند.
  cron.schedule(
    '5 * * * *',
    async () => {
      try {
        await runEscalationTick()
      } catch (err) {
        console.error('❌ Escalation pass failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'workflow-escalation' },
  )

  // ─── Divergence alarm ──────────────
  // هر ساعت، دقیقه‌ی ۲۰. آستانه‌اش پیش‌فرض خاموش است (`percent: null`)، پس تا
  // کسی آن را روشن نکند هیچ اعلانی نمی‌فرستد — ولی خواندن و شمارش انجام می‌شود
  // تا وقتی روشن شد، داده‌ی تاریخی داشته باشیم.
  cron.schedule(
    '20 * * * *',
    async () => {
      try {
        await runDivergenceAlarmTick()
      } catch (err) {
        console.error('❌ Divergence alarm failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'divergence-alarm' },
  )

  // ─── Monitoring rollup + prune (V63 · M-3) ──────────────
  // دقیقه‌ی ۲ هر ساعت: ساعتِ بسته‌شده به جدول ساعتی می‌رود، سپس هرس.
  cron.schedule(
    '2 * * * *',
    async () => {
      try {
        await runMonitorRollupTick()
      } catch (err) {
        console.error('❌ Monitor rollup failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'monitor-rollup' },
  )

  // ─── Monitoring alerts (V63 · M-5) ──────────────
  // هر دقیقه؛ ایمیل برای هر قاعده حداکثر یک‌بار در ساعت.
  cron.schedule(
    '* * * * *',
    async () => {
      try {
        await runMonitorAlertsTick()
      } catch (err) {
        console.error('❌ Monitor alerts failed:', err)
      }
    },
    { timezone: SCHEDULER_TIMEZONE, name: 'monitor-alerts' },
  )

  console.log('✅ Scheduler started.')
}
