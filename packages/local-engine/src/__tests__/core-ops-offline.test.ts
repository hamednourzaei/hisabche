import { describe, expect, it } from 'vitest'
import {
  buildOfflineShelfLabels,
  createOfflineColdStorageLogDraft,
  createOfflineJointCostDraft,
  createOfflineOperationalChecklistDraft,
} from '../services/core-ops-offline'

describe('core-ops-offline', () => {
  it('computes offline joint cost, cold storage status, checklist summary, and shelf labels', () => {
    const jc = createOfflineJointCostDraft('ws-1', {
      sourceLabel: 'Carcass 1',
      totalInputWeightGrams: 10_000,
      inputCostMinor: 50_000,
      processingCostMinor: 0,
      method: 'weight',
      outputs: [{ label: 'Cut A', outputWeightGrams: 9_000 }],
    })
    expect(jc.allocation.totalCostMinor).toBe(50_000)

    const cold = createOfflineColdStorageLogDraft('ws-1', {
      zoneName: 'Chiller',
      temperatureCelsius: 9,
      minTempCelsius: 0,
      maxTempCelsius: 4,
      hygienePassed: true,
    })
    expect(cold.status).toBe('breach')

    const cl = createOfflineOperationalChecklistDraft('ws-1', {
      checklistType: 'opening',
      checklistDate: '2026-12-02',
      items: [{ key: 'k1', label: 'K1', checked: true }],
    })
    expect(cl.summary.status).toBe('completed')

    const labels = buildOfflineShelfLabels({
      labelType: 'shelf',
      items: [
        {
          productId: '11111111-1111-4111-8111-111111111111',
          name: 'Tea',
          unitPriceMinor: 12_000,
          currency: 'AFN',
          copies: 1,
        },
      ],
    })
    expect(labels[0]?.lineTotalMinor).toBe(12_000)
  })
})
