// ============================================
// backend/src/routes/workflow.routes.ts
// Hisabche v1.1 — Workflow & Approval Engine
// 9 endpoints: CRUD workflows + instances + actions
// ============================================

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import {
  createWorkflowSchema,
  updateWorkflowSchema,
  workflowFiltersSchema,
  createWorkflowInstanceSchema,
  instanceFiltersSchema,
  createWorkflowActionSchema,
} from '@hisabche/validation'
import { WorkflowService } from '../services/workflow.service'
import { authenticate } from '../middleware/auth.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { requireCapability } from '../middleware/authorize.middleware'
import { cacheMiddleware, clearCache } from '../middleware/cache.middleware'
import { BaseError } from '../errors/base.error'
import { NotFoundError } from '../errors/database.error'
import { toJsonSchema } from '../utils/json-schema'

export async function workflowRoutes(fastify: FastifyInstance) {
  const workflowService = new WorkflowService()

  /* ═══════════════════════════════════════════════════════════════
     WORKFLOW TEMPLATES
     ═══════════════════════════════════════════════════════════════ */

  // ── POST /api/v1/workflows ──────────────────────────────────
  fastify.post(
    '/api/v1/workflows',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('workflow.manage')],
      schema: {
        body: toJsonSchema(createWorkflowSchema),
        response: { 201: toJsonSchema(z.object({ id: z.string().uuid() })) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const data = createWorkflowSchema.parse(request.body)
        const workflow = await workflowService.createWorkflow(request.tenancy.workspaceId, data)
        // This workspace's keys only (AUDIT-80 #160). `workflows:*` emptied
        // every business's cached workflow list on each create.
        await clearCache(`*workflow*${request.tenancy.workspaceId}*`)
        return reply.code(201).send(workflow)
      } catch (err) {
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to create workflow' })
      }
    },
  )

  // ── GET /api/v1/workflows ───────────────────────────────────
  fastify.get(
    '/api/v1/workflows',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'member', ttl: 120, keyPrefix: 'workflows' }),
      ],
      schema: {
        querystring: toJsonSchema(workflowFiltersSchema),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const filters = workflowFiltersSchema.parse(request.query)
        const result = await workflowService.listWorkflows(request.tenancy.workspaceId, filters)
        return reply.send(result)
      } catch (err) {
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to list workflows' })
      }
    },
  )

  // ── GET /api/v1/workflows/:id ───────────────────────────────
  fastify.get(
    '/api/v1/workflows/:id',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'member', ttl: 120, keyPrefix: 'workflow' }),
      ],
      schema: {
        params: toJsonSchema(z.object({ id: z.string().uuid() })),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const workflow = await workflowService.getWorkflow(request.tenancy.workspaceId, id)
        return reply.send(workflow)
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch workflow' })
      }
    },
  )

  // ── PATCH /api/v1/workflows/:id ─────────────────────────────
  fastify.patch(
    '/api/v1/workflows/:id',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('workflow.manage')],
      schema: {
        params: toJsonSchema(z.object({ id: z.string().uuid() })),
        body: toJsonSchema(updateWorkflowSchema),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const workspaceId = request.tenancy.workspaceId
        const data = updateWorkflowSchema.parse(request.body)
        const workflow = await workflowService.updateWorkflow(workspaceId, id, data)
        await clearCache(`*workflow*${workspaceId}*`)
        return reply.send(workflow)
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to update workflow' })
      }
    },
  )

  // ── DELETE /api/v1/workflows/:id ────────────────────────────
  fastify.delete(
    '/api/v1/workflows/:id',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('workflow.manage')],
      schema: {
        params: toJsonSchema(z.object({ id: z.string().uuid() })),
        response: { 200: toJsonSchema(z.object({ success: z.boolean() })) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const workspaceId = request.tenancy.workspaceId
        await workflowService.deleteWorkflow(workspaceId, id)
        await clearCache(`*workflow*${workspaceId}*`)
        return reply.send({ success: true })
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to delete workflow' })
      }
    },
  )

  /* ═══════════════════════════════════════════════════════════════
     WORKFLOW INSTANCES
     ═══════════════════════════════════════════════════════════════ */

  // ── POST /api/v1/workflows/instances ────────────────────────
  fastify.post(
    '/api/v1/workflows/instances',
    {
      preHandler: [authenticate, requireWorkspaceContext],
      schema: {
        body: toJsonSchema(createWorkflowInstanceSchema),
        response: { 201: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const data = createWorkflowInstanceSchema.parse(request.body)
        const workspaceId = request.tenancy.workspaceId
        const instance = await workflowService.startWorkflow(workspaceId, data)
        await clearCache(`*workflow*${workspaceId}*`)
        return reply.code(201).send(instance)
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to start workflow' })
      }
    },
  )

  // ── GET /api/v1/workflows/instances ─────────────────────────
  fastify.get(
    '/api/v1/workflows/instances',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'member', ttl: 60, keyPrefix: 'workflow-instances' }),
      ],
      schema: {
        querystring: toJsonSchema(instanceFiltersSchema),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const filters = instanceFiltersSchema.parse(request.query)
        const result = await workflowService.listInstances(request.tenancy.workspaceId, filters)
        return reply.send(result)
      } catch (err) {
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to list instances' })
      }
    },
  )

  // ── GET /api/v1/workflows/instances/:id ─────────────────────
  fastify.get(
    '/api/v1/workflows/instances/:id',
    {
      preHandler: [
        authenticate,
        requireWorkspaceContext,
        cacheMiddleware({ scope: 'member', ttl: 60, keyPrefix: 'workflow-instance' }),
      ],
      schema: {
        params: toJsonSchema(z.object({ id: z.string().uuid() })),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const result = await workflowService.getInstance(request.tenancy.workspaceId, id)
        return reply.send(result)
      } catch (err) {
        if (err instanceof NotFoundError) {
          return reply.code(404).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to fetch workflow instance' })
      }
    },
  )

  /* ═══════════════════════════════════════════════════════════════
     WORKFLOW ACTIONS (Approve / Reject)
     ═══════════════════════════════════════════════════════════════ */

  // ── POST /api/v1/workflows/instances/:id/action ─────────────
  fastify.post(
    '/api/v1/workflows/instances/:id/action',
    {
      preHandler: [authenticate, requireWorkspaceContext],
      schema: {
        params: toJsonSchema(z.object({ id: z.string().uuid() })),
        body: toJsonSchema(createWorkflowActionSchema.omit({ instance_id: true })),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const body = createWorkflowActionSchema.omit({ instance_id: true }).parse(request.body)

        // `request.tenancy`, not `request.userId` + `request.userRole`.
        //
        // `userRole` is empty whenever the caller belongs to more than one
        // workspace — the auth middleware refuses to guess which one — so
        // passing it here refused every approval for anyone working across two
        // shops. `tenancy.role` is the role IN the resolved workspace, which
        // is the only role that can answer "may this person approve this".
        const result = await workflowService.performAction(request.tenancy, {
          ...body,
          instance_id: id,
        })

        // ⚠️ AUDIT-80 #160. These keys are `<prefix>:<userId>:<workspaceId>:<url>`
        // (scope 'member', cache.middleware.ts), so `workflow-instance:<id>`
        // matched NOTHING — the approver kept seeing the instance as it was for
        // up to a minute — and `workflow-instances:*` emptied every business's
        // list. One pattern: every workflow key of this workspace.
        await clearCache(`*workflow*${request.tenancy.workspaceId}*`)
        return reply.send(result)
      } catch (err) {
        if (err instanceof z.ZodError) {
          return reply.code(400).send({ error: 'Validation failed', details: err.errors })
        }
        // ✅ FIX: قبلاً ForbiddenError هم به ۵۰۰ سقوط می‌کرد — یعنی حتی
        // اگر سرویس درست 403 پرتاب می‌کرد، کلاینت هیچ‌وقت آن را
        // به‌عنوان "دسترسی ندارید" نمی‌دید.
        // Any operational error carries the right status already — a deleted
        // workflow is a 404, an already-finished one a 409. Collapsing them to
        // 500 made every stale approval button look like a server crash.
        if (err instanceof BaseError && err.isOperational) {
          return reply.code(err.statusCode).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to perform workflow action' })
      }
    },
  )

  // ── POST /api/v1/workflows/instances/:id/rollback ───────────
  fastify.post(
    '/api/v1/workflows/instances/:id/rollback',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('workflow.manage')],
      schema: {
        params: toJsonSchema(z.object({ id: z.string().uuid() })),
        body: toJsonSchema(z.object({ reason: z.string().max(500).optional() }).optional()),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        const body = z.object({ reason: z.string().max(500).optional() }).parse(request.body ?? {})
        const result = await workflowService.rollbackInstance(request.tenancy, id, body.reason)
        await clearCache(`*workflow*${request.tenancy.workspaceId}*`)
        return reply.send(result)
      } catch (err) {
        if (err instanceof BaseError && err.isOperational) {
          return reply.code(err.statusCode).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to rollback workflow instance' })
      }
    },
  )

  // ── POST /api/v1/workflows/instances/archive ────────────────
  fastify.post(
    '/api/v1/workflows/instances/archive',
    {
      preHandler: [authenticate, requireWorkspaceContext, requireCapability('workflow.manage')],
      schema: {
        body: toJsonSchema(
          z.object({ olderThanDays: z.number().int().min(1).max(3650).optional() }).optional(),
        ),
        response: { 200: toJsonSchema(z.any()) },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = z
          .object({ olderThanDays: z.number().int().min(1).max(3650).optional() })
          .parse(request.body ?? {})
        const result = await workflowService.archiveCompletedInstances(
          request.tenancy,
          body.olderThanDays ?? 90,
        )
        await clearCache(`*workflow*${request.tenancy.workspaceId}*`)
        return reply.send(result)
      } catch (err) {
        if (err instanceof BaseError && err.isOperational) {
          return reply.code(err.statusCode).send({ error: err.message })
        }
        fastify.log.error(err)
        return reply.code(500).send({ error: 'Failed to archive completed workflow instances' })
      }
    },
  )

  // V61 B.2.7 «approval policies» was a SECOND approval engine beside this
  // one: no screen used it, no document ever created a request
  // (`createRequestIfRequired` had no caller), and any member could write a
  // policy. Owner decision (12 Nov 2026, V61 open decision 2): one engine —
  // rules + the templates above + /approvals. Its self-approval rule moved to
  // `refusesSelfApproval` (workflow/approval-gate.domain.ts); its thresholds
  // are the template's condition (invoice type + amount in the books' currency).
  // The tables (approval-policy-01) are left untouched; dropping them is a
  // separate decision.
}
