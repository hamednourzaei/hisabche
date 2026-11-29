// ============================================
// backend/src/services/workspace/restore-preview.ts
//
// Dry-run backup archive validation & cross-tenant integrity verification.
// Executed outside route handlers so payload parsing and cross-tenant checks
// run in the workspace domain layer against the caller's verified workspaceId.
// ============================================

import { createHash } from 'node:crypto'
import { z } from 'zod'
import { supabase } from '../../db'
import { isKnownCurrencyCode, safeCurrencyDigits } from '../../utils/money-units'
import { BACKUP_TABLE_NAMES } from './backup.service'

const restorePreviewPayloadSchema = z.object({
  meta: z.object({
    workspaceId: z.string().uuid(),
    schemaVersion: z.string().min(1),
    truncatedTables: z.array(z.string()).default([]),
    checksumSha256: z.string().trim().min(16).max(128).optional(),
  }),
  data: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
})

const SUPPORTED_SCHEMA_VERSIONS = new Set(['1', '1.0'])
const TIMESTAMP_FIELDS = ['created_at', 'updated_at', 'date', 'due_date', 'entry_date']
const MONEY_FIELDS = [
  'total',
  'amount',
  'paid_amount',
  'buy_price',
  'sell_price',
  'balance',
  'debit',
  'credit',
]
const MINOR_MONEY_FIELDS = ['amount_minor', 'original_budget_minor', 'delta_minor']
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const FK_CHECKS: ReadonlyArray<{
  table: string
  field: string
  targetTable: string
}> = [
  { table: 'invoice_items', field: 'invoice_id', targetTable: 'invoices' },
  { table: 'payment_allocations', field: 'invoice_id', targetTable: 'invoices' },
  { table: 'payment_allocations', field: 'payment_id', targetTable: 'payments' },
  { table: 'journal_lines', field: 'journal_id', targetTable: 'journal_entries' },
]

