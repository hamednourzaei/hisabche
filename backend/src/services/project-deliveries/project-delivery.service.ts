// ============================================
// backend/src/services/project-deliveries/project-delivery.service.ts
//
// A translator hands the translated file over (owner, 5 Dec 2026).
// ONE project core: a translation is a project with two languages
// (docs/translation-projects-01-migration.sql); its files are deliveries.
//
// ⚠️ THE TYPE COMES FROM THE BYTES (sniffDeliveryType): PDF, an Office/ODF
// document (a ZIP), RTF or plain UTF-8 text. Never from the name or a claimed
// MIME type. The name is kept only to show and to name the download.
//
// ⚠️ THE BUCKET IS PRIVATE. The customer's link carries a random token; only
// its SHA-256 is stored. Opening the link counts the download in one SQL
// statement and answers a signed URL that lives 60 seconds. The raw token is
// shown once, when the link is made; «new link» replaces it.
//
// Order of work, so a failure never leaves a row pointing at nothing:
//   upload → insert (refused? remove the orphan object)
// ============================================

import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

import { supabase } from '../../db'
import { BaseError } from '../../errors/base.error'
import { DatabaseError, NotFoundError } from '../../errors/database.error'
import type { TenancyContext } from '../tenancy.service'

export const DELIVERY_BUCKET = 'project-deliveries'
export const DELIVERY_MAX_BYTES = 5 * 1024 * 1024
export const DELIVERY_LINK_DAYS = 30
const SIGNED_URL_SECONDS = 60

export class DeliveryError extends BaseError {
  constructor(code: string, statusCode: number) {
    super(code, statusCode)
    this.name = 'DeliveryError'
  }
}

const MIGRATION = 'TRANSLATION_MIGRATION_REQUIRED: run docs/translation-projects-01-migration.sql'

function isMissingSchema(error: { code?: string; message?: string } | null): boolean {
  if (error === null) return false
  return (
    ['42P01', 'PGRST205', '42703', 'PGRST204', 'PGRST202', '42883'].includes(error.code ?? '') &&
    /project_deliveries|source_language|target_language|claim_project_delivery_download/.test(
      error.message ?? '',
    )
  )
}

/** The file's real type, from its first bytes; null = not a document we take. */
export function sniffDeliveryType(bytes: Buffer): { mime: string; ext: string } | null {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('latin1') === '%PDF-') {
    return { mime: 'application/pdf', ext: 'pdf' }
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  ) {
    // docx / xlsx / pptx / odt are ZIP containers; the download keeps the name's extension.
    return { mime: 'application/zip', ext: 'zip' }
  }
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('latin1') === '{\\rtf') {
    return { mime: 'application/rtf', ext: 'rtf' }
  }
  // Plain text: valid UTF-8 with no NUL byte.
  if (!bytes.includes(0)) {
    const text = bytes.toString('utf8')
    if (Buffer.from(text, 'utf8').equals(bytes))
      return { mime: 'text/plain; charset=utf-8', ext: 'txt' }
  }
  return null
}

/** A display name: no path, no control characters, at most 200 characters. */
export function cleanFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? ''
  const cleaned = Array.from(base)
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127)
    .join('')
    .trim()
    .slice(0, 200)
  return cleaned.length > 0 ? cleaned : 'file'
}

export function hashDeliveryToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex')
}

export interface ProjectDelivery {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
  note: string | null
  linkExpiresAt: string
  downloadCount: number
  lastDownloadedAt: string | null
  createdAt: string
}

const COLUMNS =
  'id, file_name, mime_type, size_bytes, note, link_expires_at, download_count, last_downloaded_at, created_at'

function toDelivery(row: Record<string, unknown>): ProjectDelivery {
  return {
    id: String(row.id),
    fileName: String(row.file_name),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    note: (row.note as string | null) ?? null,
    linkExpiresAt: String(row.link_expires_at),
    downloadCount: Number(row.download_count ?? 0),
    lastDownloadedAt: (row.last_downloaded_at as string | null) ?? null,
    createdAt: String(row.created_at),
  }
}

function newToken(): { raw: string; hash: string; expiresAt: string } {
  const raw = randomBytes(24).toString('base64url')
  const expiresAt = new Date(Date.now() + DELIVERY_LINK_DAYS * 24 * 60 * 60 * 1000).toISOString()
  return { raw, hash: hashDeliveryToken(raw), expiresAt }
}

