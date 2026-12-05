// ============================================
// backend/src/routes/product.routes.ts
// FIXED: Cache invalidation with userId
// ============================================

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import {
  buildBarcodeLabelHtml,
  buildBarcodeLabelZpl,
  flagFilter,
  createProductSchema,
  updateProductSchema,
  stockWasteSchema,
  unitSchema,
} from '@hisabche/validation'
import { ProductService } from '../services/product.service'
import {
  IdempotencyUnavailableError,
  readClientRequestId,
  sendCreated,
} from '../utils/client-request'
import { StockHistoryService } from '../services/inventory/stock-history.service'
import { authenticate } from '../middleware/auth.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { ConflictError, NotFoundError } from '../errors/database.error'
import { sendFailure } from '../errors/http-failure'
import { ValidationError } from '../errors/validation.error'
import { ForbiddenError } from '../errors/auth.error'
import { invalidateMoneyCaches } from '../utils/money-cache'
import { cacheMiddleware, clearCache } from '../middleware/cache.middleware'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Which field a product refusal is about, so the form can point at it. */
const REFUSAL_FIELD: Record<string, string> = {
  PRODUCT_WAREHOUSE_REQUIRED: 'warehouseId',
  PRODUCT_WAREHOUSE_NOT_FOUND: 'warehouseId',
  PRODUCT_QUANTITY_INVALID: 'quantity',
}

/** The body of PATCH /api/products/:id — the id comes from the URL, not the body. */
const updateBodySchema = updateProductSchema.omit({ id: true })

/**
 * A body the shared product schema refuses (a negative price, a length out of
 * range, a name missing): 400 with each field path, before the service runs.
 * The route used to cast the body unchecked (gap found 5 Dec 2026).
 */
function sendInvalidBody(reply: FastifyReply, error: z.ZodError) {
  return reply.code(400).send({
    error: 'VALIDATION_ERROR',
    code: 'VALIDATION_ERROR',
    message: 'VALIDATION_ERROR',
    details: error.issues.map((issue) => ({ path: issue.path, message: issue.message })),
  })
}

function sendRefusal(reply: FastifyReply, err: ValidationError) {
  const field = REFUSAL_FIELD[err.message]
  return reply.code(400).send({
    error: err.message,
    code: err.message,
    message: err.message,
    ...(field ? { details: [{ path: [field], message: err.message }] } : {}),
  })
}

