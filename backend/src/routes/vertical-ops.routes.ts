// ============================================
// backend/src/routes/vertical-ops.routes.ts
//
// Fastify routes for the 13 specialized single-core capabilities.
//
// V8 Wave 1 (30 Nov 2026): the whole family used to be authorized by
// `invoice.read` / `invoice.create`. A clinical note, a health-data access event
// and a pharmacy prescription are not sales documents, so a cashier who could
// read an invoice could also read a patient chart. Each capability now resolves
// its own permission, and the record's own capability decides a PATCH.
// ============================================

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  SPECIALIZED_VERTICAL_CAPABILITIES,
  createVerticalOpSchema,
  profileAllowsCapability,
  specializedVerticalCapabilitySchema,
  updateVerticalOpStatusSchema,
  type SpecializedVerticalCapability,
} from '@hisabche/validation'
import { sendFailure } from '../errors/http-failure'
import { authenticate } from '../middleware/auth.middleware'
import { verifyWorkspaceProfileCapability } from '../middleware/profile-capability.middleware'
import { requireWorkspaceContext } from '../middleware/workspace.middleware'
import { holds, minRoleFor, type Capability } from '../services/authorization'
import { verticalOpsService } from '../services/vertical-ops.service'
import { workspaceProfileOf } from '../services/workspace-profile'

// The nine commercial verticals are ordinary sales records and keep the
// invoice permission they have always had. The four protected verticals do not.
const READ_PERMISSION: Readonly<Record<SpecializedVerticalCapability, Capability>> = {
  room_nights: 'invoice.read',
  pharmacy_prescription: 'pharmacy.prescription.read',
  pharmacy_dispensing: 'pharmacy.dispense',
  insurance_claims: 'invoice.read',
  optical_prescription: 'invoice.read',
  lens_order: 'invoice.read',
  laundry_item_tracking: 'invoice.read',
  fuel_tank_reconciliation: 'invoice.read',
  print_job: 'invoice.read',
  travel_booking: 'invoice.read',
  supplier_settlement: 'invoice.read',
  clinical_record: 'clinical.read',
  health_data_access: 'health_data.audit',
}

const WRITE_PERMISSION: Readonly<Record<SpecializedVerticalCapability, Capability>> = {
  room_nights: 'invoice.create',
  pharmacy_prescription: 'pharmacy.prescription.write',
  pharmacy_dispensing: 'pharmacy.dispense',
  insurance_claims: 'invoice.create',
  optical_prescription: 'invoice.create',
  lens_order: 'invoice.create',
  laundry_item_tracking: 'invoice.create',
  fuel_tank_reconciliation: 'invoice.create',
  print_job: 'invoice.create',
  travel_booking: 'invoice.create',
  supplier_settlement: 'invoice.create',
  clinical_record: 'clinical.write',
  health_data_access: 'health_data.audit',
}

/**
 * Refuse the request unless the caller's role holds the record's own permission.
 *
 * Returns `true` when the request may continue. The 403 names the missing
 * capability and the role that holds it, the same shape `requireCapability`
 * produces, so the client can explain the refusal instead of showing
 * «ForbiddenError».
 */
function requireRecordPermission(
  request: FastifyRequest,
  reply: FastifyReply,
  capability: Capability,
): boolean {
  const tenancy = request.tenancy
  if (!tenancy) {
    request.log.error(
      { capability, url: request.url },
      'vertical-ops authorization ran without a tenancy context',
    )
    void reply.status(500).send({ error: 'Internal Server Error' })
    return false
  }
  if (holds(tenancy, capability)) return true

  void reply.status(403).send({
    error: 'Forbidden',
    code: 'CAPABILITY_REQUIRED',
    capability,
    role: tenancy.role,
    requiredRole: minRoleFor(capability),
  })
  return false
}

export async function verticalOpsRoutes(fastify: FastifyInstance) {
  // No broad permission in the preHandler: the body or the stored record decides
  // which permission applies, and a preHandler cannot see either.
  const read = [authenticate, requireWorkspaceContext]
  const write = [authenticate, requireWorkspaceContext]

  fastify.get(
    '/api/vertical-ops',
    { preHandler: read },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const q = request.query as { capabilityKey?: unknown }
        const capabilityKey =
          typeof q.capabilityKey === 'string' && q.capabilityKey.length > 0
            ? specializedVerticalCapabilitySchema.parse(q.capabilityKey)
            : undefined

        if (capabilityKey) {
          if (!requireRecordPermission(request, reply, READ_PERMISSION[capabilityKey])) {
            return reply
          }
          const allowed = await verifyWorkspaceProfileCapability(request, reply, capabilityKey)
          if (!allowed) return reply
          const rows = await verticalOpsService.list(request.tenancy, capabilityKey)
          return reply.send({ data: rows })
        }

        // Unfiltered list: only the capabilities this person may read, and only
        // the ones the business profile has switched on. A clinic manager with
        // invoice.read must not see a pharmacy row that happens to exist.
        const readable = SPECIALIZED_VERTICAL_CAPABILITIES.filter((capability) =>
          holds(request.tenancy, READ_PERMISSION[capability]),
        )
        if (readable.length === 0) {
          if (!requireRecordPermission(request, reply, 'invoice.read')) return reply
        }

        const allowed = await verifyWorkspaceProfileCapability(request, reply, readable)
        if (!allowed) return reply

        const workspace = await workspaceProfileOf(request.tenancy.workspaceId)
        const visible = readable.filter(
          (capability) =>
            !workspace.declared ||
            profileAllowsCapability(workspace.profile, capability, {
              declared: workspace.declared,
              businessTypes: workspace.types,
              surface: 'server',
            }),
        )

        const rows = await verticalOpsService.list(request.tenancy)
        return reply.send({
          data: rows.filter((row) => visible.includes(row.capabilityKey)),
        })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to read vertical operations')
      }
    },
  )

  fastify.post(
    '/api/vertical-ops',
    { preHandler: write },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = createVerticalOpSchema.parse(request.body)
        if (!requireRecordPermission(request, reply, WRITE_PERMISSION[body.capabilityKey])) {
          return reply
        }
        const allowed = await verifyWorkspaceProfileCapability(request, reply, body.capabilityKey)
        if (!allowed) return reply
        const created = await verticalOpsService.record(request.tenancy, body)
        return reply.status(201).send({ data: created })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to record vertical operation')
      }
    },
  )

  fastify.patch(
    '/api/vertical-ops/:id',
    { preHandler: write },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = request.params as { id: string }
        // V8 Wave 1: resolve the record inside THIS workspace first. A foreign id is
        // 404 before any capability answer, so cross-tenant existence never leaks.
        const record = await verticalOpsService.recordById(request.tenancy, id)
        if (!record) {
          return reply
            .status(404)
            .send({ error: 'Vertical operation record not found', code: 'NOT_FOUND' })
        }
        // …then authorize on the capability the RECORD carries, not on the union of
        // the thirteen (an any-of check let a clinic workspace patch a pharmacy row).
        if (!requireRecordPermission(request, reply, WRITE_PERMISSION[record.capabilityKey])) {
          return reply
        }
        const allowed = await verifyWorkspaceProfileCapability(request, reply, record.capabilityKey)
        if (!allowed) return reply
        const body = updateVerticalOpStatusSchema.parse(request.body)
        const updated = await verticalOpsService.updateStatus(
          request.tenancy,
          id,
          body.status,
          body.notes,
        )
        return reply.send({ data: updated })
      } catch (err) {
        return sendFailure(reply, request.log, err, 'Failed to update vertical operation')
      }
    },
  )
}
