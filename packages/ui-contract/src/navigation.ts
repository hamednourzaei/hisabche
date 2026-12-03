// ============================================
// Navigation contract — the one place that decides what destinations the
// product has, what they are called, and how they are grouped.
//
// This lives in `ui-contract` rather than `packages/ui` because mobile cannot
// import `packages/ui`: that package is written against the DOM and pulls in
// `lucide-react`. Keeping the *data* here and the *icons* in each renderer is
// what lets web, desktop and mobile share one information architecture without
// sharing a rendering technology.
//
//   NAV_CONTRACT  ->  packages/ui/lib/menu   (lucide icons)   -> web, desktop
//                 ->  apps/mobile tab bar    (Ionicons)       -> mobile
//
// Every entry answers one sentence: "I came here because I want to ___".
// Primary = the six things a shop owner does every day.
// Secondary = everything they do occasionally, grouped by who/what it is about.
//
// Paths are web paths. Desktop resolves them against its hash router and mobile
// against expo-router; all three therefore address a destination by the same
// string, which is what makes a deep link portable between platforms.
// ============================================

export type NavId =
  // primary — daily intents
  | 'today'
  | 'sell'
  | 'get-paid'
  | 'stock'
  | 'money'
  // secondary — people
  | 'buyers'
  | 'coworkers'
  // secondary — work
  // `projects` is gone: the module was deleted, not hidden.
  | 'production'
  | 'approvals'
  | 'billing'
  | 'market-seller'
  | 'public-experience'
  | 'table-service'
  | 'rolls'
  | 'advanced-engines'
  | 'analysis'
  | 'governance'
  // The till. Somewhere a person STANDS, which is why it is primary and the
  // rest of this batch is not.
  | 'till'
  // secondary — system
  // G1: 'customer-list', 'product-list' and 'team' removed — their routes now
  // redirect to /customers, /warehouse?tab=products and /team-and-payroll.
  | 'data-and-sync'
  | 'settings'
  | 'history'
  | 'events'
  | 'sync'
  | 'assistant'

export type NavGroupId = 'primary' | 'people' | 'work' | 'system'

/**
 * A destination, minus its icon. Renderers attach an icon from their own
 * platform set — `lucide-react` on web/desktop, `Ionicons` on mobile.
 */
export interface NavItemContract {
  id: NavId
  /** Text glyph for surfaces that render copy rather than components (command palette). */
  emoji: string
  /** Key into the shared `common.json` catalogs. Same key on all three platforms. */
  labelKey: string
  descriptionKey: string
  path: string
  group: NavGroupId
}

export interface NavGroupContract {
  id: Exclude<NavGroupId, 'primary'>
  labelKey: string
  items: NavItemContract[]
}

