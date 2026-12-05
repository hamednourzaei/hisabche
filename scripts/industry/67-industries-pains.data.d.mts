// Types for the research data module, so TypeScript readers need no suppression.
export interface IndustryPain {
  q: string
  sev: number
  src: string
  ir: string
  keys: string[]
  gap?: string
}
export declare const SHARED_CORE_PAINS: IndustryPain[]
export declare const INDUSTRY_SPECIFIC_PAINS: Record<string, IndustryPain[]>