export interface TranslationJob {
  id: string
  name: string
  status: string
  dueDate: string | null
  clientId: string | null
  clientName: string | null
  sourceLanguage: string | null
  targetLanguage: string | null
}

export class ProjectDeliveryService {
  constructor(private readonly db: SupabaseClient = supabase) {}

  private async assertProject(workspaceId: string, projectId: string) {
    const { data, error } = await this.db
      .from('projects')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('id', projectId)
      .maybeSingle()
    if (error) throw new DatabaseError('Failed to read the project', error)
    if (!data) throw new NotFoundError('Project')
  }

  /**
   * A translator's open and recent jobs: due day, customer, languages. Before
   * the migration the languages read null (the read falls back to old columns).
   */
  async listJobs(workspaceId: string): Promise<TranslationJob[]> {
    const base = 'id, name, status, end_date, client_id, created_at'
    let rows: Array<Record<string, unknown>>
    const withLanguages = await this.db
      .from('projects')
      .select(base + ', source_language, target_language')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (withLanguages.error) {
      if (!isMissingSchema(withLanguages.error)) {
        throw new DatabaseError('Failed to read the jobs', withLanguages.error)
      }
      const plain = await this.db
        .from('projects')
        .select(base)
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })
        .limit(200)
      if (plain.error) throw new DatabaseError('Failed to read the jobs', plain.error)
      rows = (plain.data ?? []) as Array<Record<string, unknown>>
    } else {
      rows = (withLanguages.data ?? []) as unknown as Array<Record<string, unknown>>
    }
    const clientIds = [
      ...new Set(
        rows.map((row) => row.client_id).filter((id): id is string => typeof id === 'string'),
      ),
    ]
    const names = new Map<string, string>()
    if (clientIds.length > 0) {
      const { data, error } = await this.db
        .from('customers')
        .select('id, full_name')
        .eq('workspace_id', workspaceId)
        .in('id', clientIds)
      if (error) throw new DatabaseError('Failed to read the customers', error)
      for (const row of (data ?? []) as Array<{ id: string; full_name: string | null }>) {
        names.set(row.id, row.full_name ?? '')
      }
    }
    return rows.map((row) => ({
      id: String(row.id),
      name: String(row.name ?? ''),
      status: String(row.status ?? 'planning'),
      dueDate: (row.end_date as string | null) ?? null,
      clientId: (row.client_id as string | null) ?? null,
      clientName: typeof row.client_id === 'string' ? (names.get(row.client_id) ?? null) : null,
      sourceLanguage: (row.source_language as string | null | undefined) ?? null,
      targetLanguage: (row.target_language as string | null | undefined) ?? null,
    }))
  }

  /** The project's two languages; null before the migration or when unset. */
  async languagesOf(workspaceId: string, projectId: string) {
    const { data, error } = await this.db
      .from('projects')
      .select('id, source_language, target_language')
      .eq('workspace_id', workspaceId)
      .eq('id', projectId)
      .maybeSingle()
    if (error) {
      if (isMissingSchema(error)) return { sourceLanguage: null, targetLanguage: null }
      throw new DatabaseError('Failed to read the project', error)
    }
    if (!data) throw new NotFoundError('Project')
    const row = data as { source_language?: string | null; target_language?: string | null }
    return {
      sourceLanguage: row.source_language ?? null,
      targetLanguage: row.target_language ?? null,
    }
  }

  async setLanguages(
    workspaceId: string,
    projectId: string,
    input: { sourceLanguage: string | null; targetLanguage: string | null },
  ) {
    const { data, error } = await this.db
      .from('projects')
      .update({ source_language: input.sourceLanguage, target_language: input.targetLanguage })
      .eq('workspace_id', workspaceId)
      .eq('id', projectId)
      .select('id, source_language, target_language')
    if (error) {
      if (isMissingSchema(error)) throw new DeliveryError(MIGRATION, 409)
      throw new DatabaseError('Failed to save the languages', error)
    }
    if (!data || data.length === 0) throw new NotFoundError('Project')
    return input
  }

  async list(workspaceId: string, projectId: string): Promise<ProjectDelivery[]> {
    await this.assertProject(workspaceId, projectId)
    const { data, error } = await this.db
      .from('project_deliveries')
      .select(COLUMNS)
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
    if (error) {
      if (isMissingSchema(error)) throw new DeliveryError(MIGRATION, 409)
      throw new DatabaseError('Failed to read the deliveries', error)
    }
    return (data ?? []).map((row) => toDelivery(row as Record<string, unknown>))
  }

  /** Store the file and make the customer's link. The raw token is answered once. */
  async add(
    ctx: TenancyContext,
    projectId: string,
    input: { base64: string; fileName: string; note?: string | undefined },
  ): Promise<{ delivery: ProjectDelivery; token: string }> {
    await this.assertProject(ctx.workspaceId, projectId)
    const bytes = Buffer.from(input.base64, 'base64')
    if (bytes.length === 0) throw new DeliveryError('DELIVERY_FILE_EMPTY', 400)
    if (bytes.length > DELIVERY_MAX_BYTES) throw new DeliveryError('DELIVERY_FILE_TOO_LARGE', 413)
    const type = sniffDeliveryType(bytes)
    if (!type) throw new DeliveryError('DELIVERY_FILE_TYPE', 415)

    const path = `${ctx.workspaceId}/${randomUUID()}.${type.ext}`
    const upload = await this.db.storage.from(DELIVERY_BUCKET).upload(path, bytes, {
      contentType: type.mime,
      upsert: false,
    })
    if (upload.error) {
      if (/bucket not found/i.test(upload.error.message)) {
        throw new DeliveryError('DELIVERY_STORAGE_NOT_CONFIGURED', 503)
      }
      throw new DatabaseError('Failed to store the file', upload.error)
    }

    const token = newToken()
    const { data, error } = await this.db
      .from('project_deliveries')
      .insert({
        workspace_id: ctx.workspaceId,
        project_id: projectId,
        file_path: path,
        file_name: cleanFileName(input.fileName),
        mime_type: type.mime,
        size_bytes: bytes.length,
        note: input.note && input.note.trim().length > 0 ? input.note.trim() : null,
        download_token_hash: token.hash,
        link_expires_at: token.expiresAt,
        created_by: ctx.userId,
      })
      .select(COLUMNS)
      .single()
    if (error) {
      // No row: the object is an orphan — storage cleanup, never shown.
      await this.db.storage.from(DELIVERY_BUCKET).remove([path])
      if (isMissingSchema(error)) throw new DeliveryError(MIGRATION, 409)
      throw new DatabaseError('Failed to record the delivery', error)
    }
    return { delivery: toDelivery(data as Record<string, unknown>), token: token.raw }
  }

  /** A fresh link for a delivery; the old one stops working. */
  async renewLink(workspaceId: string, projectId: string, deliveryId: string) {
    const token = newToken()
    const { data, error } = await this.db
      .from('project_deliveries')
      .update({ download_token_hash: token.hash, link_expires_at: token.expiresAt })
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .eq('id', deliveryId)
      .select(COLUMNS)
    if (error) {
      if (isMissingSchema(error)) throw new DeliveryError(MIGRATION, 409)
      throw new DatabaseError('Failed to renew the link', error)
    }
    const row = (data ?? [])[0] as Record<string, unknown> | undefined
    if (!row) throw new NotFoundError('Delivery')
    return { delivery: toDelivery(row), token: token.raw }
  }

  /**
   * The customer opens the link: count it and sign a 60-second URL. Unknown and
   * expired links read the same — nothing tells a guesser which one it was.
   */
  async openLink(rawToken: string): Promise<string> {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(rawToken))
      throw new DeliveryError('DELIVERY_LINK_INVALID', 404)
    const { data, error } = await this.db.rpc('claim_project_delivery_download', {
      p_token_hash: hashDeliveryToken(rawToken),
    })
    if (error) {
      if (isMissingSchema(error)) throw new DeliveryError('DELIVERY_LINK_INVALID', 404)
      throw new DatabaseError('Failed to open the link', error)
    }
    const found = data as { file_path: string; file_name: string } | null
    if (!found) throw new DeliveryError('DELIVERY_LINK_INVALID', 404)
    const signed = await this.db.storage
      .from(DELIVERY_BUCKET)
      .createSignedUrl(found.file_path, SIGNED_URL_SECONDS, { download: found.file_name })
    if (signed.error || !signed.data?.signedUrl) {
      throw new DatabaseError('Failed to sign the download', signed.error ?? undefined)
    }
    return signed.data.signedUrl
  }
}