export const NAV_CONTRACT: readonly NavItemContract[] = [
  // ─── کارهای هر روز ───
  {
    id: 'today',
    emoji: '☀️',
    labelKey: 'nav.today',
    descriptionKey: 'nav.today_description',
    path: '/dashboard',
    group: 'primary',
  },
  // «فروش» used to sit here, pointing first at /quick-invoice and then at the
  // invoice builder. It is gone from the navigation at every width: creating an
  // invoice is something you do FROM the invoice list («دریافت پول» → فاکتور
  // جدید), not a destination of its own. `/invoices/new` is still a real route
  // and still reachable from the list, the command palette and any bookmark.
  {
    id: 'get-paid',
    emoji: '💰',
    labelKey: 'nav.getPaid',
    descriptionKey: 'nav.getPaid_description',
    path: '/invoices',
    group: 'primary',
  },
  {
    id: 'stock',
    emoji: '📦',
    labelKey: 'nav.stock',
    descriptionKey: 'nav.stock_description',
    path: '/warehouse',
    group: 'primary',
  },
  // `buy` (/purchasing) is intentionally absent from the navigation: purchases
  // are recorded through the unified transaction form, so a separate
  // destination duplicated the entry point. The route and its screens stay in
  // the codebase and remain reachable by URL.
  {
    id: 'money',
    emoji: '📈',
    labelKey: 'nav.money',
    descriptionKey: 'nav.money_description',
    path: '/accounting',
    group: 'primary',
  },

  // ─── مردم ───
  {
    id: 'buyers',
    emoji: '📒',
    labelKey: 'nav.buyers',
    descriptionKey: 'nav.buyers_description',
    path: '/customers',
    group: 'people',
  },
  // team (/human-resources) is gone from navigation: colleagues and payroll
  // are one section now (/team-and-payroll), and having both entries meant two
  // places to add the same person. The route still resolves.

  // ─── کارها ───
  // `production` (/manufacturing) is hidden from navigation for now; its route
  // and screens remain. `projects` was removed outright — module deleted.
  {
    id: 'approvals',
    emoji: '✅',
    labelKey: 'nav.approvals',
    descriptionKey: 'nav.approvals_description',
    path: '/approvals',
    group: 'work',
  },

  // ─── تنظیمات و امنیت ───
  {
    id: 'settings',
    emoji: '⚙️',
    labelKey: 'nav.settings',
    descriptionKey: 'nav.settings_description',
    path: '/settings',
    group: 'system',
  },
  {
    id: 'events',
    emoji: '🔔',
    labelKey: 'nav.events',
    descriptionKey: 'nav.events_description',
    path: '/activities',
    group: 'system',
  },

  // ── Destinations added by the Tier 1 and Tier 2 sweep ──
  //
  // Six, not eighteen. Tax rates, exchange rates and accounting dimensions
  // have services and routes but are NOT here: they configure areas that
  // already exist and are reached from settings. Nobody "goes to" a tax rate
  // the way they go to a till, and one nav entry per backend capability is
  // how a sidebar becomes a list nobody reads.
  {
    id: 'till',
    emoji: '🧾',
    labelKey: 'nav.till',
    descriptionKey: 'nav.till_description',
    path: '/till',
    group: 'primary',
  },

  // ─── G1 — `customer-list` and `product-list` removed from the contract ────
  //
  // Both were the shared list engine's proving grounds, standing beside the
  // real screens rather than replacing them. That was the right call while the
  // engine was new; as permanent menu entries they were two more places to
  // look for the same customer and the same product.
  //
  // Where they went:
  //   /customer-list → 308 → /customers
  //   /product-list  → 308 → /warehouse?tab=products  (a tab, not a route)
  //
  // ⚠️ The CONTAINERS are untouched. `contract-consumers.test.ts` requires the
  // list engine to have two real consumers, and `CustomerListContainer` /
  // `ProductListContainer` are both of them. Deleting either to tidy a menu
  // would drop that guard to one without the guard noticing.

  // The hub §20 asks for. It does NOT replace sync-center, conflicts or
  // data-migration — those are six distinct areas that fail differently, and
  // merging them into one page with one spinner is the mistake. This is the
  // way in, and each area keeps working when reached directly.
  {
    id: 'data-and-sync',
    emoji: '🗄️',
    labelKey: 'nav.data_and_sync',
    descriptionKey: 'nav.data_and_sync_description',
    path: '/data-and-sync',
    group: 'system',
  },

  // ── Destinations that had a page and no way to reach it ──
  //
  // Each of these has existed under `apps/web/app/[lang]/(dashboard)/` the
  // whole time and was absent from this list, so the only way in was to type
  // the URL. A page nobody can navigate to is a page nobody uses.
  //
  // `nav-destinations.test.ts` checks the other direction — that every entry
  // here HAS a page. Nothing checked this direction until these were found by
  // listing both and comparing.
  // ─── G1 — `team` (/human-resources) removed from the contract ─────────────
  //
  // It pointed at the same people as `coworkers` (/team-and-payroll) below.
  // The comment further up already said the entry was gone; it was not — it
  // was still here, still rendered, and still the target of every deep link in
  // notification-bell.
  //
  // /human-resources now 308s to /team-and-payroll, so removing it from the
  // contract removes the DUPLICATE MENU ENTRY, not the route.
  {
    id: 'coworkers',
    emoji: '💵',
    labelKey: 'nav.coworkers',
    descriptionKey: 'nav.coworkers_description',
    path: '/team-and-payroll',
    group: 'people',
  },
  {
    id: 'production',
    emoji: '🏭',
    labelKey: 'nav.production',
    descriptionKey: 'nav.production_description',
    path: '/manufacturing',
    group: 'work',
  },
  {
    id: 'billing',
    emoji: '💳',
    labelKey: 'nav.billing',
    descriptionKey: 'nav.billing_description',
    path: '/billing',
    group: 'system',
  },
  {
    // The business as a seller on the goods marketplace. The marketplace is
    // OFF by default; the screen says so until a platform admin turns it on.
    id: 'market-seller',
    emoji: '🏪',
    labelKey: 'nav.market_seller',
    descriptionKey: 'nav.market_seller_description',
    path: '/market-seller',
    group: 'work',
  },
  {
    id: 'public-experience',
    emoji: '🌐',
    labelKey: 'nav.public_experience',
    descriptionKey: 'nav.public_experience_description',
    path: '/public-experience',
    group: 'work',
  },
  {
    id: 'table-service',
    emoji: '🍽️',
    labelKey: 'nav.table_service',
    descriptionKey: 'nav.table_service_description',
    path: '/table-service',
    group: 'work',
  },
  {
    id: 'rolls',
    emoji: '🧵',
    labelKey: 'nav.rolls',
    descriptionKey: 'nav.rolls_description',
    path: '/rolls',
    group: 'work',
  },
  {
    id: 'advanced-engines',
    emoji: '⚙️',
    labelKey: 'nav.advanced_engines',
    descriptionKey: 'nav.advanced_engines_description',
    path: '/advanced-engines',
    group: 'system',
  },
  {
    // Four questions answered from rows the business already has: who to
    // remind, which supplier is late, where each product breaks even, and
    // which customers came back. Read-only; nothing is sent to anyone.
    id: 'analysis',
    emoji: '🔎',
    labelKey: 'nav.analysis',
    descriptionKey: 'nav.analysis_description',
    path: '/analysis',
    group: 'work',
  },
  {
    // ⚠️ A ROUTE NOW, NOT ONLY A FLOATING BUTTON.
    //
    // The assistant used to be reachable only from a button on the dashboard.
    // That button hides itself when no provider is configured — correct for a
    // button, but it meant the feature had no address: it could not be
    // bookmarked, linked to, opened beside another window, or found by anyone
    // who never noticed it.
    id: 'assistant',
    emoji: '✨',
    labelKey: 'nav.assistant',
    descriptionKey: 'nav.assistant_description',
    path: '/assistant',
    group: 'system',
  },
  {
    id: 'governance',
    emoji: '⚖️',
    labelKey: 'nav.governance',
    descriptionKey: 'nav.governance_description',
    path: '/governance',
    group: 'system',
  },
]

