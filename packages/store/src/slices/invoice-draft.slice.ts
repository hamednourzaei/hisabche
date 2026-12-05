// ============================================
// packages/store/src/slices/invoice-draft.slice.ts
//
// The single source of truth for an in-progress invoice.
//
// It exists because the builder and the preview are two ROUTES, not two tabs
// of one component. Everything the preview draws — rows, the exact column
// layout, the customer, the rate — has to survive `/invoices/new` →
// `/invoices/new/preview` → back, and a browser refresh in between. Holding it
// in a persisted store rather than in a query string or a React ref is what
// makes «the preview shows exactly the configured columns» true rather than
// hopeful.
//
// The COLUMN LAYOUT is deliberately persisted separately from the draft: a
// shop's invoice shape is a lasting preference, so clearing a draft after
// creating an invoice must not throw away the columns they set up.
// ============================================

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import {
  COLUMN,
  applyInvoiceDefaults,
  defaultColumns,
  emptyRow,
  sanitizeQuantityBreaks,
  seedQuantityForUnit,
  type GoldLineSnapshot,
  type InvoiceColumn,
  type InvoiceDefaultSelection,
  type InvoiceGridRow,
  type QuantityBreak,
} from '@hisabche/validation'

import { useCurrencyStore, type CurrencyCode } from './currency.slice'

export interface InvoiceDraftCustomer {
  id: string
  name: string
  phone?: string | null
  email?: string | null
  address?: string | null
  partyType?: 'customer' | 'supplier' | undefined
}

/** Books-currency dual-side price record for an app-filled invoice line. */
export interface DraftAutoPricedLine {
  booksPrice: string
  sellBooksPrice?: string | undefined
  buyBooksPrice?: string | undefined
  filled: string
  saleGoldSnapshot?: GoldLineSnapshot | undefined
}

export interface RepricedLineUpdate {
  rowId: string
  unitPrice: string
  booksPrice?: string | undefined
  filled?: string | undefined
  goldSnapshot?: GoldLineSnapshot | undefined
}

export interface InvoiceDraftState {
  /** Layout. Outlives any single draft — see the file header. */
  columns: InvoiceColumn[]
  /** Whether the layout has ever been initialised for a currency. */
  columnsInitialised: boolean

  rows: InvoiceGridRow[]
  /** App-filled line prices keyed by row id so type/currency/rate changes reprice safely. */
  autoPriced: Record<string, DraftAutoPricedLine>
  /**
   * The quantity ladder negotiated on a line, keyed by row id: «10+ at 2300,
   * 50+ at 2100». Prices are in the BOOKS currency, exactly like a product's
   * own price, so a currency or rate change converts them with the same rule
   * every other app-filled price uses (`priceForInvoice`).
   *
   * Absent for a line with no ladder — the ordinary case. A ladder only ever
   * replaces the BASE unit price; floor, promotions and drift stay with the one
   * pricing engine, and a price a person typed is never touched.
   */
  tiers: Record<string, QuantityBreak[]>
  /**
   * Everyone on this invoice. The FIRST is the invoice's own customer — the
   * one `customers.id` points at and the one the receivable belongs to. The
   * rest ride along as named parties. See `customer-panel.tsx` for why.
   */
  customers: InvoiceDraftCustomer[]
  transactionType: 'sale' | 'purchase'
  /** ISO date the invoice is dated. */
  date: string
  dueDate: string | null
  /**
   * Multi-warehouse: where this invoice's goods leave/arrive. Kept across
   * invoices (a counter usually sells from one warehouse); null = the server
   * uses the only warehouse, or none.
   */
  warehouseId: string | null
  /** The branch this invoice is written in; null = the business as a whole. */
  branchId: string | null
  notes: string
  paymentMethod: 'cash' | 'credit'
  isPaid: boolean
  paidNow: string
  discountValue: string
  discountType: 'fixed' | 'percentage'
  taxRate: string
  /**
   * How many units of the invoice currency one unit of a foreign currency is
   * worth. Typed by the user; absent means "no rate", and nothing converts.
   */
  rates: Partial<Record<CurrencyCode, string>>
  /**
   * The rate of an invoice whose currency is not the books currency, as typed:
   * `exchangeRateFrom` units of the invoice's currency are worth
   * `exchangeRateTo` units of the books currency. Empty = no rate yet.
   */
  exchangeRateFrom: string
  exchangeRateTo: string
  /**
   * The Idempotency-Key this draft is submitted with — born with the draft,
   * saved with it, and replaced only by `clearDraft` after the server has
   * confirmed the invoice.
   *
   * ⚠️ It used to be made per visit to the preview screen. On the live site
   * (14 Oct) the server finished an invoice after the 15 s client timeout;
   * the screen said «failed», kept the draft, and the next visit gave the
   * same draft a NEW key — submitting it again would have made a second
   * invoice. With the key in the draft, any resubmission of it is a replay.
   */
  submissionKey: string
  /**
   * The id of the copy saved on the server (user-state-01), so «save draft»
   * again updates that row instead of adding another. null = never saved.
   */
  serverDraftId: string | null

