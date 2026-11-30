// ============================================
// backend/src/middleware/profile-capability.middleware.ts
//
// The SECOND half of an authorization for an optional capability.
//
//   requireCapability('product.write')         — may this PERSON do it?      (role)
//   requireProfileCapability('variants')       — is it ON in this BUSINESS?  (profile)
//
// Both must hold (owner decision D4 = B). The profile never grants a
// permission, and a permission never switches a capability on.
//
// A workspace that has not declared a profile is never restricted: this is
// what keeps every existing business working. The check reads the SERVER's
// copy of the profile — nothing the device or the browser sent.
//
// Runs AFTER `requireWorkspaceContext`.
// ============================================

import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  isUsableCapability,
  profileAllowsCapability,
  requestedCapabilitiesForTypes,
  type CapabilityKey,
} from '@hisabche/validation'

import { workspaceProfileOf } from '../services/workspace-profile'

export async function verifyWorkspaceProfileCapability(
  request: FastifyRequest,
  reply: FastifyReply,
  capabilities: CapabilityKey | readonly CapabilityKey[],
): Promise<boolean> {
  const tenancy = request.tenancy
  const list = Array.isArray(capabilities) ? capabilities : [capabilities]
  if (!tenancy) {
    request.log.error(
      { capabilities: list, url: request.url },
      'requireProfileCapability ran without a tenancy context',
    )
    await reply.status(500).send({ error: 'Internal Server Error' })
    return false
  }

  const workspace = await workspaceProfileOf(tenancy.workspaceId)
  if (!workspace.declared) return true
  if (
    list.some((capability) =>
      profileAllowsCapability(workspace.profile, capability, {
        declared: workspace.declared,
        businessTypes: workspace.types,
        // V8 (30 Nov 2026): the SERVER never grants from `requestedCapabilities`.
        // Only a capability the trade has proven end to end (enabled) authorizes
        // an API call. The screens and the local engine keep the presentation
        // surface; this is the one place that must stay strict.
        surface: 'server',
      }),
    )
  ) {
    return true
  }

  const denied = list[0]
  const requestedOnly =
    isUsableCapability(denied) && requestedCapabilitiesForTypes(workspace.types).includes(denied)
  await reply.status(403).send({
    error: 'CAPABILITY_NOT_ENABLED',
    code: 'CAPABILITY_NOT_ENABLED',
    capability: denied,
    // REQUESTED: the trade needs it, the chain is not proven (or has no route yet).
    // DISABLED: the trade never asked for it.
    state: requestedOnly ? 'REQUESTED' : 'DISABLED',
  })
  return false
}

export function requireAnyProfileCapability(capabilities: readonly CapabilityKey[]) {
  return async function requireAnyCapabilityOn(request: FastifyRequest, reply: FastifyReply) {
    const allowed = await verifyWorkspaceProfileCapability(request, reply, capabilities)
    if (!allowed) return reply
    return undefined
  }
}

export function requireProfileCapability(capability: CapabilityKey) {
  return requireAnyProfileCapability([capability])
}
