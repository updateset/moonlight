import { getPayload, type Payload } from 'payload'
import path from 'node:path'
import config from '@/payload.config'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('phase 0 onboard foundations', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('allows pending membership without user', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `owner-pending-${stamp}@test.com`, password: 'testtest' },
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: 'Invite House' },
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

    const pending = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: `tok-${stamp}`,
      },
      overrideAccess: true,
    })

    expect(pending.inviteStatus).toBe('pending')
    expect(pending.user).toBeFalsy()
  })

  it('pending membership does not grant event read access', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `owner-acc-${stamp}@test.com`, password: 'testtest' },
    })
    const invitee = await payload.create({
      collection: 'users',
      data: { email: `invitee-acc-${stamp}@test.com`, password: 'testtest' },
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: 'Pending Access' },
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
        user: invitee.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: `pending-${stamp}`,
      },
      overrideAccess: true,
    })
    const event = await payload.create({
      collection: 'events',
      data: {
        household: household.id,
        title: 'Private',
        start: new Date().toISOString(),
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    const found = await payload.find({
      collection: 'events',
      where: { id: { equals: event.id } },
      user: invitee,
      overrideAccess: false,
    })

    expect(found.docs).toHaveLength(0)
  })

  it('auto-sets household for profile create with sole accepted membership', async () => {
    const stamp = Date.now()
    const user = await payload.create({
      collection: 'users',
      data: { email: `autoset-profile-${stamp}@test.com`, password: 'testtest' },
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: 'Auto Profile House' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: user.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const profile = await payload.create({
      collection: 'profiles',
      // household intentionally omitted to verify auto-set from sole membership
      data: { name: 'Auto Kid' } as { name: string; household: string },
      user,
      overrideAccess: false,
    })

    const profileHouseholdId =
      typeof profile.household === 'string' ? profile.household : profile.household.id

    expect(profileHouseholdId).toBe(household.id)
  })

  it('auto-sets household for media create with sole accepted membership', async () => {
    const stamp = Date.now()
    const user = await payload.create({
      collection: 'users',
      data: { email: `autoset-media-${stamp}@test.com`, password: 'testtest' },
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: 'Auto Media House' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: user.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const media = await payload.create({
      collection: 'media',
      data: { alt: 'test upload' },
      filePath: path.resolve(
        process.cwd(),
        'research/features/17-rewards/screenshots/lp-rewards-hero.png',
      ),
      user,
      overrideAccess: false,
    })

    const mediaHouseholdId =
      typeof media.household === 'string' ? media.household : media.household?.id

    expect(mediaHouseholdId).toBe(household.id)
  })

  it('rejects create when user is not a member of target household', async () => {
    const stamp = Date.now()
    const userA = await payload.create({
      collection: 'users',
      data: { email: `guard-a-${stamp}@test.com`, password: 'testtest' },
    })
    const userB = await payload.create({
      collection: 'users',
      data: { email: `guard-b-${stamp}@test.com`, password: 'testtest' },
    })
    const houseA = await payload.create({
      collection: 'households',
      data: { name: 'A' },
      overrideAccess: true,
    })
    const houseB = await payload.create({
      collection: 'households',
      data: { name: 'B' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: houseA.id,
        user: userA.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: houseB.id,
        user: userB.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    await expect(
      payload.create({
        collection: 'profiles',
        data: { household: houseB.id, name: 'Nope' },
        user: userA,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('onboard creates household, owner membership, and device', async () => {
    const stamp = Date.now()
    const user = await payload.create({
      collection: 'users',
      data: { email: `onboard-${stamp}@test.com`, password: 'testtest' },
    })

    const { runOnboard } = await import('@/endpoints/onboard')
    const result = await runOnboard({
      payload,
      user,
      householdName: `Family ${stamp}`,
    })

    expect(result.household.name).toBe(`Family ${stamp}`)
    expect(result.membership.role).toBe('owner')
    expect(result.membership.inviteStatus).toBe('accepted')
    expect(result.device).not.toBeNull()
    expect(result.device?.household).toBeTruthy()
    expect(result.device?.uniqueEmail).toMatch(/@/)
  })

  it('onboard is idempotent for existing members', async () => {
    const stamp = Date.now()
    const user = await payload.create({
      collection: 'users',
      data: { email: `onboard-idemp-${stamp}@test.com`, password: 'testtest' },
    })
    const { runOnboard } = await import('@/endpoints/onboard')
    const first = await runOnboard({
      payload,
      user,
      householdName: `Once ${stamp}`,
    })
    const second = await runOnboard({
      payload,
      user,
      householdName: `Twice ${stamp}`,
    })
    expect(second.household.id).toBe(first.household.id)
  })

  it('rejects membership create into a household the requester does not own', async () => {
    const stamp = Date.now()
    const userA = await payload.create({
      collection: 'users',
      data: { email: `mem-guard-a-${stamp}@test.com`, password: 'testtest' },
    })
    const userB = await payload.create({
      collection: 'users',
      data: { email: `mem-guard-b-${stamp}@test.com`, password: 'testtest' },
    })
    const { runOnboard } = await import('@/endpoints/onboard')
    const { household: householdA } = await runOnboard({
      payload,
      user: userA,
      householdName: `Owned ${stamp}`,
    })

    await expect(
      payload.create({
        collection: 'memberships',
        data: {
          household: householdA.id,
          user: userB.id,
          role: 'member',
          inviteStatus: 'accepted',
        },
        user: userB,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('accepts invite token by binding user', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `inv-owner-${stamp}@test.com`, password: 'testtest' },
    })
    const invitee = await payload.create({
      collection: 'users',
      data: { email: `inv-join-${stamp}@test.com`, password: 'testtest' },
    })
    const { runOnboard } = await import('@/endpoints/onboard')
    const { household } = await runOnboard({
      payload,
      user: owner,
      householdName: `Invite ${stamp}`,
    })
    const token = `accept-${stamp}`
    const pending = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: token,
      },
      overrideAccess: true,
    })
    const accepted = await payload.update({
      collection: 'memberships',
      id: pending.id,
      data: { user: invitee.id, inviteStatus: 'accepted' },
      overrideAccess: true,
    })
    expect(accepted.inviteStatus).toBe('accepted')
    const eventsVisible = await payload.find({
      collection: 'profiles',
      user: invitee,
      overrideAccess: false,
    })
    // Invitee can query profiles collection (may be empty list but not forbidden).
    expect(eventsVisible).toBeTruthy()
  })
})
