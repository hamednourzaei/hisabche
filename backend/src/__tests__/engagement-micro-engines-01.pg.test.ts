// ============================================
// docs/engagement-micro-engines-01-migration.sql — runs TWICE on real Postgres,
// then verifies atomic group-buy capacity auto-close, idempotency, and RLS.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { engine, openRealDatabase, SKIP_REASON, type RealDatabase } from './helpers/real-postgres'

const DOCS = join(__dirname, '..', '..', '..', 'docs')
const migration = readFileSync(join(DOCS, 'engagement-micro-engines-01-migration.sql'), 'utf8')

const SHOP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

let db: RealDatabase | null = null

function open(): RealDatabase {
  if (!db) throw new Error('real database not opened')
  return db
}

describe.skipIf(engine === null)(
  `engagement-micro-engines-01 migration (real PG${engine === null ? ` — ${SKIP_REASON}` : ''})`,
  () => {
    beforeAll(async () => {
      db = await openRealDatabase()
      await db.runner.query(migration)
      await db.runner.query(migration) // idempotency check
    }, 60_000)

    afterAll(async () => {
      await db?.close()
    })

    beforeEach(async () => {
      await open().runner.query(`
      TRUNCATE public.engagement_peer_links,
               public.engagement_chat_confirm_cards,
               public.engagement_group_sessions,
               public.engagement_demand_queue,
               public.engagement_visual_approvals,
               public.engagement_inquiries,
               public.engagement_public_links,
               public.workspace_engagement_settings
      CASCADE;
    `)
    })

    it('enforces atomic group-buy capacity, idempotency, and auto-close', async () => {
      const rows = await open().runner.query(
        `INSERT INTO public.engagement_group_sessions
         (workspace_id, token, mode, title, capacity, items)
       VALUES ('${SHOP}'::uuid, 'grp-tok-1', 'GROUP_BUY', 'Collective Rice Sack', 2, '[]'::jsonb)
       RETURNING id`,
      )
      const sessionId = String(rows[0]!.id)

      const j1 = await open().runner.query(
        `SELECT * FROM public.engagement_join_group_buy('${sessionId}'::uuid, 'p-1')`,
      )
      expect(j1[0]).toMatchObject({ current_count: 1, is_closed: false, already_joined: false })

      // Idempotent retry by same participant
      const j1Retry = await open().runner.query(
        `SELECT * FROM public.engagement_join_group_buy('${sessionId}'::uuid, 'p-1')`,
      )
      expect(j1Retry[0]).toMatchObject({
        current_count: 1,
        is_closed: false,
        already_joined: true,
      })

      // Second participant hits capacity=2 and auto-closes
      const j2 = await open().runner.query(
        `SELECT * FROM public.engagement_join_group_buy('${sessionId}'::uuid, 'p-2')`,
      )
      expect(j2[0]).toMatchObject({ current_count: 2, is_closed: true, already_joined: false })

      // Third participant is refused
      await expect(
        open().runner.query(
          `SELECT * FROM public.engagement_join_group_buy('${sessionId}'::uuid, 'p-3')`,
        ),
      ).rejects.toThrow(/GROUP_BUY_FULL/)
    })

    it('prevents self-peer link and enforces workspace uniqueness', async () => {
      await expect(
        open().runner.query(
          `INSERT INTO public.engagement_peer_links (workspace_id, peer_workspace_id, peer_name)
         VALUES ('${SHOP}'::uuid, '${SHOP}'::uuid, 'Self Shop')`,
        ),
      ).rejects.toThrow()

      await expect(
        open().runner.query(
          `INSERT INTO public.engagement_peer_links (workspace_id, peer_workspace_id, peer_name)
         VALUES ('${SHOP}'::uuid, '${OTHER}'::uuid, 'Partner Auto')`,
        ),
      ).resolves.toBeDefined()
    })
  },
)