  // ---- rows ----
  setRows: (rows: InvoiceGridRow[]) => void
  addRow: () => void
  duplicateRow: (id: string) => void
  removeRow: (id: string) => void
  removeLastRow: () => void
  setCell: (rowId: string, columnId: string, value: string) => void
  setRowProduct: (
    rowId: string,
    productId: string | undefined,
    name: string,
    price: string,
    productUnit?: string,
  ) => void
  /** The size / colour of a line whose product has variants (clothing, 10 Nov 2026). */
  setRowVariant: (rowId: string, variantId: string | undefined) => void
  /** V59.1 gold-01: attach or clear a locked metal-rate snapshot on a line. */
  setRowGoldSnapshot: (rowId: string, snapshot: InvoiceGridRow['goldSnapshot']) => void
  /** Records or removes the dual-side app price record for a row. */
  setRowAutoPrice: (rowId: string, line: DraftAutoPricedLine | null) => void
  /**
   * Sets or clears the quantity ladder negotiated on a line. An empty array
   * clears it. The caller validates with `quantityBreakIssues` first — the
   * store keeps what it is given so a half-typed ladder is not silently lost.
   */
  setRowTiers: (rowId: string, breaks: readonly QuantityBreak[] | null) => void
  /** Applies batched real-time repricing updates atomically in one state transition. */
  applyRepricedLines: (updates: readonly RepricedLineUpdate[]) => void

  // ---- columns ----
  initColumns: (currency: CurrencyCode, defaults?: InvoiceDefaultSelection) => void
  setColumns: (columns: InvoiceColumn[]) => void
  addColumn: (column: InvoiceColumn) => void
  updateColumn: (id: string, patch: Partial<InvoiceColumn>) => void
  /** Point a money column at the numeric column it is multiplied by, or clear it. */
  setColumnMultiplier: (id: string, sourceId: string | null) => void
  removeColumn: (id: string) => void
  resetColumns: (currency: CurrencyCode) => void

  // ---- meta ----
  addCustomer: (customer: InvoiceDraftCustomer) => void
  removeCustomer: (id: string) => void
  setField: <K extends keyof InvoiceDraftState>(key: K, value: InvoiceDraftState[K]) => void
  setRate: (currency: CurrencyCode, value: string) => void

  /** Wipes the draft but keeps the column layout. */
  clearDraft: () => void
  /** Puts a draft saved on the server back into the builder. */
  loadDraft: (id: string, payload: Record<string, unknown>) => void
}

/** The fields a draft carries — what is saved locally and on the server. */
export type InvoiceDraftSnapshot = Pick<
  InvoiceDraftState,
  | 'columns'
  | 'columnsInitialised'
  | 'rows'
  | 'autoPriced'
  | 'tiers'
  | 'customers'
  | 'transactionType'
  | 'date'
  | 'dueDate'
  | 'warehouseId'
  | 'branchId'
  | 'notes'
  | 'paymentMethod'
  | 'isPaid'
  | 'paidNow'
  | 'discountValue'
  | 'discountType'
  | 'taxRate'
  | 'rates'
  | 'exchangeRateFrom'
  | 'exchangeRateTo'
  | 'submissionKey'
  | 'serverDraftId'
