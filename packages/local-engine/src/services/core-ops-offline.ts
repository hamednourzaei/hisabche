import {
  allocateJointCost,
  buildShelfBarcodeLabels,
  evaluateColdStorageStatus,
  summarizeOperationalChecklist,
  type ColdStorageLogCreateInput,
  type JointCostAllocationInput,
  type OperationalChecklistCreateInput,
  type ShelfLabelBatchInput,
} from '@hisabche/validation'

export function createOfflineJointCostDraft(workspaceId: string, input: JointCostAllocationInput) {
  return {
    workspaceId,
    offlineOnly: true as const,
    allocation: allocateJointCost(input),
  }
}

export function createOfflineColdStorageLogDraft(
  workspaceId: string,
  input: ColdStorageLogCreateInput,
) {
  return {
    workspaceId,
    offlineOnly: true as const,
    status: evaluateColdStorageStatus({
      temperatureCelsius: input.temperatureCelsius,
      minTempCelsius: input.minTempCelsius,
      maxTempCelsius: input.maxTempCelsius,
      hygienePassed: input.hygienePassed,
    }),
    ...input,
  }
}

export function createOfflineOperationalChecklistDraft(
  workspaceId: string,
  input: OperationalChecklistCreateInput,
) {
  return {
    workspaceId,
    offlineOnly: true as const,
    summary: summarizeOperationalChecklist(input.items),
    ...input,
  }
}

export function buildOfflineShelfLabels(input: ShelfLabelBatchInput) {
  return buildShelfBarcodeLabels(input)
}
