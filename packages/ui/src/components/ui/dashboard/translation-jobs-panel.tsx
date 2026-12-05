'use client'

// ============================================
// A translator's jobs, on the dashboard (owner, 5 Dec 2026).
//
// ONE project core: a job is a project with two languages and a due day; the
// due day also shows in the calendar (kind `project_deadline`). The translated
// file is delivered from here: its type is checked by the server from the
// bytes, and the customer's private link is shown ONCE (only its hash is kept)
// — «new link» makes another and the old one stops working.
// ============================================

import { useState } from 'react'
import {
  apiErrorMessage,
  useAddProjectDelivery,
  useCompleteTranslationJob,
  useCreateTranslationJob,
  useProjectDeliveries,
  useRenewDeliveryLink,
  useTranslationJobs,
  type TranslationJobRecord,
} from '@hisabche/api'
import { formatDate, toIsoDay } from '@hisabche/formatting'

import { CustomerPicker } from '../customer-picker'
import { SelectField } from '../select-field'
import { JalaliDatePicker } from '../jalali-datepicker'
import { cn } from '../../../lib/utils'
import { useNow } from '../../../hooks/use-now'

type Translate = (key: string, fallback?: string) => string

/** Languages offered first; any BCP-47 code the server accepts would do. */
export const TRANSLATION_LANGUAGES = [
  'fa',
  'prs',
  'ps',
  'en',
  'ar',
  'tr',
  'ur',
  'de',
  'fr',
  'ru',
  'zh',
] as const

/** 5 MB, as the server's limit. */
const MAX_BYTES = 5 * 1024 * 1024

const FIELD =
  'min-h-[40px] rounded-md border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-elevated))] px-2 text-sm text-[hsl(var(--fg-primary))]'

function languageName(code: string, lang: string): string {
  try {
    const names = new Intl.DisplayNames([lang === 'af' ? 'fa-AF' : lang], { type: 'language' })
    return names.of(code) ?? code
  } catch {
    return code
  }
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('FILE_READ_FAILED'))
    reader.onload = () => {
      const result = String(reader.result ?? '')
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.readAsDataURL(file)
  })
}

export interface TranslationJobsPanelProps {
  t: Translate
  lang: string
  /**
   * A translator's jobs carry two languages; a photographer's, a printer's or a
   * consultant's do not (industry-home.ts DELIVERABLE_JOB_INDUSTRIES). Default true.
   */
  withLanguages?: boolean | undefined
}

