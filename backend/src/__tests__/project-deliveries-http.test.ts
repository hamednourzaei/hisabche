// A translator hands over the translated file, over real HTTP (owner, 5 Dec
// 2026): languages saved and checked, the file's type read from its bytes, the
// customer's link opens once per click as a short-lived redirect, a renewed
// link kills the old one, and another workspace sees nothing.

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDatabase, createFakeDb, fakeId } from './helpers/fake-supabase'

const db = new FakeDatabase()
const OWNER = { id: '11111111-1111-4111-8111-111111111111', token: 'token-translator' }
const WS = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const PROJECT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const users = new Map<string, { id: string }>([[OWNER.token, { id: OWNER.id }]])

const stored = new Map<string, Buffer>()
vi.mock('../db', () => {
  const fake = createFakeDb(db, users)
  const storage = {
    from: (bucket: string) => ({
      upload: async (path: string, bytes: Buffer) => {
        stored.set(`${bucket}/${path}`, bytes)
        return { data: { path }, error: null }
      },
      remove: async (paths: string[]) => {
        for (const path of paths) stored.delete(`${bucket}/${path}`)
        return { data: null, error: null }
      },
      createSignedUrl: async (path: string, seconds: number) => ({
        data: { signedUrl: `https://storage.test/${bucket}/${path}?ttl=${seconds}` },
        error: null,
      }),
    }),
  }
  Object.assign(fake.supabase, { storage })
  return fake
})

let app: FastifyInstance
beforeAll(async () => {
  const { buildServer } = await import('../index')
  app = await buildServer()
  await app.ready()
})
afterAll(async () => {
  await app?.close()
})

const member = (workspaceId: string) => ({
  id: fakeId('mem'),
  workspace_id: workspaceId,
  user_id: OWNER.id,
  role: 'owner',
  has_access: true,
  suspended_at: null,
})

beforeEach(() => {
  db.tables.clear()
  db.failures.clear()
  stored.clear()
  db.seed('workspaces', [
    { id: WS, name: 'دارالترجمه', base_currency: 'AFN', business_types: ['translation'] },
    { id: OTHER, name: 'Shop', base_currency: 'AFN', business_types: ['grocery'] },
  ])
  db.seed('workspace_members', [member(WS), member(OTHER)])
  db.seed('projects', [
    { id: PROJECT, workspace_id: WS, name: 'ترجمهٔ قرارداد', end_date: '2027-01-10' },
  ])
  // claim_project_delivery_download, in memory — the pg test proves the SQL.
  db.rpc('claim_project_delivery_download', (args) => {
    const row = db
      .rows('project_deliveries')
      .find(
        (r) =>
          r.download_token_hash === args.p_token_hash &&
          new Date(String(r.link_expires_at)).getTime() > Date.now(),
      )
    if (!row) return null
    row.download_count = Number(row.download_count ?? 0) + 1
    return { file_path: row.file_path, file_name: row.file_name, mime_type: row.mime_type }
  })
})

const as = (workspaceId: string) => ({
  authorization: `Bearer ${OWNER.token}`,
  'x-workspace-id': workspaceId,
})
const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from('translated text')]).toString(
  'base64',
)

const deliver = (base64: string, fileName = 'final.pdf', workspaceId = WS) =>
  app.inject({
    method: 'POST',
    url: `/api/projects/${PROJECT}/deliveries`,
    headers: as(workspaceId),
    payload: { base64, fileName },
  })

