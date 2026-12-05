// Onboarding goals order the first-value checklist (owner, 5 Dec 2026): they
// never add a step the DNA did not offer, never hide one, and are stored safely.
import { describe, expect, it } from 'vitest'

import { orderByGoals, type FirstValueStep } from '../schemas/first-value'
import { onboardingProgressSchema } from '../schemas/operational-dna'

const step = (id: FirstValueStep['id']): FirstValueStep => ({
  id,
  titleKey: `t.${id}`,
  descKey: `d.${id}`,
  route: '/x',
  completesOn: 'customers',
})
const steps = [step('catalogue'), step('party'), step('appointment'), step('document')]

describe('orderByGoals', () => {
  it('puts the chosen goals first, in the steps’ own order, the rest after', () => {
    const ids = orderByGoals(steps, ['document', 'appointment']).map((s) => s.id)
    expect(ids).toEqual(['appointment', 'document', 'catalogue', 'party'])
  })

  it('no goals leaves the order alone; a goal the DNA did not offer adds nothing', () => {
    expect(orderByGoals(steps, undefined)).toBe(steps)
    const withoutBooking = [step('catalogue'), step('party'), step('document')]
    expect(orderByGoals(withoutBooking, ['appointment']).map((s) => s.id)).toEqual([
      'catalogue',
      'party',
      'document',
    ])
  })
})

describe('onboarding progress goals', () => {
  const base = { state: 'ACTIVE' as const, step: 0, answers: {} }

  it('accepts known goals and refuses unknown ones', () => {
    expect(
      onboardingProgressSchema.safeParse({ ...base, answers: { goals: ['appointment'] } }).success,
    ).toBe(true)
    expect(
      onboardingProgressSchema.safeParse({ ...base, answers: { goals: ['stock-magic'] } }).success,
    ).toBe(false)
  })

  it('a draft written before goals existed stays valid', () => {
    expect(onboardingProgressSchema.safeParse(base).success).toBe(true)
  })
})
