import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const spies = vi.hoisted(() => ({
  createRoll: vi.fn(async () => ({})),
  cutRoll: vi.fn(async () => ({})),
  createTable: vi.fn(async () => ({})),
  createSession: vi.fn(async () => ({})),
  addColdLog: vi.fn(async () => ({ ok: true })),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('@hisabche/api', () => ({
  useMyCapabilities: () => ({
    isLoading: false,
    can: () => true,
  }),
  useRolls: () => ({ data: [{ id: 'roll-1', code: 'R-01', length_meters: 50 }], isLoading: false }),
  useRollsReport: () => ({ data: { totalRolls: 1 }, isLoading: false }),
  useRollDetail: () => ({ data: null }),
  useLocalRoll: () => ({ data: null }),
  useCreateRoll: () => ({ mutateAsync: spies.createRoll, isPending: false }),
  useRollAction: (action: string) => ({
    mutateAsync: action === 'cut' ? spies.cutRoll : vi.fn(async () => ({})),
    isPending: false,
  }),
  useTableServiceTables: () => ({ data: [{ id: 'tbl-1', name: 'Table 1' }], isLoading: false }),
  useTableServiceSessions: () => ({
    data: [{ id: 'ses-1', table_id: 'tbl-1', status: 'open' }],
    isLoading: false,
  }),
  useCreateTableServiceTable: () => ({ mutateAsync: spies.createTable, isPending: false }),
  useCreateTableServiceSession: () => ({ mutateAsync: spies.createSession, isPending: false }),
  useUpdateTableServiceSession: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useDeleteTableServiceSession: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useCrossSellPairs: () => ({ data: [] }),
  useColdStorageLogs: () => ({ data: [] }),
  useOperationalChecklists: () => ({ data: [] }),
  useAllocateJointCost: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useCreateColdStorageLog: () => ({ mutateAsync: spies.addColdLog, isPending: false }),
  useCreateOperationalChecklist: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useGenerateShelfLabels: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaCustomsLandedCost: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaSspAllocate: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaDropshipRoute: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaTransferPrice: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaUtilityValidate: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaCarbonScope: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaMinorityInterest: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
  useOmegaAllergensPropagate: () => ({ mutateAsync: vi.fn(async () => ({})), isPending: false }),
}))

import { RollsContainer } from '../components/ui/unwired/rolls-container'
import { TableServiceContainer } from '../components/ui/unwired/table-service-container'
import { AdvancedEnginesHubContainer } from '../components/ui/unwired/advanced-engines-hub'

describe('Unwired domain containers (C2/C3)', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders RollsContainer without raw <pre> and invokes cutRoll with typed meters', () => {
    const { container } = render(<RollsContainer />)
    expect(container.querySelector('pre')).toBeNull()
    fireEvent.click(screen.getByText('rolls.cut'))
    expect(spies.cutRoll).toHaveBeenCalledWith({ id: 'roll-1', meters: 1 })
  })

  it('renders TableServiceContainer with open session and transfer controls', () => {
    render(<TableServiceContainer />)
    expect(screen.getByText('Table 1')).toBeTruthy()
    fireEvent.click(screen.getByText('tableService.openSession'))
    expect(spies.createSession).toHaveBeenCalledWith({ tableId: 'tbl-1', guests: 2 })
  })

  it('blocks invalid typed input in AdvancedEnginesHubContainer instead of sending {}', () => {
    const { container } = render(<AdvancedEnginesHubContainer />)
    expect(container.querySelector('pre')).toBeNull()
    const runButtons = screen.getAllByText('common.run')
    fireEvent.click(runButtons[0]!)
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0)
    expect(spies.addColdLog).not.toHaveBeenCalled()
  })
})
