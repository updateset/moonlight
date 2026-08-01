import { mapRewardToDTO } from '@/lib/rewards/rewardWrite'
import type { RewardDTO } from '@/lib/rewards/types'
import type { Membership, User } from '@/payload-types'
import type { Payload } from 'payload'

function relationId(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: string | number }).id)
  }
  return undefined
}

async function verifyProfileInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  profileId: string,
): Promise<{ starBalance: number }> {
  const profile = await payload.findByID({
    collection: 'profiles',
    id: profileId,
    user,
    overrideAccess: false,
  })

  const profileHouseholdId = relationId(profile.household)
  if (profileHouseholdId !== householdId) {
    throw new Error('Profile not found.')
  }

  return {
    starBalance: typeof profile.starBalance === 'number' ? profile.starBalance : 0,
  }
}

export async function redeemRewardForUser(
  payload: Payload,
  user: User,
  householdId: string,
  rewardId: string,
): Promise<{
  starBalance: number
  rewardRemoved: boolean
  reward: RewardDTO | null
}> {
  const reward = await payload.findByID({
    collection: 'rewards',
    id: rewardId,
    user,
    overrideAccess: false,
  })

  const rewardHouseholdId = relationId(reward.household)
  if (rewardHouseholdId !== householdId) {
    throw new Error('Reward not found.')
  }

  const profileId = relationId(reward.profile)
  if (!profileId) {
    throw new Error('Reward profile not found.')
  }

  const { starBalance: currentBalance } = await verifyProfileInHousehold(
    payload,
    user,
    householdId,
    profileId,
  )

  const starCost = reward.starCost
  if (currentBalance < starCost) {
    throw new Error('Insufficient stars to redeem this reward.')
  }

  const newBalance = currentBalance - starCost
  const repeatable = reward.repeatable ?? true

  await payload.create({
    collection: 'star-ledger',
    data: {
      household: householdId,
      profile: profileId,
      delta: -starCost,
      reason: `Redeemed: ${reward.name}`,
      reward: rewardId,
    },
    user,
    overrideAccess: false,
  })

  await payload.update({
    collection: 'profiles',
    id: profileId,
    data: { starBalance: newBalance },
    overrideAccess: true,
  })

  if (!repeatable) {
    await payload.delete({
      collection: 'rewards',
      id: rewardId,
      user,
      overrideAccess: false,
    })

    return {
      starBalance: newBalance,
      rewardRemoved: true,
      reward: null,
    }
  }

  return {
    starBalance: newBalance,
    rewardRemoved: false,
    reward: mapRewardToDTO(reward),
  }
}

export async function adjustStarsForUser(
  payload: Payload,
  user: User,
  householdId: string,
  role: Membership['role'],
  input: {
    profileId: string
    delta: number
    reason: string
  },
): Promise<{ starBalance: number }> {
  if (role !== 'owner') {
    throw new Error('Only owners can adjust stars.')
  }

  const reason = input.reason.trim()
  if (!reason) {
    throw new Error('Reason is required.')
  }

  if (!Number.isInteger(input.delta) || input.delta === 0) {
    throw new Error('Adjustment must be a non-zero integer.')
  }

  const { starBalance: currentBalance } = await verifyProfileInHousehold(
    payload,
    user,
    householdId,
    input.profileId,
  )

  const newBalance = currentBalance + input.delta
  if (newBalance < 0) {
    throw new Error('Star balance cannot go negative.')
  }

  await payload.create({
    collection: 'star-ledger',
    data: {
      household: householdId,
      profile: input.profileId,
      delta: input.delta,
      reason,
    },
    user,
    overrideAccess: false,
  })

  await payload.update({
    collection: 'profiles',
    id: input.profileId,
    data: { starBalance: newBalance },
    overrideAccess: true,
  })

  return { starBalance: newBalance }
}
