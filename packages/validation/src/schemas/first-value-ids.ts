// The first-value step ids, in a file with no imports: operational-dna.ts (the
// onboarding «goals» answer) and first-value.ts both need them, and first-value
// already imports from operational-dna — a value import back would be a cycle.
export const FIRST_VALUE_STEP_IDS = ['catalogue', 'party', 'appointment', 'document'] as const
export type FirstValueStepId = (typeof FIRST_VALUE_STEP_IDS)[number]
