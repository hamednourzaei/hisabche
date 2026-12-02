import { describe, expect, it } from 'vitest'
import {
  allocateJointCost,
  buildShelfBarcodeLabels,
  computeMarketBasketCrossSell,
  evaluateColdStorageStatus,
  summarizeOperationalChecklist,
} from '../schemas/universal-core/core-ops-extensions.domain'

describe('core-ops-extensions.domain', () => {
  it('computes cross-sell pairs with support and confidence', () => {
    const pairs = computeMarketBasketCrossSell(
      [
        { invoiceId: '1', productIds: ['a', 'b', 'c'] },
        { invoiceId: '2', productIds: ['a', 'b'] },
        { invoiceId: '3', productIds: ['a', 'c'] },
      ],
      { minSupport: 2 },
    )
    expect(pairs.length).toBe(2)
    expect(pairs[0]?.coOccurrenceCount).toBe(2)
  })

  it('allocates joint cost in exact integer minor units with zero remainder drift', () => {
    const result = allocateJointCost({
      sourceLabel: 'Lamb Carcass #12',
      totalInputWeightGrams: 20_000,
      inputCostMinor: 100_000,
      processingCostMinor: 5_000,
      method: 'weight',
      outputs: [
        { label: 'Leg', outputWeightGrams: 7_000 },
        { label: 'Shoulder', outputWeightGrams: 6_000 },
        { label: 'Ribs', outputWeightGrams: 5_000 },
        { label: 'Trim Waste', outputWeightGrams: 2_000, isWaste: true },
      ],
    })
    const sum = result.outputs.reduce((s, o) => s + o.allocatedCostMinor, 0)
    expect(sum).toBe(105_000)
    expect(result.outputs[3]?.allocatedCostMinor).toBe(0)
    expect(result.yieldPercent).toBe(90)
  })

  it('evaluates cold storage temperature & hygiene breaches', () => {
    expect(
      evaluateColdStorageStatus({
        temperatureCelsius: 2.5,
        minTempCelsius: 0,
        maxTempCelsius: 5,
        hygienePassed: true,
      }),
    ).toBe('normal')
    expect(
      evaluateColdStorageStatus({
        temperatureCelsius: 4.5,
        minTempCelsius: 0,
        maxTempCelsius: 5,
        hygienePassed: true,
      }),
    ).toBe('warning')
    expect(
      evaluateColdStorageStatus({
        temperatureCelsius: 7,
        minTempCelsius: 0,
        maxTempCelsius: 5,
        hygienePassed: true,
      }),
    ).toBe('breach')
    expect(
      evaluateColdStorageStatus({
        temperatureCelsius: 2,
        minTempCelsius: 0,
        maxTempCelsius: 5,
        hygienePassed: false,
      }),
    ).toBe('breach')
  })

  it('summarizes operational opening/closing checklists', () => {
    expect(
      summarizeOperationalChecklist([
        { key: 'till_open', label: 'Open till', checked: true },
        { key: 'lights', label: 'Lights on', checked: false },
      ]),
    ).toEqual({
      completedCount: 1,
      totalCount: 2,
      completionPercent: 50,
      status: 'partial',
    })
  })

  it('builds weight-price and shelf labels using explicit currency', () => {
    const labels = buildShelfBarcodeLabels({
      labelType: 'weight_price',
      items: [
        {
          productId: '11111111-1111-4111-8111-111111111111',
          barcode: '20001234',
          name: 'Lamb Leg',
          unitPriceMinor: 50_000,
          currency: 'IRR',
          weightGrams: 1_500,
          copies: 2,
        },
      ],
    })
    expect(labels[0]?.lineTotalMinor).toBe(75_000)
    expect(labels[0]?.currency).toBe('IRR')
    expect(labels[0]?.copies).toBe(2)
  })
})
