import type { RewardDTO } from '@/lib/rewards/types'
import type { Membership, Reward, User } from '@/payload-types'
import type { Payload } from 'payload'

export type RewardWriteInput = {
  profileId: string
  name: string
  emoji?: string | null
  starCost: number
  repeatable: boolean
}

function relationId(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: string | number }).id)
  }
  return undefined
}

export function mapRewardToDTO(doc: Reward): RewardDTO {
  const profileId = relationId(doc.profile)
  if (!profileId) {
    throw new Error('Reward profile not found.')
  }

  return {
    id: doc.id,
    profileId,
    name: doc.name,
    emoji: doc.emoji ?? null,
    starCost: doc.starCost,
    repeatable: doc.repeatable ?? true,
  }
}

export function validateRewardWrite(input: RewardWriteInput): string | null {
  const name = input.name.trim()
  if (!name) {
    return 'Reward name is required.'
  }

  if (
    typeof input.starCost !== 'number' ||
    !Number.isFinite(input.starCost) ||
    !Number.isInteger(input.starCost) ||
    input.starCost < 1
  ) {
    return 'Star cost must be a whole number of at least 1.'
  }

  return null
}

function assertValidInput(input: RewardWriteInput): void {
  const error = validateRewardWrite(input)
  if (error) {
    throw new Error(error)
  }
}

function assertOwner(role: Membership['role']): void {
  if (role !== 'owner') {
    throw new Error('Only owners can manage rewards.')
  }
}

async function verifyProfileInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  profileId: string,
): Promise<void> {
  const { docs } = await payload.find({
    collection: 'profiles',
    where: {
      and: [{ household: { equals: householdId } }, { id: { equals: profileId } }],
    },
    limit: 1,
    user,
    overrideAccess: false,
  })

  if (docs.length === 0) {
    throw new Error('Profile not found in this household.')
  }
}

async function loadRewardInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<Reward> {
  const reward = await payload.findByID({
    collection: 'rewards',
    id,
    user,
    overrideAccess: false,
  })

  const rewardHouseholdId = relationId(reward.household)
  if (rewardHouseholdId !== householdId) {
    throw new Error('Reward not found.')
  }

  return reward
}

function buildRewardData(input: RewardWriteInput, householdId: string) {
  return {
    household: householdId,
    profile: input.profileId,
    name: input.name.trim(),
    emoji: input.emoji?.trim() || null,
    starCost: input.starCost,
    repeatable: input.repeatable,
  }
}

export async function createRewardForUser(
  payload: Payload,
  user: User,
  householdId: string,
  role: Membership['role'],
  input: RewardWriteInput,
): Promise<RewardDTO> {
  assertOwner(role)
  assertValidInput(input)
  await verifyProfileInHousehold(payload, user, householdId, input.profileId)

  const doc = await payload.create({
    collection: 'rewards',
    data: buildRewardData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapRewardToDTO(doc)
}

export async function updateRewardForUser(
  payload: Payload,
  user: User,
  householdId: string,
  role: Membership['role'],
  id: string,
  input: RewardWriteInput,
): Promise<RewardDTO> {
  assertOwner(role)
  assertValidInput(input)
  await loadRewardInHousehold(payload, user, householdId, id)
  await verifyProfileInHousehold(payload, user, householdId, input.profileId)

  const doc = await payload.update({
    collection: 'rewards',
    id,
    data: buildRewardData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapRewardToDTO(doc)
}

export async function deleteRewardForUser(
  payload: Payload,
  user: User,
  householdId: string,
  role: Membership['role'],
  id: string,
): Promise<void> {
  assertOwner(role)
  await loadRewardInHousehold(payload, user, householdId, id)

  await payload.delete({
    collection: 'rewards',
    id,
    user,
    overrideAccess: false,
  })
}