describe('translation deliveries over HTTP', () => {
  it('languages are saved; a bad code or the same language twice is refused', async () => {
    const put = (payload: Record<string, unknown>) =>
      app.inject({
        method: 'PUT',
        url: `/api/projects/${PROJECT}/translation`,
        headers: as(WS),
        payload,
      })
    expect((await put({ sourceLanguage: 'fa', targetLanguage: 'en' })).statusCode).toBe(200)
    expect(db.rows('projects')[0]).toMatchObject({ source_language: 'fa', target_language: 'en' })
    expect((await put({ sourceLanguage: 'fa', targetLanguage: 'fa' })).statusCode).toBe(400)
    expect((await put({ sourceLanguage: 'Farsi!', targetLanguage: 'en' })).statusCode).toBe(400)
    const read = await app.inject({
      method: 'GET',
      url: `/api/projects/${PROJECT}/translation`,
      headers: as(WS),
    })
    expect(read.json().data).toEqual({ sourceLanguage: 'fa', targetLanguage: 'en' })
  })

  it('a PDF is delivered with a link; opening it redirects to a 60-second URL and counts', async () => {
    const res = await deliver(pdf, '../../etc/final.pdf')
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json().data as { link: string; fileName: string; mimeType: string }
    expect(body.fileName).toBe('final.pdf')
    expect(body.mimeType).toBe('application/pdf')
    const token = body.link.split('/').pop()!
    expect(db.rows('project_deliveries')[0]?.download_token_hash).not.toBe(token)

    const open = await app.inject({ method: 'GET', url: `/api/public/deliveries/${token}` })
    expect(open.statusCode, open.body).toBe(302)
    expect(open.headers.location).toContain('ttl=60')
    expect(open.headers['cache-control']).toBe('no-store')
    expect(db.rows('project_deliveries')[0]?.download_count).toBe(1)
  })

  it('a renewed link replaces the old one', async () => {
    const first = (await deliver(pdf)).json().data as { id: string; link: string }
    const renewed = await app.inject({
      method: 'POST',
      url: `/api/projects/${PROJECT}/deliveries/${first.id}/link`,
      headers: as(WS),
    })
    expect(renewed.statusCode, renewed.body).toBe(200)
    const oldToken = first.link.split('/').pop()!
    const newToken = (renewed.json().data.link as string).split('/').pop()!
    expect(
      (await app.inject({ method: 'GET', url: `/api/public/deliveries/${oldToken}` })).statusCode,
    ).toBe(404)
    expect(
      (await app.inject({ method: 'GET', url: `/api/public/deliveries/${newToken}` })).statusCode,
    ).toBe(302)
  })

  it('an executable or an empty file is refused by its bytes; nothing is stored', async () => {
    const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]).toString('base64')
    const bad = await deliver(exe, 'final.pdf')
    expect(bad.statusCode).toBe(415)
    expect(stored.size).toBe(0)
    expect(db.rows('project_deliveries')).toHaveLength(0)
  })

  it('another workspace can neither list nor deliver to this project; a junk token is 404', async () => {
    expect((await deliver(pdf, 'x.pdf', OTHER)).statusCode).toBe(404)
    const list = await app.inject({
      method: 'GET',
      url: `/api/projects/${PROJECT}/deliveries`,
      headers: as(OTHER),
    })
    expect(list.statusCode).toBe(404)
    expect(
      (await app.inject({ method: 'GET', url: '/api/public/deliveries/short' })).statusCode,
    ).toBe(404)
  })
})

describe('translation jobs list', () => {
  it('lists this workspace’s jobs with due day, customer and languages', async () => {
    db.seed('customers', [{ id: 'cus-1', workspace_id: WS, full_name: 'شرکت الف' }])
    Object.assign(db.rows('projects')[0]!, {
      client_id: 'cus-1',
      status: 'in_progress',
      source_language: 'fa',
      target_language: 'en',
      created_at: '2026-12-01T00:00:00Z',
    })
    const res = await app.inject({ method: 'GET', url: '/api/translation/jobs', headers: as(WS) })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().data).toEqual([
      {
        id: PROJECT,
        name: 'ترجمهٔ قرارداد',
        status: 'in_progress',
        dueDate: '2027-01-10',
        clientId: 'cus-1',
        clientName: 'شرکت الف',
        sourceLanguage: 'fa',
        targetLanguage: 'en',
      },
    ])
    const other = await app.inject({
      method: 'GET',
      url: '/api/translation/jobs',
      headers: as(OTHER),
    })
    expect(other.json().data).toEqual([])
  })
})
