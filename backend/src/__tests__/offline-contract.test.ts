// ============================================
// backend/src/__tests__/offline-contract.test.ts
//
// Every module's offline position is a DECISION, and this file is where it is
// written down and enforced.
//
// ---------------------------------------------------------------------------
// WHY "MAKE EVERYTHING OFFLINE" IS THE WRONG ANSWER
//
// Hisabche is offline-first, so the instinct is that every capability should
// sync. It should not, and the cases that should NOT are not oversights:
//
//   · A BUDGET is a limit an owner sets. Two devices editing it offline
//     produce two different ceilings, and merging them means picking whose
//     spending limit is real.
//   · A BANK STATEMENT is imported from a file the bank produced. Importing
//     offline on two devices and syncing both doubles every movement in the
//     account.
//   · An EXCHANGE RATE is reference data. The tax engine already settled this
//     shape: the rate is frozen onto the document when it is written, so the
//     document is correct offline without the rate table being writable.
//   · DEPRECIATION is derived from a schedule the server owns. A device that
//     could post it could post a month twice.
//
// A TIME ENTRY is the opposite case and is why the list is not empty: someone
// on a site with no signal writes down hours, and those hours are theirs to
// record. It syncs.
//
// ---------------------------------------------------------------------------
// WHAT THIS TEST IS FOR
//
// Without it, "we decided X should not sync" and "we forgot X" look identical
// in the code six months from now. Adding an entity to the protocol without
// coming here to say why fails the suite.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { syncEntitySchema } from '@hisabche/validation'

const ROOT = join(__dirname, '..', '..', '..')

const syncService = readFileSync(
  join(ROOT, 'backend', 'src', 'services', 'sync.service.ts'),
  'utf8',
)

/** What the protocol accepts today. */
const entities = syncEntitySchema.options as readonly string[]

/**
 * The decision, per capability. Changing an answer here is changing the
 * product, which is exactly the bar it should have to clear.
 */
const OFFLINE_POSITION: Record<string, { syncs: boolean; because: string }> = {
  invoice: { syncs: true, because: 'a sale happens whether or not there is signal' },
  customer: { syncs: true, because: 'a new buyer is recorded at the counter' },
  product: { syncs: true, because: 'stock is counted where the stock is' },
  transaction: { syncs: true, because: 'money moves in the shop, not in the datacentre' },
  time_entry: { syncs: true, because: 'hours are logged on site, with no signal' },

  budget: { syncs: false, because: 'a limit edited on two devices is two limits' },
  dimension: { syncs: false, because: 'configuration, set once by an owner' },
  bank_statement: {
    syncs: false,
    because: 'imported from a file; syncing two imports doubles the account',
  },
  fixed_asset: { syncs: false, because: 'depreciation is derived from a server-owned schedule' },

  // ─── The operational set (F2.3) ─────────────────────────────────────────
  //
  // These four travel DOWN and are read-only for a device (their allow-list is
  // `[]`): a shop prices a sale, picks the warehouse it leaves from and checks
  // what is on the shelf with no signal, and a device that could WRITE them
  // would be inventing stock. The old entry said an exchange rate «does not
  // sync»; it does now, as reference data the device reads and never writes.
  warehouse: {
    syncs: true,
    because: 'a sale names the warehouse it leaves from; the device must know it offline',
  },
  branch: { syncs: true, because: 'a sale names its branch; the device must know it offline' },
  product_stock: {
    syncs: true,
    because: 'on-hand per warehouse is what a sale checks before it is written',
  },
  exchange_rate: {
    syncs: true,
    because: 'read-only reference data, so another currency can be read offline',
  },

  // ─── Order deposits (P1, V53) ───────────────────────────────────────────
  //
  // A deposit is a LIABILITY to the customer. These three travel DOWN only (their write allow-list is
  // `[]`): a device learns that an advance exists, how much of it is left and what it was applied to, so the
  // next counter does not offer money the shop already took. Money itself is recorded through the dedicated
  // deposit routes (receipt, apply, refund), never by a generic sync write.
  order_deposits: {
    syncs: true,
    because: 'the next counter must know the customer already paid an advance',
  },
  order_deposit_applications: {
    syncs: true,
    because: 'what is left of an advance depends on what it was applied to',
  },
  order_deposit_refunds: {
    syncs: true,
    because: 'a refunded advance must stop being offered on every device',
  },

  // ─── V70.2: four tables the pull did not carry ──────────────────────────
  //
  // Same shape as the operational set: they travel DOWN only (their allow-list
  // is `[]`), because each write moves money, stock or credit. What the device
  // gains is the other counter's truth instead of its own stale copy.
  product_variants: {
    syncs: true,
    because: 'a variant priced at one counter must not sell at the old price at the next',
  },
  service_delivery_sessions: {
    syncs: true,
    because: 'a session another practitioner already delivered must not be booked again',
  },
  package_credit_ledger: {
    syncs: true,
    because: 'credits spent elsewhere must stop being offered as a balance',
  },
  repair_tickets: {
    syncs: true,
    because: 'a ticket opened on another shift is work this bench has to do',
  },
  appointment_participants: {
    syncs: true,
    because:
      'a teacher marks attendance in a group class with no network; the server invoices at sync',
  },
  appointments: {
    syncs: true,
    because:
      'a teacher opens the calendar with no network; a class booked on the phone must be on the desktop',
  },

  // ─── Sync entity coverage: the last five server-owned tables ─────────────
  // All are DOWN-ONLY (write allow-list is []): the device stores the server's
  // version so a reader sees the truth, not so it can invent stock or credit.
  cost_layer: {
    syncs: true,
    because: 'a layer consumed at another counter must not be valued twice here',
  },
  stock_batches: {
    syncs: true,
    because: 'a batch received elsewhere must be sellable by FEFO on every device',
  },
  stock_serials: {
    syncs: true,
    because: 'a serial already sold elsewhere must not be offered again',
  },
  inventory_settings: {
    syncs: true,
    because: 'the costing method must agree with the books when offline sale is costed',
  },
  account: {
    syncs: true,
    because: 'a posting must name the same chart of accounts as the server',
  },
}