>

/** One function for both copies of a draft: the device's and the server's. */
export function invoiceDraftSnapshot(state: InvoiceDraftState): InvoiceDraftSnapshot {
  return {
    columns: state.columns,
    columnsInitialised: state.columnsInitialised,
    rows: state.rows,
    autoPriced: state.autoPriced,
    tiers: state.tiers,
    customers: state.customers,
    transactionType: state.transactionType,
    date: state.date,
    dueDate: state.dueDate,
    warehouseId: state.warehouseId,
    branchId: state.branchId,
    notes: state.notes,
    paymentMethod: state.paymentMethod,
    isPaid: state.isPaid,
    paidNow: state.paidNow,
    discountValue: state.discountValue,
    discountType: state.discountType,
    taxRate: state.taxRate,
    rates: state.rates,
    exchangeRateFrom: state.exchangeRateFrom,
    exchangeRateTo: state.exchangeRateTo,
    submissionKey: state.submissionKey,
    serverDraftId: state.serverDraftId,
  }
}

/** A new row id that is stable across a refresh and cannot collide. */
let rowCounter = 0
function nextRowId(): string {
  rowCounter += 1
  return `r${Date.now().toString(36)}${rowCounter.toString(36)}`
}

/** The grid always ends in one blank row, ready to be typed into. */
function withTrailingBlank(rows: InvoiceGridRow[], columns: InvoiceColumn[]): InvoiceGridRow[] {
  const last = rows[rows.length - 1]
  const lastIsBlank = last && Object.values(last.values).every((v) => !v.trim())
  return lastIsBlank ? rows : [...rows, emptyRow(nextRowId(), columns)]
}

/**
 * The layout the store starts with.
 *
 * Built eagerly rather than by an effect: a grid with zero columns is not a
 * valid state, and making the store depend on a component mounting to reach a
 * valid state is how it briefly rendered an empty table. The currency here is
 * only a starting point — `initColumns` re-keys it to the user's actual
 * currency on first mount, before anything is typed.
 */
// The currency this device knows the books are kept in (kept in step with the
// server by BookCurrencySync) — not a currency named in this file.
const INITIAL_CURRENCY: CurrencyCode = useCurrencyStore.getState().primaryCurrency

/**
 * Today on this device as a document date: the CALENDAR day at UTC midnight. A full
 * `new Date().toISOString()` is the UTC instant; after midnight in Kabul it is still
 * yesterday in UTC, and the ledger posted the sale there (browser journeys, 14 Nov 2026).
 */
function todayAsDocumentDate(): string {
  const now = new Date()
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return `${day}T00:00:00.000Z`
}

function blankDraft(columns: InvoiceColumn[]) {
  return {
    rows: [emptyRow(nextRowId(), columns)],
    autoPriced: {} as Record<string, DraftAutoPricedLine>,
    tiers: {} as Record<string, QuantityBreak[]>,
    customers: [],
    transactionType: 'sale' as const,
    date: todayAsDocumentDate(),
    dueDate: null,
    notes: '',
    paymentMethod: 'cash' as const,
    isPaid: true,
    paidNow: '',
    discountValue: '',
    discountType: 'fixed' as const,
    taxRate: '',
    // A rate belongs to one invoice: yesterday's is not offered for today's.
    exchangeRateFrom: '1',
    exchangeRateTo: '',
    submissionKey: newSubmissionKey(),
    serverDraftId: null,
  }
}

/** A fresh key for a fresh draft (see `submissionKey`). */
function newSubmissionKey(): string {
  return `inv_web_${crypto.randomUUID()}`
}

/**
 * Every ladder read back from storage, cleaned. A draft written by an older
 * build has no `tiers` at all; one written by a newer build and hand-edited may
 * hold anything. Neither is allowed to reach the grid as a NaN price.
 */