export async function previewWorkspaceRestore(params: {
  expectedWorkspaceId: string
  payload: unknown
}) {
  const { expectedWorkspaceId, payload } = params
  const archive = restorePreviewPayloadSchema.parse(payload)

  const errors: string[] = []
  const workspaceMatch = archive.meta.workspaceId === expectedWorkspaceId
  if (!workspaceMatch) errors.push('WORKSPACE_ID_MISMATCH')
  if (!SUPPORTED_SCHEMA_VERSIONS.has(archive.meta.schemaVersion)) {
    errors.push('UNSUPPORTED_SCHEMA_VERSION')
  }
  if (archive.meta.checksumSha256) {
    const computedChecksum = createHash('sha256').update(JSON.stringify(archive.data)).digest('hex')
    if (computedChecksum !== archive.meta.checksumSha256) {
      errors.push('CHECKSUM_MISMATCH')
    }
  }

  const unknownTables: string[] = []
  const duplicateIds: Array<{ table: string; id: string }> = []
  const missingIdTables: string[] = []
  const crossTenantRows: Array<{ table: string; id: string; workspaceId: string }> = []
  const malformedTimestamps: Array<{ table: string; id: string; field: string }> = []
  const invalidCurrencies: Array<{ table: string; id: string; currency: string }> = []
  const invalidMoneyRows: Array<{ table: string; id: string; field: string }> = []
  const brokenForeignKeys: Array<{
    table: string
    id: string
    field: string
    targetTable: string
    targetId: string
  }> = []
  const existingConflicts: Array<{ table: string; id: string }> = []
  const tableCounts: Record<string, number> = {}
  const idsByTable = new Map<string, Set<string>>()

  let totalInputRows = 0
  const rejectedRowKeys = new Set<string>()
  const rowKeysByTableId = new Map<string, Map<string, string[]>>()
  const invalidIds: Array<{ table: string; id: string }> = []

  for (const [tableName, rows] of Object.entries(archive.data)) {
    tableCounts[tableName] = rows.length
    totalInputRows += rows.length
    if (!BACKUP_TABLE_NAMES.has(tableName)) {
      unknownTables.push(tableName)
      for (let idx = 0; idx < rows.length; idx++) {
        rejectedRowKeys.add(`${tableName}:${idx}`)
      }
      continue
    }
    const seenIds = new Set<string>()
    idsByTable.set(tableName, seenIds)
    const tableRowMap = new Map<string, string[]>()
    rowKeysByTableId.set(tableName, tableRowMap)

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx]
      const rowKey = `${tableName}:${idx}`
      if (!row) {
        if (!missingIdTables.includes(tableName)) missingIdTables.push(tableName)
        rejectedRowKeys.add(rowKey)
        continue
      }
      const rawId = row.id
      if (typeof rawId !== 'string' || !rawId.trim()) {
        if (!missingIdTables.includes(tableName)) missingIdTables.push(tableName)
        rejectedRowKeys.add(rowKey)
        continue
      }
      const cleanId = rawId.trim()
      if (!UUID_RE.test(cleanId)) {
        invalidIds.push({ table: tableName, id: cleanId })
        rejectedRowKeys.add(rowKey)
        continue
      }

      if (seenIds.has(cleanId)) {
        duplicateIds.push({ table: tableName, id: cleanId })
        rejectedRowKeys.add(rowKey)
      } else {
        seenIds.add(cleanId)
      }
      const existingKeys = tableRowMap.get(cleanId) ?? []
      existingKeys.push(rowKey)
      tableRowMap.set(cleanId, existingKeys)

      if (
        typeof row.workspace_id !== 'string' ||
        row.workspace_id.trim() === '' ||
        row.workspace_id !== expectedWorkspaceId
      ) {
        crossTenantRows.push({
          table: tableName,
          id: cleanId,
          workspaceId: typeof row.workspace_id === 'string' ? row.workspace_id : 'MISSING',
        })
        rejectedRowKeys.add(rowKey)
      }
      for (const tsField of TIMESTAMP_FIELDS) {
        const val = row[tsField]
        if (val !== null && val !== undefined && val !== '') {
          if (typeof val !== 'string' || !Number.isFinite(Date.parse(val))) {
            malformedTimestamps.push({ table: tableName, id: cleanId, field: tsField })
            rejectedRowKeys.add(rowKey)
          }
        }
      }
      let rowDigits = 2
      if (row.currency !== null && row.currency !== undefined && row.currency !== '') {
        const cur = String(row.currency).trim().toUpperCase()
        if (!isKnownCurrencyCode(cur)) {
          invalidCurrencies.push({
            table: tableName,
            id: cleanId,
            currency: String(row.currency),
          })
          rejectedRowKeys.add(rowKey)
        } else {
          rowDigits = safeCurrencyDigits(cur)
        }
      }
      const scaleFactor = Math.pow(10, rowDigits)
      for (const mField of MONEY_FIELDS) {
        const val = row[mField]
        if (val !== null && val !== undefined && val !== '') {
          const numVal = Number(val)
          if (
            !Number.isFinite(numVal) ||
            Math.abs(numVal * scaleFactor - Math.round(numVal * scaleFactor)) > 1e-4
          ) {
            invalidMoneyRows.push({ table: tableName, id: cleanId, field: mField })
            rejectedRowKeys.add(rowKey)
          }
        }
      }
      for (const minorField of MINOR_MONEY_FIELDS) {
        const val = row[minorField]
        if (val !== null && val !== undefined && val !== '') {
          if (typeof val !== 'number' || !Number.isInteger(val) || !Number.isSafeInteger(val)) {
            invalidMoneyRows.push({ table: tableName, id: cleanId, field: minorField })
            rejectedRowKeys.add(rowKey)
          }
        }
      }
    }
  }

  let validationQueryFailed = false
  const failedTargetTables = new Set<string>()
  const missingRefIdsByTarget = new Map<string, Set<string>>()
  const unresolvedFkCandidates: Array<{
    table: string
    id: string
    field: string
    targetTable: string
    targetId: string
    rowKey: string
  }> = []

  for (const fk of FK_CHECKS) {
    const rows = archive.data[fk.table]
    if (!Array.isArray(rows)) continue
    const targetIds = idsByTable.get(fk.targetTable)
    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx]
      const refVal = row?.[fk.field]
      if (typeof refVal !== 'string' || !refVal.trim()) continue
      const cleanRef = refVal.trim()
      if (targetIds?.has(cleanRef)) continue
      const rowKey = `${fk.table}:${idx}`
      if (!UUID_RE.test(cleanRef)) {
        brokenForeignKeys.push({
          table: fk.table,
          id: String(row?.id ?? 'unknown'),
          field: fk.field,
          targetTable: fk.targetTable,
          targetId: cleanRef,
        })
        rejectedRowKeys.add(rowKey)
        continue
      }
      unresolvedFkCandidates.push({
        table: fk.table,
        id: String(row?.id ?? 'unknown'),
        field: fk.field,
        targetTable: fk.targetTable,
        targetId: cleanRef,
        rowKey,
      })
      let set = missingRefIdsByTarget.get(fk.targetTable)
      if (!set) {
        set = new Set<string>()
        missingRefIdsByTarget.set(fk.targetTable, set)
      }
      set.add(cleanRef)
    }
  }

  const existingTargetIdsByTable = new Map<string, Set<string>>()
  for (const [targetTable, refSet] of missingRefIdsByTarget.entries()) {
    const found = new Set<string>()
    existingTargetIdsByTable.set(targetTable, found)
    const refs = [...refSet]
    for (let i = 0; i < refs.length; i += 200) {
      const chunk = refs.slice(i, i + 200)
      const { data: parentRows, error: parentErr } = await supabase
        .from(targetTable)
        .select('id')
        .eq('workspace_id', expectedWorkspaceId)
        .in('id', chunk)
      if (parentErr) {
        validationQueryFailed = true
        failedTargetTables.add(targetTable)
        break
      }
      if (Array.isArray(parentRows)) {
        for (const p of parentRows as Array<{ id?: unknown }>) {
          if (typeof p.id === 'string') found.add(p.id)
        }
      }
    }
  }
  for (const cand of unresolvedFkCandidates) {
    if (failedTargetTables.has(cand.targetTable)) continue
    if (!existingTargetIdsByTable.get(cand.targetTable)?.has(cand.targetId)) {
      brokenForeignKeys.push({
        table: cand.table,
        id: cand.id,
        field: cand.field,
        targetTable: cand.targetTable,
        targetId: cand.targetId,
      })
      rejectedRowKeys.add(cand.rowKey)
    }
  }

  const skippedRowKeys = new Set<string>()
  for (const [tableName, idSet] of idsByTable.entries()) {
    if (idSet.size === 0) continue
    const tableRowMap = rowKeysByTableId.get(tableName)
    const allIds = [...idSet]
    for (let i = 0; i < allIds.length; i += 200) {
      const idList = allIds.slice(i, i + 200)
      const { data: existingRows, error: exErr } = await supabase
        .from(tableName)
        .select('id')
        .eq('workspace_id', expectedWorkspaceId)
        .in('id', idList)
      if (exErr) {
        validationQueryFailed = true
        break
      }
      if (Array.isArray(existingRows)) {
        for (const ex of existingRows as Array<{ id?: unknown }>) {
          if (typeof ex.id === 'string' && idSet.has(ex.id)) {
            existingConflicts.push({ table: tableName, id: ex.id })
            for (const rk of tableRowMap?.get(ex.id) ?? []) {
              if (!rejectedRowKeys.has(rk)) {
                skippedRowKeys.add(rk)
              }
            }
          }
        }
      }
    }
  }

  if (validationQueryFailed) errors.push('DATABASE_VALIDATION_QUERY_FAILED')
  if (unknownTables.length > 0) errors.push('UNKNOWN_BACKUP_TABLES')
  if (duplicateIds.length > 0) errors.push('DUPLICATE_ROW_IDS')
  if (missingIdTables.length > 0) errors.push('MISSING_ROW_ID')
  if (invalidIds.length > 0) errors.push('INVALID_ROW_UUID')
  if (crossTenantRows.length > 0) errors.push('CROSS_TENANT_ROW_DETECTED')
  if (malformedTimestamps.length > 0) errors.push('MALFORMED_TIMESTAMP')
  if (invalidCurrencies.length > 0) errors.push('INVALID_CURRENCY_CODE')
  if (invalidMoneyRows.length > 0) errors.push('INVALID_MONETARY_VALUE')
  if (brokenForeignKeys.length > 0) errors.push('BROKEN_FOREIGN_KEY')

  const rejectedRows = rejectedRowKeys.size
  const wouldSkip = skippedRowKeys.size
  const wouldCreate = Math.max(0, totalInputRows - wouldSkip - rejectedRows)
  const wouldUpdate = 0

  return {
    dryRunOnly: true,
    restoreExecutionSupported: false,
    recoveryScope: 'export_and_dry_run_preview_only',
    valid: errors.length === 0,
    workspaceMatch,
    schemaVersion: archive.meta.schemaVersion,
    truncatedInSource: archive.meta.truncatedTables,
    unknownTables,
    duplicateIds,
    missingIdTables,
    invalidIds,
    crossTenantRows,
    malformedTimestamps,
    invalidCurrencies,
    invalidMoneyRows,
    brokenForeignKeys,
    missingDependencyCount: brokenForeignKeys.length,
    existingConflicts,
    totalInputRows,
    wouldCreate,
    wouldUpdate,
    wouldSkip,
    rejectedRows,
    errors,
    tableCounts,
  }
}
