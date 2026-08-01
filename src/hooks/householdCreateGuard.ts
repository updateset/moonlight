import type { CollectionBeforeChangeHook, PayloadRequest } from 'payload'

function relationId(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: string | number }).id)
  }
  return undefined
}

async function acceptedHouseholdIds(req: PayloadRequest): Promise<string[]> {
  if (!req.user) return []

  const { docs } = await req.payload.find({
    collection: 'memberships',
    where: {
      and: [{ user: { equals: req.user.id } }, { inviteStatus: { equals: 'accepted' } }],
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

export const householdCreateGuard: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== 'create') return data
  if (req.context?.skipHouseholdGuard) return data

  if (!req.user) {
    throw new Error('Authentication required to create household content')
  }

  const ids = await acceptedHouseholdIds(req)
  let householdId = relationId(data?.household)

  if (!householdId && ids.length === 1) {
    householdId = ids[0]
    return { ...data, household: householdId }
  }

  if (!householdId) {
    return data
  }

  if (!ids.includes(householdId)) {
    throw new Error('You are not a member of this household')
  }

  return data
}
