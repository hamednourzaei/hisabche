// ============================================
// backend/src/services/engagement/engagement.domain.ts
//
// Pure domain logic for the 10 Customer Engagement Micro-Engines (Core C10).
// ============================================

import {
  DEFAULT_ENGAGEMENT_SETTINGS,
  type EngagementSettings,
  type GroupBasketItem,
} from '@hisabche/validation'

export interface DecisionGuideCandidate {
  id: string
  title: string
  inStock: boolean
  priceMinor: number | null
  tags: readonly string[]
}

export interface DecisionGuideResult {
  id: string
  title: string
  priceMinor: number | null
}

/**
 * 3-Question Decision Guide matcher:
 * - Filters out unavailable items when `filterUnavailableItems` is enabled
 * - Strips prices when `showPrices` is false
 * - Caps results to `maxResults` (default 3)
 */
export function runDecisionGuideFilter(
  candidates: readonly DecisionGuideCandidate[],
  answers: Readonly<Record<string, string>>,
  settings: EngagementSettings = DEFAULT_ENGAGEMENT_SETTINGS,
): DecisionGuideResult[] {
  const cfg = settings.decisionGuide
  if (!cfg.enabled) return []

  const answerTokens = Object.values(answers)
    .map((v) => v.trim().toLowerCase())
    .filter((v) => v.length > 0)

  const filtered = candidates.filter((item) => {
    if (cfg.filterUnavailableItems && !item.inStock) return false
    if (answerTokens.length === 0) return true
    const haystack = [item.title, ...item.tags].join(' ').toLowerCase()
    return answerTokens.some((tok) => haystack.includes(tok))
  })

  return filtered.slice(0, cfg.maxResults).map((item) => ({
    id: item.id,
    title: item.title,
    priceMinor: cfg.showPrices ? item.priceMinor : null,
  }))
}

export function computeExpiryIso(hours: number, nowMs: number = Date.now()): string {
  const safeHours = Math.max(1, Math.min(720, Math.trunc(hours)))
  return new Date(nowMs + safeHours * 60 * 60 * 1000).toISOString()
}

export function computeDaysExpiryIso(days: number, nowMs: number = Date.now()): string {
  const safeDays = Math.max(1, Math.min(180, Math.trunc(days)))
  return new Date(nowMs + safeDays * 24 * 60 * 60 * 1000).toISOString()
}

export function applyGroupVote(
  items: readonly GroupBasketItem[],
  itemId: string,
  vote: 'UP' | 'DOWN',
): GroupBasketItem[] {
  return items.map((item) => {
    if (item.id !== itemId) return item
    return {
      ...item,
      upVotes: vote === 'UP' ? item.upVotes + 1 : item.upVotes,
      downVotes: vote === 'DOWN' ? item.downVotes + 1 : item.downVotes,
    }
  })
}
