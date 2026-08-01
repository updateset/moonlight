import type { Access, PayloadRequest, Where } from 'payload'

async function householdIdsForUser(req: PayloadRequest): Promise<string[]> {
  if (!req.user) return []

  const { docs } = await req.payload.find({
    collection: 'memberships',
    where: {
      and: [
        { user: { equals: req.user.id } },
        { inviteStatus: { equals: 'accepted' } },
      ],
    },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })

  return docs.map((m) =>
    typeof m.household === 'string' ? m.household : m.household.id,
  )
}

export const authenticated: Access = ({ req }) => Boolean(req.user)

export const householdsAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  return { id: { in: ids } }
}

export const householdContentAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  return { household: { in: ids } }
}

export const membershipsAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  if (ids.length === 0) {
    return { user: { equals: req.user.id } } as Where
  }
  return {
    or: [{ user: { equals: req.user.id } }, { household: { in: ids } }],
  } as Where
}
