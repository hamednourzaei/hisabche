# Anonymous endpoints — unbounded-work audit (Part C, step 4)

> 5 Dec 2026. Every route under `/api/public/` (the global auth hook skips that prefix; the reviewed list is
> `backend/src/__tests__/storefront-orders.test.ts`). Question per route: can one anonymous request make the server do
> work that grows without a limit (rows read, rows written, files, loops)?
>
> Baseline for all of them: the global limiter, 100 requests/min per IP for anonymous traffic (`index.ts` §6.4).

| Route(s)                                                                              | File                         | Route limit          | Work per request                                           | Verdict                                                             |
| ------------------------------------------------------------------------------------- | ---------------------------- | -------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------- |
| `GET /market/listings`                                                                | market-public.routes.ts      | global               | one page, `limit ≤ 48`, search ≤ 100 chars                 | bounded                                                             |
| `GET /market/sellers/:seller`, `…/listings/:slug`                                     | market-public.routes.ts      | global               | one seller / one listing                                   | bounded                                                             |
| `GET /market/sitemap`                                                                 | market-public.routes.ts      | **10/min (added)**   | paged the whole listings table                             | **was unbounded → capped at 50,000 URLs, `truncated` flag (fixed)** |
| `GET /booking-page/:slug`, `…/slots`, `…/hold`, `…/book`, `GET/POST /booking/:token…` | public-experience.routes.ts  | 30/min               | slots window ≤ 42 days (fixed earlier, 5 Dec)              | bounded                                                             |
| `GET /showcase/:slug`                                                                 | public-experience.routes.ts  | 30/min               | one profile                                                | bounded                                                             |
| `GET /portal/:token`                                                                  | customer-portal.routes.ts    | 30/min               | invoices, payments, orders each `limit(PORTAL_LIST_LIMIT)` | bounded                                                             |
| `GET /invoices/:token`                                                                | invoice-public.routes.ts     | yes                  | one invoice                                                | bounded                                                             |
| `GET/POST /p/:slug…` (9 routes)                                                       | engagement.routes.ts         | 30/min each          | one record per call; zod-capped bodies                     | bounded                                                             |
| `POST /attendance-devices/events`                                                     | attendance-device.routes.ts  | 120/min, body 1.2 MB | ≤ 500 events per batch (`MAX_EVENTS_PER_BATCH`)            | bounded                                                             |
| `GET/POST /attendance/:token…`                                                        | attendance-link.routes.ts    | yes                  | one person's check-in                                      | bounded                                                             |
| `GET /tasks/:token`, `…/status`, `…/customer-outcome`                                 | crm.routes.ts                | yes                  | one task                                                   | bounded                                                             |
| `GET/POST /feedback/:token…`                                                          | campaigns.routes.ts          | global               | one feedback row                                           | bounded                                                             |
| `GET /cms/globals/:locale`, `/cms/pages/:locale/:slug`                                | cms.routes.ts                | global               | one page                                                   | bounded                                                             |
| `GET /deliveries/:token` (new, translator)                                            | project-deliveries.routes.ts | 30/min               | one row update + one signed URL                            | bounded                                                             |
| `/v1`, `/v1/catalog/qr-whatsapp`                                                      | storefront.routes.ts         | yes                  | publishable-key scoped pages                               | bounded                                                             |
| `GET /offline/licence-key`                                                            | admin-offline.routes.ts      | global               | one public key                                             | bounded                                                             |

## Result

- One unbounded read found and fixed: the marketplace sitemap (`MARKET_SITEMAP_MAX_URLS = 50,000`, route limit 10/min,
  `truncated: true` when the cap stops it). Test: `goods-marketplace.test.ts`.
- One new public route registered in the reviewed list: `GET /api/public/deliveries/:token`.

## Not claimed

- This is a code reading of each route's limit and read shape, not a load test.
- `cms` and `campaigns` rely on the global per-IP limit only; they read one row per request, so a route limit was not
  added.
