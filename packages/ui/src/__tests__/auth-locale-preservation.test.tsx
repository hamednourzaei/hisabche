import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const pushMock = vi.fn()
const replaceMock = vi.fn()
let currentPathname = '/af/login'
let currentLang: string | undefined = 'af'
let currentSearch = ''

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => currentPathname,
  useParams: () => (currentLang !== undefined ? { lang: currentLang } : {}),
  useSearchParams: () => new URLSearchParams(currentSearch),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => currentLang ?? 'fa',
}))

const loginMock = vi.fn(async () => {})
const signupMock = vi.fn(async () => {})
let authState = { isAuthenticated: false, error: null as string | null }

vi.mock('@hisabche/store', () => ({
  useAuthStore: Object.assign(
    (selector?: (s: Record<string, unknown>) => unknown) => {
      const store = {
        login: loginMock,
        signup: signupMock,
        isLoading: false,
        error: null,
        clearError: vi.fn(),
      }
      return typeof selector === 'function' ? selector(store) : store
    },
    {
      getState: () => authState,
    },
  ),
}))

import { AuthContainer } from '../components/ui/auth/containers/auth-container'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

beforeEach(() => {
  pushMock.mockReset()
  replaceMock.mockReset()
  loginMock.mockClear()
  signupMock.mockClear()
  authState = { isAuthenticated: false, error: null }
  currentPathname = '/af/login'
  currentLang = 'af'
  currentSearch = ''
})

describe('Auth navigation preserves active locale prefix', () => {
  it('keeps /af on forgot-password link, back button, and login->signup flip', () => {
    vi.useFakeTimers()
    render(<AuthContainer initialMode="login" />)

    const forgotLink = screen.getByRole('link', { name: 'رمز عبور را فراموش کردید؟' })
    expect(forgotLink.getAttribute('href')).toBe('/af/forgot-password')

    fireEvent.click(screen.getAllByRole('button', { name: 'Back to home' })[0]!)
    expect(pushMock).toHaveBeenCalledWith('/af')

    fireEvent.click(screen.getByRole('button', { name: 'ثبت‌نام کنید' }))
    vi.advanceTimersByTime(700)
    expect(replaceMock).toHaveBeenCalledWith('/af/signup', { scroll: false })
  })

  it('keeps /en on forgot-password link, back button, and signup->login flip', () => {
    vi.useFakeTimers()
    currentPathname = '/en/signup'
    currentLang = 'en'
    render(<AuthContainer initialMode="signup" />)

    const forgotLink = screen.getByRole('link', { name: 'رمز عبور را فراموش کردید؟' })
    expect(forgotLink.getAttribute('href')).toBe('/en/forgot-password')

    fireEvent.click(screen.getAllByRole('button', { name: 'Back to home' })[1]!)
    expect(pushMock).toHaveBeenCalledWith('/en')

    fireEvent.click(screen.getAllByRole('button', { name: 'ورود' })[1]!)
    vi.advanceTimersByTime(700)
    expect(replaceMock).toHaveBeenCalledWith('/en/login', { scroll: false })
  })

  it('keeps unprefixed paths when mounted without [lang] (desktop/mobile shell)', () => {
    vi.useFakeTimers()
    currentPathname = '/login'
    currentLang = undefined
    render(<AuthContainer initialMode="login" />)

    const forgotLink = screen.getByRole('link', { name: 'رمز عبور را فراموش کردید؟' })
    expect(forgotLink.getAttribute('href')).toBe('/forgot-password')

    fireEvent.click(screen.getAllByRole('button', { name: 'Back to home' })[0]!)
    expect(pushMock).toHaveBeenCalledWith('/')

    fireEvent.click(screen.getByRole('button', { name: 'ثبت‌نام کنید' }))
    vi.advanceTimersByTime(700)
    expect(replaceMock).toHaveBeenCalledWith('/signup', { scroll: false })
  })

  it('redirects authenticated demo login to localized redirect target without open-redirect', async () => {
    currentPathname = '/af/login'
    currentLang = 'af'
    currentSearch = 'redirect=/onboarding'
    authState = { isAuthenticated: true, error: null }
    render(<AuthContainer initialMode="login" />)

    fireEvent.click(screen.getByRole('button', { name: 'ورود نمایشی' }))
    await Promise.resolve()
    expect(pushMock).toHaveBeenCalledWith('/af/onboarding')
  })
})
