import config from '@/payload.config'
import {
  createRewardForUser,
  mapRewardToDTO,
} from '@/lib/rewards/rewardWrite'
import {
  adjustStarsForUser,
  redeemRewardForUser,
} from '@/lib/rewards/starWrite'
import type { Household, Profile, User } from '@/payload-types'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

async function setupHousehold(stamp: number): Promise<{
  owner: User
  member: User
  household: Household
  profile: Profile
}> {
  const owner = await payload.create({
    collection: 'users',
    data: { email: `rewards-owner-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const member = await payload.create({
    collection: 'users',
    data: { email: `rewards-member-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const household = await payload.create({
    collection: 'households',
    data: { name: `Rewards ${stamp}` },
    overrideAccess: true,
  })
  await payload.create({
    collection: 'memberships',
    data: {
      household: household.id,
      user: owner.id,
      role: 'owner',
      inviteStatus: 'accepted',
    },
    overrideAccess: true,
  })
  await payload.create({
    collection: 'memberships',
    data: {
      household: household.id,
      user: member.id,
      role: 'member',
      inviteStatus: 'accepted',
    },
    overrideAccess: true,
  })
  const profile = await payload.create({
    collection: 'profiles',
    data: { household: household.id, name: 'Kid', starBalance: 0 },
    overrideAccess: true,
    context: { skipHouseholdGuard: true },
  })

  return { owner, member, household, profile }
}

describe('rewards write helpers', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('owner creates reward', async () => {
    const stamp = Date.now()
    const { owner, household, profile } = await setupHousehold(stamp)

    const reward = await createRewardForUser(payload, owner, household.id, 'owner', {
      profileId: profile.id,
      name: 'Ice cream',
      emoji: '🍦',
      starCost: 5,
      repeatable: true,
    })

    expect(reward).toEqual({
      id: reward.id,
      profileId: profile.id,
      name: 'Ice cream',
      emoji: '🍦',
      starCost: 5,
      repeatable: true,
    })

    const doc = await payload.findByID({
      collection: 'rewards',
      id: reward.id,
      user: owner,
      overrideAccess: false,
    })
    expect(mapRewardToDTO(doc)).toEqual(reward)
  })

  it('member cannot create reward', async () => {
    const stamp = Date.now()
    const { member, household, profile } = await setupHousehold(stamp)

    await expect(
      createRewardForUser(payload, member, household.id, 'member', {
        profileId: profile.id,
        name: 'Forbidden',
        starCost: 3,
        repeatable: true,
      }),
    ).rejects.toThrow('Only owners can manage rewards.')
  })

  it('redeem with enough stars decreases balance and creates ledger row', async () => {
    const stamp = Date.now()
    const { owner, member, household, profile } = await setupHousehold(stamp)

    await payload.update({
      collection: 'profiles',
      id: profile.id,
      data: { starBalance: 10 },
      overrideAccess: true,
    })

    const reward = await createRewardForUser(payload, owner, household.id, 'owner', {
      profileId: profile.id,
      name: 'Movie night',
      starCost: 4,
      repeatable: true,
    })

    const result = await redeemRewardForUser(payload, member, household.id, reward.id)

    expect(result.starBalance).toBe(6)
    expect(result.rewardRemoved).toBe(false)
    expect(result.reward?.id).toBe(reward.id)

    const updatedProfile = await payload.findByID({
      collection: 'profiles',
      id: profile.id,
      user: member,
      overrideAccess: false,
    })
    expect(updatedProfile.starBalance).toBe(6)

    const ledger = await payload.find({
      collection: 'star-ledger',
      where: {
        and: [{ reward: { equals: reward.id } }, { profile: { equals: profile.id } }],
      },
      user: member,
      overrideAccess: false,
    })
    expect(ledger.docs).toHaveLength(1)
    expect(ledger.docs[0].delta).toBe(-4)
  })

  it('redeem with insufficient stars throws and leaves balance unchanged', async () => {
    const stamp = Date.now()
    const { owner, member, household, profile } = await setupHousehold(stamp)

    await payload.update({
      collection: 'profiles',
      id: profile.id,
      data: { starBalance: 2 },
      overrideAccess: true,
    })

    const reward = await createRewardForUser(payload, owner, household.id, 'owner', {
      profileId: profile.id,
      name: 'Big prize',
      starCost: 5,
      repeatable: true,
    })

    await expect(
      redeemRewardForUser(payload, member, household.id, reward.id),
    ).rejects.toThrow('Insufficient stars to redeem this reward.')

    const updatedProfile = await payload.findByID({
      collection: 'profiles',
      id: profile.id,
      user: member,
      overrideAccess: false,
    })
    expect(updatedProfile.starBalance).toBe(2)

    const ledger = await payload.find({
      collection: 'star-ledger',
      where: { reward: { equals: reward.id } },
      user: member,
      overrideAccess: false,
    })
    expect(ledger.docs).toHaveLength(0)
  })

  it('one-time redeem deletes the reward', async () => {
    const stamp = Date.now()
    const { owner, member, household, profile } = await setupHousehold(stamp)

    await payload.update({
      collection: 'profiles',
      id: profile.id,
      data: { starBalance: 8 },
      overrideAccess: true,
    })

    const reward = await createRewardForUser(payload, owner, household.id, 'owner', {
      profileId: profile.id,
      name: 'Special treat',
      starCost: 3,
      repeatable: false,
    })

    const result = await redeemRewardForUser(payload, member, household.id, reward.id)

    expect(result.starBalance).toBe(5)
    expect(result.rewardRemoved).toBe(true)
    expect(result.reward).toBeNull()

    const remaining = await payload.find({
      collection: 'rewards',
      where: { id: { equals: reward.id } },
      user: member,
      overrideAccess: false,
    })
    expect(remaining.docs).toHaveLength(0)
  })

  it('member cannot adjust stars; owner adjust works; negative floor enforced', async () => {
    const stamp = Date.now()
    const { owner, member, household, profile } = await setupHousehold(stamp)

    await payload.update({
      collection: 'profiles',
      id: profile.id,
      data: { starBalance: 3 },
      overrideAccess: true,
    })

    await expect(
      adjustStarsForUser(payload, member, household.id, 'member', {
        profileId: profile.id,
        delta: 5,
        reason: 'Bonus',
      }),
    ).rejects.toThrow('Only owners can adjust stars.')

    const granted = await adjustStarsForUser(payload, owner, household.id, 'owner', {
      profileId: profile.id,
      delta: 5,
      reason: 'Great week',
    })
    expect(granted.starBalance).toBe(8)

    await expect(
      adjustStarsForUser(payload, owner, household.id, 'owner', {
        profileId: profile.id,
        delta: -10,
        reason: 'Correction',
      }),
    ).rejects.toThrow('Star balance cannot go negative.')

    const unchanged = await payload.findByID({
      collection: 'profiles',
      id: profile.id,
      user: owner,
      overrideAccess: false,
    })
    expect(unchanged.starBalance).toBe(8)
  })
})
