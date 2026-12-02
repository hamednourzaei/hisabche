// ============================================
// packages/local-engine/src/services/engagement-offline.ts
//
// Offline-allowed Core C10 operations:
//   - demand.register (notify-me behind the counter)
//   - engagement.chat_card (TEXT mode draft -> confirmation card)
// ============================================

function createOfflineId(): string {
  const webCrypto = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (typeof webCrypto?.randomUUID === 'function') {
    return webCrypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export interface OfflineNotifyMeDraft {
  id: string
  workspaceId: string
  itemLabel: string
  customerPhone: string
  customerName: string | null
  isVip: boolean
  createdAt: string
  syncStatus: 'PENDING_SYNC'
}

export interface OfflineConfirmationCardItem {
  label: string
  quantity: number
  unitPriceMinor: number | null
}

export interface OfflineConfirmationCardDraft {
  id: string
  workspaceId: string
  sourceType: 'TEXT'
  rawMessage: string
  customerPhone: string | null
  items: OfflineConfirmationCardItem[]
  totalMinor: number
  status: 'DRAFT'
  createdAt: string
  syncStatus: 'PENDING_SYNC'
}

export function createOfflineNotifyMeDraft(input: {
  workspaceId: string
  itemLabel: string
  customerPhone: string
  customerName?: string | undefined
  isVip?: boolean | undefined
}): OfflineNotifyMeDraft {
  return {
    id: createOfflineId(),
    workspaceId: input.workspaceId,
    itemLabel: input.itemLabel.trim(),
    customerPhone: input.customerPhone.trim(),
    customerName: input.customerName?.trim() || null,
    isVip: Boolean(input.isVip),
    createdAt: new Date().toISOString(),
    syncStatus: 'PENDING_SYNC',
  }
}

export function createOfflineConfirmationCardDraft(input: {
  workspaceId: string
  rawMessage: string
  customerPhone?: string | undefined
  items: OfflineConfirmationCardItem[]
  totalMinor: number
}): OfflineConfirmationCardDraft {
  return {
    id: createOfflineId(),
    workspaceId: input.workspaceId,
    sourceType: 'TEXT',
    rawMessage: input.rawMessage.trim(),
    customerPhone: input.customerPhone?.trim() || null,
    items: input.items,
    totalMinor: Math.max(0, Math.trunc(input.totalMinor)),
    status: 'DRAFT',
    createdAt: new Date().toISOString(),
    syncStatus: 'PENDING_SYNC',
  }
}