export function TranslationJobsPanel({ t, lang, withLanguages = true }: TranslationJobsPanelProps) {
  const jobs = useTranslationJobs()
  const create = useCreateTranslationJob()
  const complete = useCompleteTranslationJob()
  const now = useNow()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [client, setClient] = useState<{ id: string; name: string } | null>(null)
  const [source, setSource] = useState<string>('fa')
  const [target, setTarget] = useState<string>('en')
  const [due, setDue] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const today = now === null ? null : toIsoDay(new Date(now))
  const languageOptions = TRANSLATION_LANGUAGES.map((code) => ({
    value: code,
    label: languageName(code, lang),
  }))
  const formValid = name.trim().length > 0 && (!withLanguages || source !== target)
  const title = withLanguages
    ? t('translationJobs.title', 'کارهای ترجمه')
    : t('translationJobs.titleGeneric', 'کارها و تحویل فایل')

  const submit = () => {
    if (!formValid) return
    setError(null)
    create.mutate(
      {
        name: name.trim(),
        clientId: client?.id ?? null,
        dueDate: due || null,
        ...(withLanguages ? { sourceLanguage: source, targetLanguage: target } : {}),
      },
      {
        onSuccess: () => {
          setAdding(false)
          setName('')
          setClient(null)
          setDue('')
        },
        onError: (cause) =>
          setError(apiErrorMessage(cause, t('translationJobs.saveFailed', 'کار ترجمه ثبت نشد.'))),
      },
    )
  }

  const list = jobs.data ?? []
  const open = list.filter((job) => job.status !== 'completed' && job.status !== 'cancelled')

  return (
    <section
      id="translation-jobs"
      data-guide="translation-jobs"
      aria-label={title}
      className="flex flex-col gap-3 rounded-xl border border-[hsl(var(--border-default))] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[hsl(var(--fg-primary))]">{title}</h2>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="min-h-[40px] rounded-md bg-[hsl(var(--color-primary))] px-3 text-sm font-medium text-[hsl(var(--color-primary-fg))]"
        >
          {t('translationJobs.new', 'کار ترجمهٔ جدید')}
        </button>
      </div>
      {/* Contextual guidance: the panel says what a job is, where it is shown. */}
      <p className="text-xs text-[hsl(var(--fg-secondary))]">
        {t('translationJobs.hint', 'هر کار: مشتری، مهلت تحویل، و فایل نهایی.')}
      </p>

      {adding ? (
        <form
          aria-label={t('translationJobs.new', 'کار ترجمهٔ جدید')}
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="grid grid-cols-1 gap-2 rounded-lg border border-[hsl(var(--color-primary)/0.45)] p-3 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))] sm:col-span-2">
            {t('translationJobs.name', 'عنوان کار')}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              className={FIELD}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
            {t('translationJobs.client', 'مشتری')}
            <CustomerPicker
              value={null}
              onChange={(picked) => setClient(picked ? { id: picked.id, name: picked.name } : null)}
            />
            {client ? <span className="text-[hsl(var(--fg-primary))]">{client.name}</span> : null}
          </label>
          <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
            {t('translationJobs.due', 'مهلت تحویل')}
            <JalaliDatePicker value={due} onChange={setDue} />
          </label>
          {withLanguages ? (
            <>
              <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
                {t('translationJobs.from', 'از زبان')}
                <SelectField
                  value={source}
                  onChange={setSource}
                  options={languageOptions}
                  aria-label={t('translationJobs.from', 'از زبان')}
                  className={FIELD}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[hsl(var(--fg-secondary))]">
                {t('translationJobs.to', 'به زبان')}
                <SelectField
                  value={target}
                  onChange={setTarget}
                  options={languageOptions}
                  aria-label={t('translationJobs.to', 'به زبان')}
                  className={cn(
                    FIELD,
                    source === target && 'border-[hsl(var(--color-destructive))]',
                  )}
                />
              </label>
            </>
          ) : null}
          {withLanguages && source === target ? (
            <p className="text-xs text-[hsl(var(--color-destructive))] sm:col-span-2">
              {t('translationJobs.sameLanguage', 'زبان مبدأ و مقصد نباید یکی باشد.')}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-xs text-[hsl(var(--color-destructive))] sm:col-span-2">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={!formValid || create.isPending}
              className="min-h-[40px] rounded-md bg-[hsl(var(--color-primary))] px-4 text-sm font-medium text-[hsl(var(--color-primary-fg))] disabled:opacity-50"
            >
              {t('translationJobs.save', 'ثبت کار')}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="min-h-[40px] rounded-md border border-[hsl(var(--border-default))] px-4 text-sm text-[hsl(var(--fg-primary))]"
            >
              {t('booking.cancel', 'انصراف')}
            </button>
          </div>
        </form>
      ) : null}

      {jobs.isLoading ? (
        <p className="text-xs text-[hsl(var(--fg-secondary))]">
          {t('translationJobs.loading', 'در حال خواندن…')}
        </p>
      ) : jobs.isError ? (
        <p role="alert" className="text-xs text-[hsl(var(--color-destructive))]">
          {t('translationJobs.loadFailed', 'فهرست کارها خوانده نشد.')}
        </p>
      ) : open.length === 0 ? (
        <p className="text-xs text-[hsl(var(--fg-secondary))]">
          {t('translationJobs.empty', 'کار باز ترجمه‌ای ندارید.')}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {open.map((job) => (
            <JobRow
              key={job.id}
              t={t}
              lang={lang}
              job={job}
              overdue={today !== null && job.dueDate !== null && job.dueDate < today}
              isOpen={openId === job.id}
              onToggle={() => setOpenId((id) => (id === job.id ? null : job.id))}
              onComplete={() => complete.mutate(job.id)}
              completing={complete.isPending}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function JobRow({
  t,
  lang,
  job,
  overdue,
  isOpen,
  onToggle,
  onComplete,
  completing,
}: {
  t: Translate
  lang: string
  job: TranslationJobRecord
  overdue: boolean
  isOpen: boolean
  onToggle: () => void
  onComplete: () => void
  completing: boolean
}) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-[hsl(var(--border-default))] p-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="min-w-0">
          <p className="truncate font-medium text-[hsl(var(--fg-primary))]">{job.name}</p>
          <p className="text-xs text-[hsl(var(--fg-secondary))]">
            {[
              job.clientName,
              job.sourceLanguage && job.targetLanguage
                ? `${languageName(job.sourceLanguage, lang)} ← ${languageName(job.targetLanguage, lang)}`
                : null,
              job.dueDate
                ? `${t('translationJobs.due', 'مهلت تحویل')}: ${formatDate(`${job.dueDate}T12:00:00`, lang, { day: 'numeric', month: 'long' })}`
                : null,
            ]
              .filter((part): part is string => typeof part === 'string' && part.length > 0)
              .join(' · ')}
            {overdue ? (
              <span className="ms-2 font-medium text-[hsl(var(--color-destructive))]">
                {t('translationJobs.overdue', 'دیر شده')}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={onToggle}
            className="min-h-[36px] rounded-md border border-[hsl(var(--border-default))] px-3 text-xs text-[hsl(var(--fg-primary))]"
          >
            {t('translationJobs.files', 'فایل‌ها و تحویل')}
          </button>
          <button
            type="button"
            disabled={completing}
            onClick={onComplete}
            className="min-h-[36px] rounded-md border border-[hsl(var(--color-success)/0.6)] px-3 text-xs text-[hsl(var(--color-success))] disabled:opacity-50"
          >
            {t('translationJobs.complete', 'تمام شد')}
          </button>
        </div>
      </div>
      {isOpen ? <Deliveries t={t} lang={lang} projectId={job.id} /> : null}
    </li>
  )
}

function Deliveries({ t, lang, projectId }: { t: Translate; lang: string; projectId: string }) {
  const deliveries = useProjectDeliveries(projectId)
  const add = useAddProjectDelivery(projectId)
  const renew = useRenewDeliveryLink(projectId)
  const [link, setLink] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const upload = async (file: File | undefined) => {
    if (!file) return
    setNotice(null)
    setLink(null)
    setCopied(false)
    if (file.size > MAX_BYTES) {
      setNotice(t('translationJobs.tooLarge', 'فایل بیشتر از ۵ مگابایت است.'))
      return
    }
    try {
      const base64 = await readBase64(file)
      add.mutate(
        { base64, fileName: file.name },
        {
          onSuccess: (delivery) => setLink(delivery.link ?? null),
          onError: (cause) =>
            setNotice(apiErrorMessage(cause, t('translationJobs.uploadFailed', 'فایل تحویل نشد.'))),
        },
      )
    } catch {
      setNotice(t('translationJobs.uploadFailed', 'فایل تحویل نشد.'))
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-[hsl(var(--border-default))] pt-2 text-xs">
      <label className="flex flex-col gap-1 text-[hsl(var(--fg-secondary))]">
        {t('translationJobs.deliver', 'تحویل فایل ترجمه (PDF، Word، متن — تا ۵ مگابایت)')}
        <input
          type="file"
          accept=".pdf,.doc,.docx,.odt,.rtf,.txt,application/pdf,text/plain"
          disabled={add.isPending}
          onChange={(event) => void upload(event.target.files?.[0])}
          className="text-xs"
        />
      </label>
      {link ? (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-md bg-[hsl(var(--color-success)/0.08)] p-2"
        >
          <span>
            {t('translationJobs.linkOnce', 'لینک دانلود مشتری (فقط همین یک بار نشان داده می‌شود):')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <code dir="ltr" className="break-all text-[11px]">
              {link}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(link).then(() => setCopied(true))
              }}
              className="min-h-[32px] rounded-md border border-[hsl(var(--border-default))] px-2"
            >
              {copied
                ? t('translationJobs.copied', 'کپی شد')
                : t('translationJobs.copy', 'کپی لینک')}
            </button>
          </div>
        </div>
      ) : null}
      {notice ? (
        <p role="alert" className="text-[hsl(var(--color-destructive))]">
          {notice}
        </p>
      ) : null}
      {deliveries.isError ? (
        <p role="alert" className="text-[hsl(var(--color-destructive))]">
          {apiErrorMessage(
            deliveries.error,
            t('translationJobs.loadFailed', 'فهرست کارها خوانده نشد.'),
          )}
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {(deliveries.data ?? []).map((delivery) => (
            <li key={delivery.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 truncate text-[hsl(var(--fg-primary))]">
                {delivery.fileName} ·{' '}
                {formatDate(delivery.createdAt, lang, { day: 'numeric', month: 'short' })} ·{' '}
                {t('translationJobs.downloads', 'دانلود')}: {delivery.downloadCount}
              </span>
              <button
                type="button"
                disabled={renew.isPending}
                onClick={() =>
                  renew.mutate(delivery.id, {
                    onSuccess: (renewed) => {
                      setCopied(false)
                      setLink(renewed.link ?? null)
                    },
                  })
                }
                className="min-h-[32px] rounded-md border border-[hsl(var(--border-default))] px-2 disabled:opacity-50"
              >
                {t('translationJobs.newLink', 'لینک تازه')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