/** Always-visible destinations — a seller's every-day work. */
export const PRIMARY_CONTRACT: readonly NavItemContract[] = NAV_CONTRACT.filter(
  (i) => i.group === 'primary',
)

/** Everything that lives behind «بیشتر», in the order the groups are shown. */
export const MORE_GROUPS_CONTRACT: readonly NavGroupContract[] = [
  {
    id: 'people',
    labelKey: 'nav.groups.people',
    items: NAV_CONTRACT.filter((i) => i.group === 'people'),
  },
  {
    id: 'work',
    labelKey: 'nav.groups.work',
    items: NAV_CONTRACT.filter((i) => i.group === 'work'),
  },
  {
    id: 'system',
    labelKey: 'nav.groups.system',
    items: NAV_CONTRACT.filter((i) => i.group === 'system'),
  },
]

/**
 * Mobile bottom bar — the documented platform adaptation.
 *
 * Web and desktop show all six primary intents in a sidebar; a bottom tab bar
 * holds five targets before each one drops under the 44pt touch minimum. So the
 * four highest-frequency intents stay in the bar and «خرید» / «پول و سود» move
 * to the top of the More screen — still primary, still first thing seen there,
 * one tap deeper. Nothing is removed and the vocabulary is unchanged.
 */
// Three tabs plus «بیشتر». «فروش» was the fourth until invoice creation
// stopped being a destination of its own — see the note where it was removed.
export const MOBILE_TAB_IDS: readonly NavId[] = ['today', 'get-paid', 'stock']

/** Primary intents that the bottom bar could not seat. Rendered first under More. */
export const MOBILE_OVERFLOW_PRIMARY: readonly NavItemContract[] = PRIMARY_CONTRACT.filter(
  (i) => !MOBILE_TAB_IDS.includes(i.id),
)

export const SYNC_INTERVAL_MS = 30_000

// ─── Command palette ───────────────────────────────────────────────────────
// Same vocabulary as navigation, without repeating a destination. The extra
// entries are *actions*, not places, which is why they are not in NAV_CONTRACT.

export interface CommandItemContract {
  id: string
  labelKey: string
  descriptionKey: string
  icon: string
  shortcut: string
  path: string
}