export async function productRoutes(fastify: FastifyInstance) {
  const productService = new ProductService()
  const stockHistoryService = new StockHistoryService()

  // ─── GET /api/products ──────────────────────────────────
  fastify.get(
    '/api/products',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'workspace', ttl: 60, keyPrefix: 'products' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const query = request.query as Record<string, string | undefined>

        const page = query.page ? parseInt(query.page, 10) : 1
        const limit = query.limit ? parseInt(query.limit, 10) : 20
        const search = query.search || ''
        const sortBy = query.sortBy || 'created_at'
        const sortDirection = query.sortDirection === 'asc' ? 'asc' : 'desc'

        // requireWorkspaceContext has already answered 401/403 for a caller
        // without an authorized workspace, so `tenancy` is present.
        const result = await productService.list(request.tenancy, {
          page: Math.max(1, page),
          limit: Math.min(100, Math.max(1, limit)),
          search,
          sortBy,
          sortDirection,
          category: query.category,
          minPrice: query.minPrice ? parseFloat(query.minPrice) : undefined,
          maxPrice: query.maxPrice ? parseFloat(query.maxPrice) : undefined,
          isActive: flagFilter(query.isActive),
          // ⚠️ THREE STATES, NOT TWO. This was `query.lowStock === 'true'`,
          // which turned an ABSENT parameter into `false` — and the service
          // reads `false` as «only products ABOVE their minimum». So every
          // plain list request hid every low, empty and negative product: the
          // warehouse page silently dropped exactly the items that needed
          // attention, while their own detail URLs still worked.
          lowStock: flagFilter(query.lowStock),
          barcode: query.barcode,
          includeSummary: flagFilter(query.includeSummary) === true ? true : undefined,
          // A warehouse id, checked by the service: this workspace's and one
          // this member may use. Anything that is not a uuid is not a scope.
          warehouseId: UUID.test(String(query.warehouseId ?? '')) ? query.warehouseId : undefined,
        })

        return reply.send(result)
      } catch (err) {
        if (err instanceof ValidationError) return sendRefusal(reply, err)
        if (err instanceof ForbiddenError) {
          return reply
            .code(403)
            .send({ error: err.message, code: err.message, message: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({
          error: 'Failed to fetch products',
          message: err instanceof Error ? err.message : 'Unknown error',
        })
      }
    },
  )

  // ─── GET /api/products/by-barcode/:code ────────────────
  //
  // The scanner's lookup. Exact match, never cached (a price must be current),
  // and three distinct answers: 200 found, 409 ambiguous (the cashier picks —
  // never silently the first), 404 unknown. A failed query is a 500, never a
  // 404: «unknown barcode» invites creating a product that already exists.
  // Declared before /:id so the static segment wins.
  // The categories this business has used. Declared before /:id so the
  // static segment wins.
  fastify.get(
    '/api/products/categories',
    { preHandler: [authenticate, requireWorkspaceContext] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        return reply.send({ categories: await productService.categories(request.tenancy) })
      } catch (err) {
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to read product categories' })
      }
    },
  )

  fastify.get(
    '/api/products/by-barcode/:code',
    { preHandler: [authenticate, requireWorkspaceContext] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { code } = request.params as { code: string }
      try {
        const result = await productService.lookupByBarcode(request.tenancy, code)
        reply.header('cache-control', 'no-store')
        // `unit`: an extra code that sells in its own unit (the carton's code).
        if (result.status === 'found') {
          return reply.send(
            result.unit
              ? { product: result.product, unit: result.unit }
              : { product: result.product },
          )
        }
        if (result.status === 'ambiguous') {
          return reply.code(409).send({
            error: 'BARCODE_AMBIGUOUS',
            code: 'BARCODE_AMBIGUOUS',
            products: result.products,
          })
        }
        return reply.code(404).send({ error: 'BARCODE_NOT_FOUND', code: 'BARCODE_NOT_FOUND' })
      } catch (err) {
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to look up barcode' })
      }
    },
  )

  // ─── Extra barcodes of a product (docs/product-barcodes-migration.sql) ───
  const barcodeBody = z.object({
    barcode: z.string().trim().min(1).max(128),
    // A unit the product model knows. Not «custom»: that carries a free label
    // and no conversion, so «this code sells a custom» would mean nothing.
    unit: unitSchema.exclude(['custom']).nullable().optional(),
  })
  const barcodeFailure = (reply: FastifyReply, err: unknown, fallback: string) => {
    if (err instanceof z.ZodError) {
      return reply.code(400).send({ error: 'Validation failed', details: err.errors })
    }
    if (err instanceof ConflictError && err.message === 'BARCODE_TAKEN') {
      return reply.code(409).send({
        error: 'BARCODE_TAKEN',
        code: 'BARCODE_TAKEN',
        message: 'BARCODE_TAKEN',
        details: [{ path: ['barcode'], message: 'BARCODE_TAKEN' }],
      })
    }
    if (err instanceof ConflictError) {
      return reply.code(409).send({ error: err.message, code: err.message })
    }
    if (err instanceof NotFoundError) return reply.code(404).send({ error: err.message })
    fastify.log.error(err)
    return reply.code(500).send({ error: fallback })
  }

  fastify.get(
    '/api/products/:id/barcodes',
    { preHandler: [authenticate, requireWorkspaceContext] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        return reply.send({ barcodes: await productService.listBarcodes(request.tenancy, id) })
      } catch (err) {
        return barcodeFailure(reply, err, 'Failed to read barcodes')
      }
    },
  )

  fastify.post(
    '/api/products/:id/barcodes',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const body = barcodeBody.parse(request.body)
        const created = await productService.addBarcode(request.tenancy, id, body)
        await clearCache(`products:${request.tenancy.workspaceId}:*`)
        return reply.code(201).send(created)
      } catch (err) {
        return barcodeFailure(reply, err, 'Failed to add the barcode')
      }
    },
  )

  fastify.delete(
    '/api/products/:id/barcodes/:barcodeId',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id, barcodeId } = request.params as { id: string; barcodeId: string }
        await productService.removeBarcode(request.tenancy, id, barcodeId)
        await clearCache(`products:${request.tenancy.workspaceId}:*`)
        return reply.code(204).send()
      } catch (err) {
        return barcodeFailure(reply, err, 'Failed to remove the barcode')
      }
    },
  )

  // ─── GET /api/products/:id ─────────────────────────────
  fastify.get(
    '/api/products/:id',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'workspace', ttl: 120, keyPrefix: 'product' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const product = await productService.getById(id, request.tenancy)
        return reply.send(product)
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch product' })
      }
    },
  )

  // ─── POST /api/products ─────────────────────────────────
  fastify.post(
    '/api/products',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = createProductSchema.safeParse(request.body)
        if (!parsed.success) return sendInvalidBody(reply, parsed.error)
        const body = parsed.data
        const { workspaceId } = request.tenancy
        const product = await productService.create(request.tenancy, body, {
          clientRequestId: readClientRequestId(request),
        })

        // Opening stock moves the stock figures and their value: every cached
        // view of them goes (money-cache.ts owns the key shapes).
        await invalidateMoneyCaches(workspaceId)

        return sendCreated(reply, product)
      } catch (err) {
        // Another product in this workspace already carries this barcode.
        // Named by field so the form takes the cashier straight to it.
        if (err instanceof ConflictError && err.message === 'BARCODE_TAKEN') {
          return reply.code(409).send({
            error: 'BARCODE_TAKEN',
            code: 'BARCODE_TAKEN',
            message: 'BARCODE_TAKEN',
            details: [{ path: ['barcode'], message: 'BARCODE_TAKEN' }],
          })
        }
        if (err instanceof ValidationError) return sendRefusal(reply, err)
        if (err instanceof IdempotencyUnavailableError) {
          return reply.code(503).send({ error: err.message, code: err.code })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to create product' })
      }
    },
  )

  // ─── PATCH /api/products/:id ────────────────────────────
  fastify.patch(
    '/api/products/:id',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const parsed = updateBodySchema.safeParse(request.body)
        if (!parsed.success) return sendInvalidBody(reply, parsed.error)
        const body = { ...parsed.data, id }
        const { workspaceId } = request.tenancy
        const product = await productService.update(id, request.tenancy, body)

        // ⚠️ `product:<ws>:<id>` matched NOTHING: the middleware keys the page
        // as `product:<ws>:/api/products/<id>`, so after a stock edit the
        // product page served the old quantity for two minutes. The one place
        // that knows the key shapes clears them (BUG-008, BUG-080).
        await invalidateMoneyCaches(workspaceId)

        return reply.send(product)
      } catch (err) {
        // Another product in this workspace already carries this barcode.
        // Named by field so the form takes the cashier straight to it.
        if (err instanceof ConflictError && err.message === 'BARCODE_TAKEN') {
          return reply.code(409).send({
            error: 'BARCODE_TAKEN',
            code: 'BARCODE_TAKEN',
            message: 'BARCODE_TAKEN',
            details: [{ path: ['barcode'], message: 'BARCODE_TAKEN' }],
          })
        }
        // A rule refused the edit (which warehouse, a bad quantity): a 400
        // with its reason — it used to fall through to a bare 500.
        if (err instanceof ValidationError) return sendRefusal(reply, err)
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to update product' })
      }
    },
  )

  // ─── POST /api/products/:id/waste ───────────────────────
  // «ثبت ضایعات»: goods that left without a sale, with their reason
  // (ProductService#recordWaste). Same permission as editing the stock.
  fastify.post(
    '/api/products/:id/waste',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        if (!UUID.test(id)) return reply.code(400).send({ error: 'Invalid product id' })
        const body = stockWasteSchema.parse(request.body)
        const result = await productService.recordWaste(id, request.tenancy, body)
        await invalidateMoneyCaches(request.tenancy.workspaceId)
        return reply.send(result)
      } catch (err) {
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        if (err instanceof ValidationError) return sendRefusal(reply, err)
        if (err instanceof NotFoundError) return reply.code(404).send({ error: err.message })
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to record the waste' })
      }
    },
  )

  // ─── DELETE /api/products/:id ───────────────────────────
  fastify.delete(
    '/api/products/:id',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const { workspaceId } = request.tenancy
        await productService.delete(id, request.tenancy)

        // Same as an edit: the hand-built `product:<ws>:<id>` matched nothing.
        await invalidateMoneyCaches(workspaceId)

        return reply.code(204).send()
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        if (err instanceof ConflictError) {
          // In use (sales / stock history): the code tells the client why.
          return reply.code(409).send({ error: err.message, code: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to delete product' })
      }
    },
  )

  // ─── GET /api/products/:id/stock-history ────────────────
  //
  // H4 — how this product's on-hand figure got to be what it is.
  //
  // Phase C made `stock_movements` the source of truth for quantity, and
  // nothing exposed them: the number users argue with most had no explanation
  // anywhere in the product.
  //
  // Uncached. An arrival or a sale changes this answer, and a stale history is
  // worse than a slow one when someone is checking why a count is wrong.
  fastify.get(
    '/api/products/:id/stock-history',
    {
      preHandler: [authenticate, requireWorkspaceContext],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const { limit } = request.query as { limit?: string }
        return reply.send(await stockHistoryService.get(request.tenancy, id, Number(limit) || 200))
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: 'Product not found' })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch the stock history' })
      }
    },
  )

  // ─── GET /api/products/low-stock ────────────────────────
  fastify.get(
    '/api/products/low-stock',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'workspace', ttl: 60, keyPrefix: 'low-stock' }),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const products = await productService.getLowStock(request.tenancy)
        return reply.send(products)
      } catch (err) {
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch low stock products' })
      }
    },
  )

  // V61 B.2.8 — Product bundles / kits. A bundle's components, replaced as one
  // list in one transaction (`product_bundle_set_items`); an empty list makes the
  // product a standard one again.
  fastify.get(
    '/api/products/:id/bundle-items',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const { bundlesConsignmentCommissionService } =
          await import('../services/commerce/bundles-consignment-commission.service')
        return reply.send({
          data: await bundlesConsignmentCommissionService.getBundleItems(request.tenancy, id),
        })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to load bundle items')
      }
    },
  )

  fastify.put(
    '/api/products/:id/bundle-items',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const { upsertBundleItemsSchema } = await import('@hisabche/validation')
        const body = upsertBundleItemsSchema.parse(request.body)
        const { bundlesConsignmentCommissionService } =
          await import('../services/commerce/bundles-consignment-commission.service')
        const data = await bundlesConsignmentCommissionService.setBundleItems(
          request.tenancy,
          id,
          body.items,
        )
        await clearCache(`products:${request.tenancy.workspaceId}:*`)
        return reply.send({ data })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to update bundle items')
      }
    },
  )

  // V61 B.2.21 & B.2.23 — Data-level translations & field-level permissions
  fastify.patch(
    '/api/products/:id/translations',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.write')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const translations = z
          .object({
            fa: z.string().trim().max(200).optional(),
            af: z.string().trim().max(200).optional(),
            en: z.string().trim().max(200).optional(),
          })
          .strict()
          .parse(request.body)
        const { supabase } = await import('../db')
        const { data, error } = await supabase
          .from('products')
          .update({ translations, updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('workspace_id', request.tenancy.workspaceId)
          .select('id, name, translations')
          .maybeSingle()
        // A failed write is a 500, not «no such product» (lesson 3).
        if (error) throw error
        if (!data) throw new NotFoundError('Product')
        return reply.send({ data })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to update translations')
      }
    },
  )

  // G60: Thermal ZPL & printable HTML barcode label generation on the shared product core
  fastify.post(
    '/api/products/:id/barcode-label',
    { preHandler: [authenticate, requireWorkspaceContext, requireCapability('product.read')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params)
        const body = z
          .object({
            title: z.string().trim().min(1).max(120),
            barcode: z.string().trim().min(1).max(80),
            priceLabel: z.string().trim().min(1).max(40),
            sku: z.string().trim().max(40).optional(),
            variantLabel: z.string().trim().max(60).optional(),
            expiryDate: z.string().trim().max(20).optional(),
          })
          .strict()
          .parse(request.body)
        const input = {
          title: body.title,
          barcode: body.barcode,
          priceLabel: body.priceLabel,
          ...(body.sku !== undefined ? { sku: body.sku } : {}),
          ...(body.variantLabel !== undefined ? { variantLabel: body.variantLabel } : {}),
          ...(body.expiryDate !== undefined ? { expiryDate: body.expiryDate } : {}),
        }
        return reply.send({
          data: {
            productId: id,
            zpl: buildBarcodeLabelZpl(input),
            html: buildBarcodeLabelHtml(input),
          },
        })
      } catch (err) {
        return sendFailure(reply, fastify.log, err, 'Failed to generate barcode label')
      }
    },
  )

  // ⚠️ V61 audit (12 Nov 2026): «GET /api/products/redacted» was removed. It
  // selected `products.cost_price` (no such column: every call was a 500), had no
  // caller, and redacted by `product.cost.read` — a capability that does not
  // exist (the real one is `inventory.cost.read`). Field-level hiding of buy
  // prices belongs on the product list everyone already uses, not a second list.
}

export default productRoutes
