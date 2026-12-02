import { describe, expect, it } from 'vitest'
import {
  createOfflineConfirmationCardDraft,
  createOfflineNotifyMeDraft,
} from '../services/engagement-offline'

describe('engagement offline drafts (local-engine)', () => {
  it('creates UUIDv7 offline notify-me and text confirmation-card drafts', () => {
    const notify = createOfflineNotifyMeDraft({
      workspaceId: '11111111-1111-4111-8111-111111111111',
      itemLabel: 'Brake Pads OEM',
      customerPhone: '+989121112233',
      isVip: true,
    })
    expect(notify.syncStatus).toBe('PENDING_SYNC')
    expect(notify.isVip).toBe(true)
    expect(notify.id.length).toBe(36)

    const card = createOfflineConfirmationCardDraft({
      workspaceId: '11111111-1111-4111-8111-111111111111',
      rawMessage: '2x Oil Filter',
      items: [{ label: 'Oil Filter', quantity: 2, unitPriceMinor: 15000 }],
      totalMinor: 30000,
    })
    expect(card.sourceType).toBe('TEXT')
    expect(card.status).toBe('DRAFT')
    expect(card.totalMinor).toBe(30000)
  })
})
