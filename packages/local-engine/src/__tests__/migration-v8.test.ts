// ============================================
// v7 → v8 on a real SQLite file.
//
// The migration runs on a machine nobody can reach, so it is exercised twice
// here: once on a synthetic v7 and once on a COPY of the installed desktop
// database, which is the file that actually has data in it.
// ============================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'

import { LOCAL_MIGRATIONS, isAlreadyApplied } from '../../../app-bridge/src/local-migrations'

const CREATED: string[] = []

function scratch(name: string): string {
  const file = path.join(os.tmpdir(), `hisabche-${name}-${Date.now()}-${Math.random()}.db`)
  CREATED.push(file)
  return file
}

function applyFrom(db: DatabaseSync, from: number): void {
  for (const migration of LOCAL_MIGRATIONS.filter((m) => m.to > from)) {
    for (const statement of migration.statements) {
      try {
        db.exec(statement)
      } catch (error) {
        if (!isAlreadyApplied(error)) throw error
      }
    }
  }
  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '8')").run()
}

function v7Synthetic(): DatabaseSync {
  const db = new DatabaseSync(scratch('v7'))
  db.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE local_workspace (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      base_currency TEXT NOT NULL,
      time_zone TEXT NOT NULL DEFAULT 'Asia/Kabul',
      logo_url TEXT,
      stamp_url TEXT,
      signature_url TEXT,
      created_at TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE product (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL DEFAULT '', name TEXT);
    CREATE TABLE invoice (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL DEFAULT '');
    CREATE TABLE inventory_movement (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL DEFAULT '', product_id TEXT NOT NULL DEFAULT '', type TEXT NOT NULL DEFAULT '', quantity REAL NOT NULL DEFAULT 0, reference TEXT, date TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT '');
    -- v20 (V55 P2) alters invoice_item and purchase_order_item; a real cache
    -- of this version has them, so the minimal stand-in keeps the migration run
    -- from refusing a table missing only in this test, never on a device.
    CREATE TABLE invoice_item (id TEXT PRIMARY KEY, invoice_id TEXT NOT NULL);
    CREATE TABLE purchase_order_item (id TEXT PRIMARY KEY, product_id TEXT NOT NULL);
    -- v27 (WP-01) adds variant_id to the cost layers. A real v7 cache has
    -- both tables (they are in the base schema); the minimal stand-in says so,
    -- instead of pretending the migration alters a table the device lacks.
    CREATE TABLE cost_layer (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, product_id TEXT NOT NULL, entry_date TEXT, created_at TEXT);
    CREATE TABLE cost_consumption (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL);
    -- Sync entity coverage (v36) alters these four too. A real v7/v8 cache has
    -- all of them from the base schema; the minimal stand-in says so rather
    -- than failing on a table a device would always have.
    CREATE TABLE account (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, code TEXT, name TEXT, type TEXT, role TEXT, is_group INTEGER, is_active INTEGER);
    CREATE TABLE inventory_settings (workspace_id TEXT PRIMARY KEY, costing_method TEXT, negative_stock TEXT, updated_at TEXT);
    CREATE TABLE stock_serials (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, product_id TEXT, serial_number TEXT, status TEXT, batch_id TEXT, cost_layer_id TEXT, unit_cost_minor INTEGER, warehouse_id TEXT, received_on TEXT, invoice_id TEXT, sold_on TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT, origin TEXT, sync_state TEXT);
    CREATE TABLE stock_batches (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, product_id TEXT, batch_number TEXT, expiry_date TEXT, manufactured_date TEXT, received_qty REAL, remaining_qty REAL, cost_layer_id TEXT, warehouse_id TEXT, received_on TEXT, recalled_at TEXT, recalled_reason TEXT, recalled_by TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT, origin TEXT, sync_state TEXT);
    INSERT INTO local_workspace (id, name, base_currency) VALUES ('w1', 'Existing shop', 'AFN');
    INSERT INTO product (id, name) VALUES ('p1', 'Existing product');
    INSERT INTO invoice (id) VALUES ('i1');
    INSERT INTO meta (key, value) VALUES ('schema_version', '7');
  `)
  return db
}

afterEach(() => {
  for (const file of CREATED.splice(0)) {
    try {
      fs.unlinkSync(file)
    } catch {
      // The test may already have removed it; no second failure for cleanup.
    }
  }
})

describe('v8 industry and product units', () => {
  // `applyFrom` replays every migration from v7 to the current version, twice,
  // on a real SQLite file. Measured on this machine: 14.9 s for the test, which
  // is over vitest's 5 s default — the schema work is real, the budget was not.
  it(
    'adds the columns and the table to a v7 cache, twice, keeping every row',
    { timeout: 60_000 },
    () => {
      const db = v7Synthetic()
      applyFrom(db, 7)
      applyFrom(db, 7)

      const columns = db.prepare("PRAGMA table_info('local_workspace')").all() as Array<{
        name: string
      }>
      const names = columns.map((c) => c.name)
      expect(names).toContain('business_types')
      expect(names).toContain('business_types_updated_at')

      const units = db.prepare("PRAGMA table_info('product_units')").all() as Array<{
        name: string
      }>
      expect(units.map((c) => c.name)).toContain('conversion_factor_to_base')
      expect(units.map((c) => c.name)).toContain('unit_code')

      expect(
        (db.prepare('SELECT COUNT(*) AS n FROM local_workspace').get() as { n: number }).n,
      ).toBe(1)
      expect((db.prepare('SELECT COUNT(*) AS n FROM product').get() as { n: number }).n).toBe(1)
      expect((db.prepare('SELECT COUNT(*) AS n FROM invoice').get() as { n: number }).n).toBe(1)
      expect(
        (
          db.prepare("SELECT business_types FROM local_workspace WHERE id = 'w1'").get() as {
            business_types: string
          }
        ).business_types,
      ).toBe('')
      db.close()
    },
  )

  it.runIf(fs.existsSync(installedDb()))(
    'migrates a COPY of the installed desktop database',
    () => {
      const live = installedDb()
      const copy = scratch('installed')
      fs.copyFileSync(live, copy)
      const db = new DatabaseSync(copy)

      const before = db.prepare('SELECT COUNT(*) AS n FROM product').get() as { n: number }
      const beforeInvoices = db.prepare('SELECT COUNT(*) AS n FROM invoice').get() as { n: number }
      const version = db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as
        { value: string } | undefined
      const from = Number(version?.value ?? 0)
      applyFrom(db, from)
      applyFrom(db, from)

      const names = (
        db.prepare("PRAGMA table_info('local_workspace')").all() as Array<{ name: string }>
      ).map((c) => c.name)
      expect(names).toContain('business_types')
      expect((db.prepare('SELECT COUNT(*) AS n FROM product').get() as { n: number }).n).toBe(
        before.n,
      )
      expect((db.prepare('SELECT COUNT(*) AS n FROM invoice').get() as { n: number }).n).toBe(
        beforeInvoices.n,
      )
      db.close()
      expect(fs.existsSync(copy)).toBe(true)
    },
  )
})

function installedDb(): string {
  return path.join(os.homedir(), 'AppData', 'Roaming', '@hisabche', 'desktop', 'hisabche.db')
}