/** Actions — each maps onto a real capability via a query parameter. */
const COMMAND_ACTIONS: readonly CommandItemContract[] = [
  {
    id: 'record-sale',
    labelKey: 'nav.recordSale',
    descriptionKey: 'nav.recordSale_description',
    icon: '🧾',
    shortcut: '',
    path: '/invoices/new?type=sale',
  },
  {
    id: 'record-purchase',
    labelKey: 'nav.recordPurchase',
    descriptionKey: 'nav.recordPurchase_description',
    icon: '🛍️',
    shortcut: '',
    path: '/invoices/new?type=purchase',
  },
  {
    id: 'add-buyer',
    labelKey: 'nav.addBuyer',
    descriptionKey: 'nav.addBuyer_description',
    icon: '👤',
    shortcut: '',
    path: '/customers?add=true',
  },
  {
    id: 'add-product',
    labelKey: 'nav.addProduct',
    descriptionKey: 'nav.addProduct_description',
    icon: '📦',
    shortcut: '',
    path: '/warehouse?add=true',
  },
  {
    id: 'search-customer',
    labelKey: 'nav.searchCustomer',
    descriptionKey: 'nav.searchCustomer_description',
    icon: '🔍',
    shortcut: '',
    path: '/customers?q=',
  },
  {
    id: 'search-product',
    labelKey: 'nav.searchProduct',
    descriptionKey: 'nav.searchProduct_description',
    icon: '🔎',
    shortcut: '',
    path: '/warehouse?q=',
  },
]

export const COMMAND_CONTRACT: readonly CommandItemContract[] = [
  ...NAV_CONTRACT.map((item) => ({
    id: item.id as string,
    labelKey: item.labelKey,
    descriptionKey: item.descriptionKey,
    icon: item.emoji,
    shortcut: item.id === 'sell' ? 'N' : '',
    path: item.path,
  })),
  ...COMMAND_ACTIONS,
]

// ============================================================================
// Applying a user's visibility profile to the navigation.
//
// The ORDER these two arguments are applied in is the whole point, and it is
// the same order the server uses:
//
//   1. `authorized` — what the person MAY reach. Comes from the server's
//      authorization core and is the gate.
//   2. `hidden` — what they have chosen not to see. A preference.
//
// `hidden` can only ever REMOVE from `authorized`. There is deliberately no
// parameter that adds a destination: un-hiding something the server did not
// authorize must not make it appear, or a UI preference becomes a way around
// authorization.
// ============================================================================

/**
 * The destinations to render, given what the server authorized and what the
 * user has hidden.
 *
 * Contract order is preserved: navigation that reshuffles itself as people
 * hide things is navigation nobody can build muscle memory for.
 */
export function visibleNavItems(
  items: readonly NavItemContract[],
  authorized: readonly NavId[],
  hidden: readonly NavId[] = [],
): NavItemContract[] {
  const allowed = new Set(authorized)
  const suppressed = new Set(hidden)

  return items.filter((item) => allowed.has(item.id) && !suppressed.has(item.id))
}

/** The same, for the grouped "more" menu. Empty groups drop out entirely. */
export function visibleNavGroups(
  groups: readonly NavGroupContract[],
  authorized: readonly NavId[],
  hidden: readonly NavId[] = [],
): NavGroupContract[] {
  return groups
    .map((group) => ({ ...group, items: visibleNavItems(group.items, authorized, hidden) }))
    .filter((group) => group.items.length > 0)
}

/**
 * How many destinations a device should render at once, given its budget.
 *
 * The overflow is NOT dropped — it moves into the "more" menu. A destination
 * that silently disappeared on a slow phone would be indistinguishable from a
 * permission the user does not have.
 */
export function splitForBudget<T>(
  items: readonly T[],
  maxVisible: number,
): { visible: T[]; overflow: T[] } {
  if (maxVisible <= 0) return { visible: [], overflow: [...items] }
  return { visible: items.slice(0, maxVisible), overflow: items.slice(maxVisible) }
}

// ─── Per-member page locks ───────────────────────────────────────────────────
//
// The owner can take whole modules away from one person (backend
// PERMISSION_MODULES keys; docs/member-module-blocks-migration.sql). Each
// destination belongs to at most one module; a destination with none — home,
// settings, sync, conflicts — is never locked, because a person must always be
// able to land somewhere, and to finish syncing work done offline.
//
// This only decides what the menu SHOWS. The server enforces the same blocks on
// every request, so a locked page opened by URL answers 403 either way.
export const NAV_MODULE: Readonly<Record<string, string>> = {
  '/invoices': 'invoices',
  '/promotions': 'invoices',
  '/customers': 'parties',
  '/campaigns': 'parties',
  '/till': 'payments',
  '/warehouse': 'inventory',
  '/expiry': 'inventory',
  '/manufacturing': 'inventory',
  '/accounting': 'accounting',
  '/bank': 'accounting',
  '/assets': 'accounting',
  '/budgets': 'budgets',
  '/team-and-payroll': 'people',
  '/timesheets': 'people',
  '/governance': 'workspace',
  '/data-migration': 'workspace',
}

