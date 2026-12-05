// A translator's jobs on the dashboard (owner, 5 Dec 2026): a job is created
// with two different languages, an overdue job says so, and a delivered file's
// customer link is shown once with a copy button.

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface Options<T> {
  onSuccess?: (value: T) => void
  onError?: (cause: unknown) => void
}
const created: Array<Record<string, unknown>> = []
const delivered: Array<Record<string, unknown>> = []

vi.mock('@hisabche/api', async (orig) => {
  const actual = await orig<typeof import('@hisabche/api')>()
  return {
    ...actual,
    useTranslationJobs: () => ({
      isLoading: false,
      isError: false,
      data: [
        {
          id: 'job-1',
          name: 'ترجمهٔ قرارداد',
          status: 'in_progress',
          dueDate: '2020-01-01',
          clientId: 'c1',
          clientName: 'شرکت الف',
          sourceLanguage: 'fa',
          targetLanguage: 'en',
        },
        {
          id: 'job-2',
          name: 'old',
          status: 'completed',
          dueDate: null,
          clientId: null,
          clientName: null,
          sourceLanguage: null,
          targetLanguage: null,
        },
      ],
    }),
    useCreateTranslationJob: () => ({
      isPending: false,
      mutate: (input: Record<string, unknown>, options: Options<{ id: string }>) => {
        created.push(input)
        options.onSuccess?.({ id: 'job-3' })
      },
    }),
    useCompleteTranslationJob: () => ({ isPending: false, mutate: vi.fn() }),
    useProjectDeliveries: () => ({ isError: false, data: [] }),
    useRenewDeliveryLink: () => ({ isPending: false, mutate: vi.fn() }),
    useAddProjectDelivery: () => ({
      isPending: false,
      mutate: (input: Record<string, unknown>, options: Options<{ link: string }>) => {
        delivered.push(input)
        options.onSuccess?.({ link: 'https://api.test/api/public/deliveries/tok' })
      },
    }),
  }
})
vi.mock('../components/ui/customer-picker', () => ({
  CustomerPicker: () => <span>picker</span>,
}))
vi.mock('../components/ui/jalali-datepicker', () => ({
  JalaliDatePicker: ({ value }: { value: string }) => <span>{value}</span>,
}))
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('../hooks/use-now', () => ({ useNow: () => Date.UTC(2026, 11, 5) }))

import { TranslationJobsPanel } from '../components/ui/dashboard/translation-jobs-panel'

const t = (key: string, fallback?: string) => fallback ?? key

/** SelectField: open by its name, then choose the option by its text. */
function pickLanguage(field: string, option: string) {
  fireEvent.click(screen.getByRole('combobox', { name: field }))
  fireEvent.click(screen.getAllByText(option).at(-1)!)
}

beforeEach(() => {
  created.length = 0
  delivered.length = 0
})
afterEach(cleanup)

describe('TranslationJobsPanel', () => {
  it('shows open jobs only, with the overdue mark', () => {
    render(<TranslationJobsPanel t={t} lang="en" />)
    expect(screen.getByText('ترجمهٔ قرارداد')).toBeTruthy()
    expect(screen.queryByText('old')).toBeNull()
    expect(screen.getByText('دیر شده')).toBeTruthy()
  })

  it('a new job cannot use the same language twice, and sends both languages', () => {
    render(<TranslationJobsPanel t={t} lang="en" />)
    fireEvent.click(screen.getByRole('button', { name: 'کار ترجمهٔ جدید' }))
    fireEvent.change(screen.getByLabelText('عنوان کار'), { target: { value: 'سند' } })
    pickLanguage('به زبان', 'Persian')
    expect((screen.getByRole('button', { name: 'ثبت کار' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    pickLanguage('به زبان', 'Arabic')
    fireEvent.click(screen.getByRole('button', { name: 'ثبت کار' }))
    expect(created[0]).toMatchObject({ name: 'سند', sourceLanguage: 'fa', targetLanguage: 'ar' })
  })

  it('a delivered file shows its customer link once', async () => {
    render(<TranslationJobsPanel t={t} lang="en" />)
    fireEvent.click(screen.getByRole('button', { name: 'فایل‌ها و تحویل' }))
    const input = screen.getByLabelText(/تحویل فایل ترجمه/) as HTMLInputElement
    const file = new File(['%PDF-1.7 hello'], 'final.pdf', { type: 'application/pdf' })
    fireEvent.change(input, { target: { files: [file] } })
    expect(await screen.findByText('https://api.test/api/public/deliveries/tok')).toBeTruthy()
    expect(delivered[0]).toMatchObject({ fileName: 'final.pdf' })
  })

  it('a photographer’s jobs have no languages and are sent without them', () => {
    render(<TranslationJobsPanel t={t} lang="en" withLanguages={false} />)
    expect(screen.getByRole('heading', { name: 'کارها و تحویل فایل' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'کار ترجمهٔ جدید' }))
    expect(screen.queryByRole('combobox', { name: 'به زبان' })).toBeNull()
    fireEvent.change(screen.getByLabelText('عنوان کار'), { target: { value: 'عکس عروسی' } })
    fireEvent.click(screen.getByRole('button', { name: 'ثبت کار' }))
    expect(created[0]).toMatchObject({ name: 'عکس عروسی' })
    expect(created[0]).not.toHaveProperty('sourceLanguage')
  })
})