describe('the offline contract', () => {
  it('every entity in the protocol has a recorded reason', () => {
    const undocumented = entities.filter((entity) => !OFFLINE_POSITION[entity])

    expect(
      undocumented,
      'these entities sync but nobody wrote down why — add them to OFFLINE_POSITION',
    ).toEqual([])
  })

  it('nothing marked "does not sync" is in the protocol', () => {
    const contradictions = Object.entries(OFFLINE_POSITION)
      .filter(([entity, position]) => !position.syncs && entities.includes(entity))
      .map(([entity]) => entity)

    expect(
      contradictions,
      'these are documented as deliberately offline-excluded, yet the protocol accepts them',
    ).toEqual([])
  })

  it('everything marked "syncs" is actually in the protocol', () => {
    const missing = Object.entries(OFFLINE_POSITION)
      .filter(([entity, position]) => position.syncs && !entities.includes(entity))
      .map(([entity]) => entity)

    expect(missing, 'documented as syncing, but the protocol would reject it').toEqual([])
  })

  it('every syncing entity has a table and a column allow-list', () => {
    // Two places have to agree. A protocol entry with no table is a 500; with
    // no allow-list it writes nothing.
    //
    // ⚠️ This also asserted a «retention policy» per entity in
    // packages/sync/src/gc.ts. That GC belonged to an engine no app ever ran:
    // the assertion proved a policy existed in code that never executed, so
    // it was a false assurance, not a guard. The engine was removed on
    // 27 Sep 2026; devices keep every mirrored row today, and the remedy for
    // a device grown too large is the rebuild in docs/SYNC_RUNBOOK.md.
    for (const entity of entities) {
      expect(syncService, `${entity} has no physical table`).toMatch(
        new RegExp(`${entity}:\\s*'\\w+'`),
      )
      expect(syncService, `${entity} has no writable column list`).toMatch(
        new RegExp(`${entity}:\\s*\\[`),
      )
    }
  })

  it('no allow-list lets a device write a field the server owns', () => {
    // Tenancy and versioning are the server's everywhere, without exception.
    // Accepting any of them from a client is how a row lands in someone else's
    // workspace.
    const alwaysServerOwned = ['workspace_id', 'user_id', 'version', 'created_at', 'finalized_at']

    const lists = syncService.match(/WRITABLE[\s\S]*?\n\}/)?.[0] ?? ''

    for (const field of alwaysServerOwned) {
      expect(lists, `a device may write \`${field}\`, which is the server's to set`).not.toMatch(
        new RegExp(`'${field}'`),
      )
    }
  })

  it('a device cannot un-bill hours it does not own', () => {
    // `invoice_id` is NOT server-owned everywhere, and the difference matters.
    //
    // On a TRANSACTION it is the device's own information: a payment taken at
    // the counter knows which invoice it settles, and refusing it would make
    // offline payments unattachable.
    //
    // On a TIME ENTRY it is the LOCK. Its presence is what says those hours
    // are already on a bill. A device that could send it could clear the lock
    // on hours somebody has been invoiced and paid for, or claim hours a
    // colleague already billed.
    const timeEntryList = /time_entry:\s*\[([\s\S]*?)\]/.exec(syncService)?.[1] ?? ''

    expect(timeEntryList, 'the time_entry allow-list was not found').not.toBe('')
    expect(
      timeEntryList,
      'a device may write `invoice_id` on a time entry — that is the billing lock',
    ).not.toMatch(/'invoice_id'/)
  })
})
