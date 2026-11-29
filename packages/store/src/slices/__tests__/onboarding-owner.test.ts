// ============================================
// Whose wizard is it?
//
// The onboarding store is persisted in localStorage. Signing out cleared the
// auth, workspace and token stores but never this one, and the dashboard gate
// read `isCompleted` from it. A second account created in the same browser
// therefore inherited «completed» from the first, the wizard never opened, and
// its workspace kept the default currency and no industry.
//
// The fix is ownership: the answers belong to the account that made them.
// ============================================

import { beforeEach, describe, expect, it, vi } from 'vitest'

async function freshStore() {
  vi.resetModules()
  const { useOnboardingStore } = await import('../onboarding.slice')
  return useOnboardingStore
}

beforeEach(() => {
  localStorage.removeItem('hisabche-onboarding')
})

describe('the persisted wizard belongs to one account', () => {
  it('⚠️ a second account does NOT inherit «completed»', async () => {
    const store = await freshStore()

    store.getState().claimForUser('account-a')
    store.getState().setDefaultCurrency('XAU')
    store.getState().completeOnboarding()
    expect(store.getState().isCompleted).toBe(true)

    store.getState().claimForUser('account-b')

    expect(store.getState().isCompleted).toBe(false)
    expect(store.getState().step).toBe(0)
    // And not the previous person's money either.
    expect(store.getState().defaultCurrency).toBe('')
  })

  it('the same account keeps its answers', async () => {
    const store = await freshStore()

    store.getState().claimForUser('account-a')
    store.getState().setDefaultCurrency('USD')
    store.getState().completeOnboarding()
    store.getState().claimForUser('account-a')

    expect(store.getState().isCompleted).toBe(true)
    expect(store.getState().defaultCurrency).toBe('USD')
  })

  it('a reset clears the answers but keeps the owner', async () => {
    const store = await freshStore()

    store.getState().claimForUser('account-a')
    store.getState().setDefaultCurrency('USD')
    store.getState().reset()

    expect(store.getState().defaultCurrency).toBe('')
    // Re-claiming cannot mistake this for another person and wipe a half-filled
    // wizard on the next reload.
    store.getState().setDefaultCurrency('XAU')
    store.getState().claimForUser('account-a')
    expect(store.getState().defaultCurrency).toBe('XAU')
  })
})

describe('setStoreSize wizard step transition', () => {
  it('stays on step 2 when businessType includes "other" and businessNote is empty', async () => {
    const store = await freshStore()
    store.getState().claimForUser('account-other')
    store.getState().setBusinessType('other')
    store.getState().setStep(2)
    expect(store.getState().step).toBe(2)

    store.getState().setStoreSize('small')
    expect(store.getState().storeSize).toBe('small')
    expect(store.getState().step).toBe(2)
  })

  it('advances to step 3 when businessType is not "other" or businessNote is already provided', async () => {
    const store = await freshStore()
    store.getState().claimForUser('account-retail')
    store.getState().setBusinessType('retail')
    store.getState().setStep(2)
    store.getState().setStoreSize('small')
    expect(store.getState().step).toBe(3)

    store.getState().claimForUser('account-other-noted')
    store.getState().setBusinessType('other')
    store.getState().setStep(2)
    store.getState().setBusinessNote('Custom trade details')
    store.getState().setStoreSize('medium')
    expect(store.getState().step).toBe(3)
  })
})