/**
 * Whether an address the person is AT belongs to a module they may not open.
 *
 * `isNavLocked` answers for a menu destination (`/invoices`); a person can be
 * at `/invoices/new` or `/customers/<id>`. The page is the first segment. The
 * caller strips the locale: the web serves `/fa/invoices`, the others
 * `/invoices`.
 */
export function isRouteDenied(pathname: string, deniedModules: readonly string[]): boolean {
  if (deniedModules.length === 0) return false
  const first = (pathname.split('?')[0] ?? '').split('/').filter(Boolean)[0]
  return first !== undefined && isNavLocked(`/${first}`, deniedModules)
}

/**
 * Whether this path is an onboarding route (e.g. `/onboarding`, `/fa/onboarding`).
 * The onboarding route is used to bootstrap/create the initial workspace and
 * must be allowed to render when no workspace has been provisioned yet.
 */
export function isOnboardingRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  const bare = pathname.split(/[?#]/)[0]?.replace(/^\/(fa|af|en)(?=\/|$)/, '') ?? ''
  return bare === '/onboarding' || bare.startsWith('/onboarding/')
}

/**
 * Pages switched OFF for everyone, for now (owner's order): the app marketplace
 * and the market seller shop.
 *
 * ⚠️ THIS IS A SWITCH, NOT A DELETION. The pages, containers, API routes, SQL and
 * translations all stay; only the doors are closed — the menu, the settings hub
 * sections and the page itself (which redirects). To turn a feature back on,
 * remove its path from this list.
 */
export const DISABLED_PAGES: readonly string[] = ['/market-seller', '/marketplace']

/**
 * Parts of a page that stays open, switched off the same way. «توسعه‌دهندگان»
 * (keys, webhooks, sandbox, AI assistants) is open; its website-selling panel and
 * «برنامه‌های متصل (OAuth)» are not.
 */
export const DISABLED_PANELS: readonly string[] = ['developers/storefront', 'developers/oauth']

export function isPanelDisabled(panel: string): boolean {
  return DISABLED_PANELS.includes(panel)
}

/** Whether this address (menu destination or the page the person is at) is switched off. */
export function isPageDisabled(path: string): boolean {
  const first = (path.split('?')[0] ?? '').split('/').filter(Boolean)[0]
  return first !== undefined && DISABLED_PAGES.includes(`/${first}`)
}

/** Whether this destination is locked for someone with these blocked modules. */
export function isNavLocked(path: string, blockedModules: readonly string[]): boolean {
  if (isPageDisabled(path)) return true
  if (blockedModules.length === 0) return false
  const bare = path.split('?')[0] ?? path
  const module = NAV_MODULE[bare]
  return module !== undefined && blockedModules.includes(module)
}

/** Spec §2 / §16.5: The 8 primary shell sections. */
export const PRIMARY_SECTIONS = [
  'overview',
  'work',
  'sales_orders',
  'inventory_supply',
  'people_customers',
  'money',
  'insights',
  'control',
] as const

export type PrimarySectionId = (typeof PRIMARY_SECTIONS)[number]

export const NAV_PRIMARY_SECTION: Readonly<Record<NavId, PrimarySectionId>> = {
  today: 'overview',
  sell: 'sales_orders',
  'get-paid': 'sales_orders',
  till: 'sales_orders',
  stock: 'inventory_supply',
  money: 'money',
  buyers: 'people_customers',
  coworkers: 'people_customers',
  production: 'work',
  approvals: 'control',
  billing: 'control',
  'market-seller': 'sales_orders',
  'public-experience': 'sales_orders',
  'table-service': 'sales_orders',
  rolls: 'inventory_supply',
  'advanced-engines': 'control',
  analysis: 'insights',
  governance: 'control',
  'data-and-sync': 'control',
  settings: 'control',
  history: 'control',
  events: 'control',
  sync: 'control',
  assistant: 'insights',
}

export const ROLE_HOME_PATHS: Readonly<Record<string, string>> = {
  owner: '/dashboard',
  manager: '/dashboard',
  accountant: '/accounting',
  cashier: '/till',
  warehouse: '/warehouse',
  technician: '/operations',
  driver: '/operations',
}

export function resolveRoleHomePath(role: string | null | undefined): string {
  if (!role) return '/dashboard'
  return ROLE_HOME_PATHS[role.toLowerCase()] ?? '/dashboard'
}
