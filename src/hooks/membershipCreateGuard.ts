import type { CollectionBeforeChangeHook, PayloadRequest } from 'payload'

function relationId(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: string | number }).id)
  }
  return undefined
}

async function ownedHouseholdIds(req: PayloadRequest): Promise<string[]> {
  if (!req.user) return []

  const { docs } = await req.payload.find({
    collection: 'memberships',
    where: {
      and: [
        { user: { equals: req.user.id } },
        { inviteStatus: { equals: 'accepted' } },
        { role: { equals: 'owner' } },
      ],
    },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })

  return docs.map((membership) =>
    typeof membership.household === 'string'
      ? membership.household
      : String(membership.household.id),
  )
}

export const membershipCreateGuard: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== 'create') return data
  if (req.context?.skipHouseholdGuard) return data
  // System / local API creates (no authenticated user) are trusted. HTTP creates
  // are already gated to authenticated users by the collection `create` access rule.
  if (!req.user) return data

  const householdId = relationId(data?.household)
  if (!householdId) {
    throw new Error('A household is required to create a membership')
  }

  const ownedIds = await ownedHouseholdIds(req)
  if (!ownedIds.includes(householdId)) {
    throw new Error('Only household owners can create memberships')
  }

  return data
}
