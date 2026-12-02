import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../middleware/auth.middleware', () => ({
  authenticate: async (request: { user?: { id: string } }) => {
    request.user = { id: 'user-owner-1' }
  },
}))

vi.mock('../middleware/workspace.middleware', () => ({
  requireWorkspaceContext: async (request: {
    tenancy?: { workspaceId: string; userId: string; role: string }
  }) => {
    request.tenancy = {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-owner-1',
      role: 'owner',
    }
  },
}))

vi.mock('../middleware/authorize.middleware', () => ({
  requireCapability: () => async () => {},
}))

vi.mock('../services/operations/core-ops-extensions.service', () => ({
  coreOpsExtensionsService: {
    getCrossSellPairs: vi.fn(async () => [
      {
        productA: 'p1',
        productB: 'p2',
        coOccurrenceCount: 5,
        supportPercent: 25,
        confidenceAtoBPercent: 60,
        confidenceBtoAPercent: 50,
      },
    ]),
    allocateAndRecordJointCost: vi.fn(async () => ({
      id: 'jc-1',
      sourceLabel: 'Lamb Carcass',
      method: 'weight',
      totalCostMinor: 100_000,
      totalOutputWeightGrams: 18_000,
      usableOutputWeightGrams: 18_000,
      wasteWeightGrams: 2_000,
      yieldPercent: 90,
      outputs: [],
    })),
    listColdStorageLogs: vi.fn(async () => [{ id: 'cs-1', status: 'normal' }]),
    createColdStorageLog: vi.fn(async () => ({ id: 'cs-1', status: 'breach' })),
    listOperationalChecklists: vi.fn(async () => [{ id: 'cl-1', status: 'completed' }]),
    createOperationalChecklist: vi.fn(async () => ({ id: 'cl-1', status: 'partial' })),
    generateShelfLabels: vi.fn(() => [
      {
        labelType: 'shelf',
        productId: '11111111-1111-4111-8111-111111111111',
        barcodeValue: '123456',
        name: 'Rice 5kg',
        unitPriceMinor: 45_000,
        lineTotalMinor: 45_000,
        currency: 'IRR',
        copies: 3,
      },
    ]),
  },
}))

import { coreOpsExtensionsRoutes } from '../routes/core-ops-extensions.routes'

describe('core-ops-extensions routes (Fastify app.inject)', () => {
  it('serves all 5 operational core extension endpoints', async () => {
    const app = Fastify()
    await app.register(coreOpsExtensionsRoutes)

    const crossSell = await app.inject({ method: 'GET', url: '/api/ops/cross-sell?days=30' })
    expect(crossSell.statusCode).toBe(200)
    expect(crossSell.json().pairs).toHaveLength(1)

    const jointCost = await app.inject({
      method: 'POST',
      url: '/api/ops/joint-cost/allocate',
      payload: {
        sourceLabel: 'Lamb Carcass',
        totalInputWeightGrams: 20_000,
        inputCostMinor: 100_000,
        outputs: [{ label: 'Leg', outputWeightGrams: 18_000 }],
      },
    })
    expect(jointCost.statusCode).toBe(201)
    expect(jointCost.json().id).toBe('jc-1')

    const coldLog = await app.inject({
      method: 'POST',
      url: '/api/ops/cold-storage-logs',
      payload: {
        zoneName: 'Freezer 1',
        temperatureCelsius: 8,
        minTempCelsius: -20,
        maxTempCelsius: -15,
      },
    })
    expect(coldLog.statusCode).toBe(201)
    expect(coldLog.json().status).toBe('breach')

    const checklist = await app.inject({
      method: 'POST',
      url: '/api/ops/checklists',
      payload: {
        checklistType: 'opening',
        checklistDate: '2026-12-02',
        items: [
          { key: 'till', label: 'Till open', checked: true },
          { key: 'clean', label: 'Clean floor', checked: false },
        ],
      },
    })
    expect(checklist.statusCode).toBe(201)
    expect(checklist.json().status).toBe('partial')

    const labels = await app.inject({
      method: 'POST',
      url: '/api/ops/shelf-labels',
      payload: {
        labelType: 'shelf',
        items: [
          {
            productId: '11111111-1111-4111-8111-111111111111',
            name: 'Rice 5kg',
            unitPriceMinor: 45_000,
            currency: 'IRR',
            copies: 3,
          },
        ],
      },
    })
    expect(labels.statusCode).toBe(200)
    expect(labels.json().labels[0].copies).toBe(3)
  })
})
