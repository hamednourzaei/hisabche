// ============================================
// backend/src/services/table-service.service.ts
//
// V8 Wave 4 — restaurant / cafe floor, server side.
//
// A table session records OCCUPANCY and the KITCHEN STAGE. It never posts money
// and never changes stock: the shared sales-order flow owns the invoice (the
// same boundary `packages/local-engine/src/routes/table-service.ts` states for
// the device). Every write goes through the Postgres function in
// `docs/restaurant-tables-01-migration.sql`, because supabase-js has no
// transaction and "is the table free?" answered in Node is a race two waiters
// can win; the function locks the table row, and the partial unique index on
// open sessions is the last word.
// ============================================

import { supabase } from '../db'
import { ConflictError, DatabaseError, NotFoundError } from '../errors/database.error'
import { ValidationError } from '../errors/validation.error'
import type { TenancyContext } from './tenancy.service'

export interface RestaurantTableRow {
  id: string
  workspace_id: string
  name: string
  area: string | null
  seats: number
  is_active: boolean
  created_at: string
}

export interface TableSessionRow {
  id: string
  workspace_id: string
  table_id: string
  stage: 'seated' | 'ordered' | 'served'
  guest_count: number
  opened_at: string
  closed_at: string | null
}

export interface CreateTableInput {
  name: string
  area?: string | undefined
  seats: number
}

export interface OpenSessionInput {
  tableId: string
  guests: number
  idempotencyKey?: string | undefined
}

/** Codes the functions raise that a person can act on. */
const NOT_FOUND_CODES = ['TABLE_NOT_FOUND', 'TABLE_SESSION_NOT_FOUND']
const CONFLICT_CODES = ['TABLE_OCCUPIED', 'TABLE_NAME_TAKEN']

function codeOf(error: { message?: string }): string {
  return NOT_FOUND_CODES.concat(CONFLICT_CODES).find((code) => error.message?.includes(code)) ?? ''
}

/** The single place a refused table write becomes an HTTP-shaped error. */
function throwRpc(error: { message?: string; code?: string }, fallback: string): never {
  const code = codeOf(error)
  if (code && NOT_FOUND_CODES.includes(code)) throw new NotFoundError(code)
  if (code && CONFLICT_CODES.includes(code)) throw new ConflictError(code)
  if (error.message && /^TABLE_/.test(error.message)) throw new ValidationError(error.message)
  throw new DatabaseError(fallback, error as never)
}

export class TableServiceService {
  async listTables(ctx: TenancyContext): Promise<RestaurantTableRow[]> {
    const { data, error } = await supabase
      .from('restaurant_tables')
      .select('*')
      .eq('workspace_id', ctx.workspaceId)
      .is('deleted_at', null)
      .order('name', { ascending: true })
    if (error) throw new DatabaseError('Failed to read the tables', error)
    return (data ?? []) as RestaurantTableRow[]
  }

  async createTable(ctx: TenancyContext, input: CreateTableInput): Promise<RestaurantTableRow> {
    const { data, error } = await supabase.rpc('restaurant_table_create', {
      p_workspace: ctx.workspaceId,
      p_actor: ctx.userId,
      p_name: input.name,
      p_area: input.area ?? null,
      p_seats: input.seats,
    })
    if (error) throwRpc(error, 'Failed to create the table')
    const created = (data ?? {}) as Record<string, unknown>
    const { data: row, error: readError } = await supabase
      .from('restaurant_tables')
      .select('*')
      .eq('id', String(created.table_id))
      .eq('workspace_id', ctx.workspaceId)
      .maybeSingle()
    if (readError) throw new DatabaseError('Failed to read the created table', readError)
    if (!row) throw new NotFoundError(String(created.table_id))
    return row as RestaurantTableRow
  }

  /** Open sessions first: the floor screen asks «who is sitting where now». */
  async listSessions(ctx: TenancyContext): Promise<TableSessionRow[]> {
    const { data, error } = await supabase
      .from('table_sessions')
      .select('*')
      .eq('workspace_id', ctx.workspaceId)
      .order('opened_at', { ascending: false })
    if (error) throw new DatabaseError('Failed to read the table sessions', error)
    return (data ?? []) as TableSessionRow[]
  }

  async openSession(
    ctx: TenancyContext,
    input: OpenSessionInput,
  ): Promise<Record<string, unknown>> {
    const { data, error } = await supabase.rpc('table_session_open', {
      p_workspace: ctx.workspaceId,
      p_actor: ctx.userId,
      p_table_id: input.tableId,
      p_guests: input.guests,
      p_request_id: input.idempotencyKey ?? null,
    })
    if (error) throwRpc(error, 'Failed to seat the table')
    return (data ?? {}) as Record<string, unknown>
  }

  async advanceSession(
    ctx: TenancyContext,
    sessionId: string,
    stage: 'ordered' | 'served',
  ): Promise<Record<string, unknown>> {
    const { data, error } = await supabase.rpc('table_session_advance', {
      p_workspace: ctx.workspaceId,
      p_actor: ctx.userId,
      p_session_id: sessionId,
      p_stage: stage,
    })
    if (error) throwRpc(error, 'Failed to move the table session')
    return (data ?? {}) as Record<string, unknown>
  }

  async closeSession(ctx: TenancyContext, sessionId: string): Promise<Record<string, unknown>> {
    const { data, error } = await supabase.rpc('table_session_close', {
      p_workspace: ctx.workspaceId,
      p_actor: ctx.userId,
      p_session_id: sessionId,
    })
    if (error) throwRpc(error, 'Failed to close the table session')
    return (data ?? {}) as Record<string, unknown>
  }
}

export const tableService = new TableServiceService()