function savedTiers(raw: unknown): Record<string, QuantityBreak[]> {
  if (!raw || typeof raw !== 'object') return {}
  const out: Record<string, QuantityBreak[]> = {}
  for (const [rowId, breaks] of Object.entries(raw as Record<string, unknown>)) {
    const clean = sanitizeQuantityBreaks(breaks)
    if (clean.length > 0) out[rowId] = clean
  }
  return out
}

export const useInvoiceDraftStore = create<InvoiceDraftState>()(
  persist(
    (set, get) => ({
      columns: defaultColumns(INITIAL_CURRENCY),
      columnsInitialised: false,
      warehouseId: null,
      branchId: null,
      rates: {},
      ...blankDraft(defaultColumns(INITIAL_CURRENCY)),

      // ---- rows ----
      setRows: (rows) => set({ rows: withTrailingBlank(rows, get().columns) }),

      addRow: () =>
        set((state) => ({ rows: [...state.rows, emptyRow(nextRowId(), state.columns)] })),

      duplicateRow: (id) =>
        set((state) => {
          const index = state.rows.findIndex((r) => r.id === id)
          const source = state.rows[index]
          if (!source) return state
          const copy: InvoiceGridRow = {
            id: nextRowId(),
            ...(source.productId ? { productId: source.productId } : {}),
            ...(source.variantId ? { variantId: source.variantId } : {}),
            ...(source.productUnit ? { productUnit: source.productUnit } : {}),
            ...(source.goldSnapshot ? { goldSnapshot: source.goldSnapshot } : {}),
            values: { ...source.values },
          }
          const rows = [...state.rows]
          rows.splice(index + 1, 0, copy)
          const srcAuto = state.autoPriced[id]
          const autoPriced = srcAuto
            ? { ...state.autoPriced, [copy.id]: { ...srcAuto } }
            : state.autoPriced
          // The negotiated ladder belongs to the line, so a copy carries it.
          const srcTiers = state.tiers[id]
          const tiers = srcTiers
            ? { ...state.tiers, [copy.id]: srcTiers.map((b) => ({ ...b })) }
            : state.tiers
          return { rows, autoPriced, tiers }
        }),

      removeRow: (id) =>
        set((state) => {
          const rows = state.rows.filter((r) => r.id !== id)
          const nextAuto = { ...state.autoPriced }
          delete nextAuto[id]
          const nextTiers = { ...state.tiers }
          delete nextTiers[id]
          // Never leave the grid with nothing to type into.
          return {
            rows: rows.length ? rows : [emptyRow(nextRowId(), state.columns)],
            autoPriced: nextAuto,
            tiers: nextTiers,
          }
        }),

      // The summary's item-count arrows call this. It drops the last row, and
      // never the only one — the grid always has something to type into.
      removeLastRow: () =>
        set((state) => {
          if (state.rows.length <= 1) return state
          const dropped = state.rows[state.rows.length - 1]
          const nextAuto = { ...state.autoPriced }
          if (dropped) delete nextAuto[dropped.id]
          const nextTiers = { ...state.tiers }
          if (dropped) delete nextTiers[dropped.id]
          return { rows: state.rows.slice(0, -1), autoPriced: nextAuto, tiers: nextTiers }
        }),

      setCell: (rowId, columnId, value) =>
        set((state) => {
          const rows = state.rows.map((row) =>
            row.id === rowId ? { ...row, values: { ...row.values, [columnId]: value } } : row,
          )
          return { rows: withTrailingBlank(rows, state.columns) }
        }),

      setRowVariant: (rowId, variantId) =>
        set((state) => ({
          rows: state.rows.map((row) => {
            if (row.id !== rowId) return row
            const next: InvoiceGridRow = { ...row }
            if (variantId) next.variantId = variantId
            else delete next.variantId
            return next
          }),
        })),

      setRowGoldSnapshot: (rowId, snapshot) =>
        set((state) => ({
          rows: state.rows.map((row) => {
            if (row.id !== rowId) return row
            const next: InvoiceGridRow = { ...row }
            if (snapshot) next.goldSnapshot = snapshot
            else delete next.goldSnapshot
            return next
          }),
        })),

      setRowProduct: (rowId, productId, name, price, productUnit) =>
        set((state) => {
          const rows = state.rows.map((row) => {
            if (row.id !== rowId) return row
            const values: Record<string, string> = {
              ...row.values,
              [COLUMN.description]: name,
            }
            // The line sells in the product's own unit. Without this a gram-
            // priced product could keep an empty unit cell that the mapper
            // reads as «piece».
            if (productUnit) values[COLUMN.unit] = productUnit
            // Only seed the price when the user has not typed one — retyping
            // over a deliberate price would silently change the money.
            if (price && !values[COLUMN.unitPrice]?.trim()) values[COLUMN.unitPrice] = price
            // «1» is only an honest default where the unit is counted one by
            // one. A measured product waits for the quantity the user means:
            // seeding «1 gram» is the defect this rule exists to stop.
            if (!values[COLUMN.quantity]?.trim()) {
              const seed = seedQuantityForUnit(productUnit)
              if (seed) values[COLUMN.quantity] = seed
            }
            const next: InvoiceGridRow = { id: row.id, values }
            if (productId) next.productId = productId
            if (productUnit) next.productUnit = productUnit
            return next
          })
          // A ladder was negotiated for the product that WAS on this line.
          // Picking another one must not sell it at the previous deal's prices.
          const before = state.rows.find((row) => row.id === rowId)
          const tiers =
            before?.productId !== productId && state.tiers[rowId]
              ? (() => {
                  const nextTiers = { ...state.tiers }
                  delete nextTiers[rowId]
                  return nextTiers
                })()
              : state.tiers
          return { rows: withTrailingBlank(rows, state.columns), tiers }
        }),

      setRowAutoPrice: (rowId, line) =>
        set((state) => {
          const autoPriced = { ...state.autoPriced }
          if (line) autoPriced[rowId] = line
          else delete autoPriced[rowId]
          return { autoPriced }
        }),

      setRowTiers: (rowId, breaks) =>
        set((state) => {
          const tiers = { ...state.tiers }
          if (breaks && breaks.length > 0) tiers[rowId] = breaks.map((b) => ({ ...b }))
          else delete tiers[rowId]
          return { tiers }
        }),

      applyRepricedLines: (updates) =>
        set((state) => {
          if (updates.length === 0) return state
          const byId = new Map(updates.map((u) => [u.rowId, u]))
          let changed = false
          const rows = state.rows.map((row) => {
            const u = byId.get(row.id)
            if (!u) return row
            const curPrice = row.values[COLUMN.unitPrice] ?? ''
            const goldDiffers = row.goldSnapshot !== u.goldSnapshot
            if (curPrice === u.unitPrice && !goldDiffers) return row
            changed = true
            const next: InvoiceGridRow = {
              ...row,
              values: { ...row.values, [COLUMN.unitPrice]: u.unitPrice },
            }
            if (u.goldSnapshot) next.goldSnapshot = u.goldSnapshot
            else delete next.goldSnapshot
            return next
          })
          const autoPriced = { ...state.autoPriced }
          for (const u of updates) {
            const prev = autoPriced[u.rowId]
            if (!prev) continue
            const nextFilled = u.filled ?? u.unitPrice
            const nextBooks = u.booksPrice ?? prev.booksPrice
            if (prev.filled !== nextFilled || prev.booksPrice !== nextBooks) {
              autoPriced[u.rowId] = { ...prev, filled: nextFilled, booksPrice: nextBooks }
              changed = true
            }
          }
          return changed ? { rows, autoPriced } : state
        }),

      // ---- columns ----
      // Runs once, to re-key the starting layout to the user's real currency.
      // After that the layout is the user's and is never rewritten — adding
      // «وزن خالص» must survive every visit.
      initColumns: (currency, defaults) => {
        if (get().columnsInitialised) return
        const columns = defaults
          ? applyInvoiceDefaults(defaultColumns(currency), defaults)
          : defaultColumns(currency)
        set({
          columns,
          columnsInitialised: true,
          rows: get().rows.length ? get().rows : [emptyRow(nextRowId(), columns)],
        })
      },

      setColumns: (columns) => set({ columns }),

      addColumn: (column) =>
        set((state) => {
          // New columns land before the computed total so «مبلغ کل» stays the
          // last thing the eye reaches.
          const totalIndex = state.columns.findIndex((c) => c.id === COLUMN.lineTotal)
          const columns = [...state.columns]
          if (totalIndex < 0) columns.push(column)
          else columns.splice(totalIndex, 0, column)
          return { columns }
        }),

      updateColumn: (id, patch) =>
        set((state) => ({
          columns: state.columns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),

      setColumnMultiplier: (id, sourceId) =>
        set((state) => ({
          columns: state.columns.map((c) => {
            if (c.id !== id) return c
            const { multiplyByColumnId: _previous, ...rest } = c
            return sourceId === null ? rest : { ...rest, multiplyByColumnId: sourceId }
          }),
        })),

      removeColumn: (id) =>
        set((state) => {
          const column = state.columns.find((c) => c.id === id)
          // A system column carries a field the invoice cannot be saved
          // without. Guarded here as well as in the UI so no caller can
          // remove it by accident.
          if (!column || column.system) return state
          return {
            // A price that was multiplied by the deleted column goes back to
            // being a plain price — never left pointing at nothing.
            columns: state.columns
              .filter((c) => c.id !== id)
              .map((c) => {
                if (c.multiplyByColumnId !== id) return c
                const { multiplyByColumnId: _removed, ...rest } = c
                return rest
              }),
            // The values go with it — a deleted column must not keep
            // contributing to a total from an invisible cell.
            rows: state.rows.map((row) => {
              const values = { ...row.values }
              delete values[id]
              return { ...row, values }
            }),
          }
        }),

      resetColumns: (currency) =>
        set({ columns: defaultColumns(currency), columnsInitialised: true }),

      // ---- meta ----
      addCustomer: (customer) =>
        set((state) =>
          state.customers.some((c) => c.id === customer.id)
            ? state
            : { customers: [...state.customers, customer] },
        ),

      removeCustomer: (id) =>
        set((state) => ({ customers: state.customers.filter((c) => c.id !== id) })),
      setField: (key, value) => set({ [key]: value } as Pick<InvoiceDraftState, typeof key>),
      setRate: (currency, value) =>
        set((state) => ({ rates: { ...state.rates, [currency]: value } })),

      clearDraft: () => set(blankDraft(get().columns)),

      // A draft from the server was written by this same store, but perhaps
      // by an older build: every array and object the UI indexes into is
      // checked, as `merge` does for the device copy.
      loadDraft: (id, payload) => {
        const saved = payload as Partial<InvoiceDraftSnapshot>
        const current = get()
        const columns =
          Array.isArray(saved.columns) && saved.columns.length ? saved.columns : current.columns
        const text = (value: unknown, fallback: string) =>
          typeof value === 'string' ? value : fallback
        set({
          ...blankDraft(columns),
          columns,
          columnsInitialised: true,
          rows: withTrailingBlank(
            Array.isArray(saved.rows) && saved.rows.length ? saved.rows : [],
            columns,
          ),
          autoPriced:
            saved.autoPriced && typeof saved.autoPriced === 'object' ? saved.autoPriced : {},
          tiers: savedTiers(saved.tiers),
          customers: Array.isArray(saved.customers) ? saved.customers : [],
          transactionType: saved.transactionType === 'purchase' ? 'purchase' : 'sale',
          date: text(saved.date, new Date().toISOString()),
          dueDate: typeof saved.dueDate === 'string' ? saved.dueDate : null,
          warehouseId: typeof saved.warehouseId === 'string' ? saved.warehouseId : null,
          branchId: typeof saved.branchId === 'string' ? saved.branchId : null,
          notes: text(saved.notes, ''),
          paymentMethod: saved.paymentMethod === 'credit' ? 'credit' : 'cash',
          isPaid: saved.isPaid !== false,
          paidNow: text(saved.paidNow, ''),
          discountValue: text(saved.discountValue, ''),
          discountType: saved.discountType === 'percentage' ? 'percentage' : 'fixed',
          taxRate: text(saved.taxRate, ''),
          rates: saved.rates && typeof saved.rates === 'object' ? saved.rates : {},
          exchangeRateFrom: text(saved.exchangeRateFrom, '1'),
          exchangeRateTo: text(saved.exchangeRateTo, ''),
          // The same draft keeps its key: submitting it after a resume is a replay.
          submissionKey: text(saved.submissionKey, newSubmissionKey()),
          serverDraftId: id,
        })
      },
    }),
    {
      name: 'hisabche-invoice-draft',
      /**
       * Bump whenever the persisted SHAPE changes.
       *
       * A draft written by an older build is still sitting in the user's
       * localStorage when the new one loads, and zustand's default merge is
       * shallow — a renamed key arrives as the old name and the new one is
       * simply absent, which is how `customers.length` crashed the panel on a
       * draft saved minutes earlier.
       */
      version: 3,
      migrate: (persisted, from) => {
        const state = (persisted ?? {}) as Record<string, unknown>

        // v1 → v2: a single `customer` became an ordered `customers` list.
        if (from < 2) {
          const legacy = state.customer as InvoiceDraftCustomer | null | undefined
          state.customers = legacy ? [legacy] : []
          delete state.customer
        }

        // v2 → v3: a line may carry a negotiated quantity ladder. A draft
        // written before it existed simply has none.
        if (from < 3) {
          state.tiers = savedTiers(state.tiers)
        }

        return state
      },
      /**
       * Belt and braces for a draft that predates versioning, which has no
       * version stamp and so never reaches `migrate`. Every array and object
       * the UI indexes into is guaranteed here.
       */
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<InvoiceDraftState> & {
          customer?: InvoiceDraftCustomer | null
        }

        // ⚠️ A PRISTINE DRAFT'S DATE IS TODAY, NOT THE DAY IT WAS PERSISTED.
        //
        // `blankDraft()` stamps `date: new Date()` at the moment it runs — and
        // it runs in `clearDraft()`, right after the PREVIOUS invoice is saved.
        // That stamp is then persisted. So an invoice started three days later,
        // with the date field never touched, was saved dated three days ago:
        // outside the dashboard's 7-day chart window, and wrong on the
        // document itself.
        //
        // Only a draft with nothing typed into it is refreshed. A draft with
        // content keeps its date, because someone may have set it on purpose.
        const savedRows = Array.isArray(saved.rows) ? saved.rows : []
        const pristine = savedRows.every((row) =>
          Object.values(row?.values ?? {}).every((value) => !String(value ?? '').trim()),
        )

        return {
          ...current,
          ...saved,
          ...(pristine ? { date: todayAsDocumentDate() } : {}),
          columns:
            Array.isArray(saved.columns) && saved.columns.length ? saved.columns : current.columns,
          rows: Array.isArray(saved.rows) && saved.rows.length ? saved.rows : current.rows,
          autoPriced:
            saved.autoPriced && typeof saved.autoPriced === 'object'
              ? saved.autoPriced
              : current.autoPriced,
          tiers: savedTiers(saved.tiers),
          customers: Array.isArray(saved.customers)
            ? saved.customers
            : saved.customer
              ? [saved.customer]
              : [],
          rates: saved.rates ?? {},
        }
      },
      storage: createJSONStorage(() => {
        if (typeof window !== 'undefined' && typeof localStorage !== 'undefined')
          return localStorage
        return { getItem: () => null, setItem: () => {}, removeItem: () => {} }
      }),
      partialize: invoiceDraftSnapshot,
    },
  ),
)
