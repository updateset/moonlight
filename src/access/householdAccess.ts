import type { Access, PayloadRequest } from 'payload'

async function householdIdsForUser(req: PayloadRequest): Promise<string[]> {
  if (!req.user) return []

  const { docs } = await req.payload.find({
    collection: 'memberships',
    where: { user: { equals: req.user.id } },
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
  if (ids.length === 0) return false
  return { id: { in: ids } }
}

export const householdContentAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  if (ids.length === 0) return false
  return { household: { in: ids } }
}

export const membershipsAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  if (ids.length === 0) {
    return { user: { equals: req.user.id } }
  }
  return {
    or: [{ user: { equals: req.user.id } }, { household: { in: ids } }],
  }
}
