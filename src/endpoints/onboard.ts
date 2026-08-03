import { randomBytes } from 'node:crypto'
import type { Endpoint, Payload } from 'payload'
import { APIError } from 'payload'

import type { Device, Household, Membership, User } from '@/payload-types'

type OnboardArgs = {
  payload: Payload
  user: User
  householdName: string
  req?: Parameters<Payload['create']>[0]['req']
}

type OnboardResult = {
  household: Household
  membership: Membership
  device: Device | null
  created: boolean
}

export async function runOnboard({
  payload,
  user,
  householdName,
  req,
}: OnboardArgs): Promise<OnboardResult> {
  const existing = await payload.find({
    collection: 'memberships',
    where: {
      and: [{ user: { equals: user.id } }, { inviteStatus: { equals: 'accepted' } }],
    },
    depth: 1,
    limit: 1,
    overrideAccess: true,
  })

  const existingMembership = existing.docs[0]
  if (existingMembership) {
    const householdId =
      typeof existingMembership.household === 'string'
        ? existingMembership.household
        : existingMembership.household.id

    const household =
      typeof existingMembership.household === 'object'
        ? existingMembership.household
        : await payload.findByID({
            collection: 'households',
            id: householdId,
            overrideAccess: true,
          })

    const devices = await payload.find({
      collection: 'devices',
      where: { household: { equals: householdId } },
      limit: 1,
      overrideAccess: true,
    })

    return {
      household,
      membership: existingMembership,
      device: devices.docs[0] ?? null,
      created: false,
    }
  }

  const trimmedName = householdName.trim()
  if (!trimmedName) {
    throw new APIError('householdName is required', 400)
  }

  const household = await payload.create({
    collection: 'households',
    data: { name: trimmedName },
    overrideAccess: true,
    req,
  })

  const membership = await payload.create({
    collection: 'memberships',
    data: {
      household: household.id,
      user: user.id,
      role: 'owner',
      inviteStatus: 'accepted',
    },
    overrideAccess: true,
    req,
    context: { skipHouseholdGuard: true },
  })

  const emailLocal = randomBytes(8).toString('hex')
  const device = await payload.create({
    collection: 'devices',
    data: {
      household: household.id,
      name: `${trimmedName} Calendar`,
      uniqueEmail: `${emailLocal}@import.moonlight.local`,
      timezone: 'America/New_York',
    },
    overrideAccess: true,
    req,
    context: { skipHouseholdGuard: true },
  })

  return { household, membership, device, created: true }
}

export const onboardEndpoint: Endpoint = {
  path: '/onboard',
  method: 'post',
  handler: async (req) => {
    if (!req.user) {
      throw new APIError('Unauthorized', 401)
    }

    const body = (await req.json?.()) as { householdName?: string } | undefined

    const result = await runOnboard({
      payload: req.payload,
      user: req.user as User,
      householdName: body?.householdName ?? '',
      req,
    })

    return Response.json(result)
  },
}
