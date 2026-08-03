import config from '@/payload.config'
import {
  validateRemoveMembership,
  validateRevokeInvite,
} from '@/lib/auth/membershipGuards'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('membership access actions guards', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('owner can revoke a pending invite in their household', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `revoke-owner-${stamp}@test.com`, password: 'testtest' },
      overrideAccess: true,
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: `Revoke ${stamp}` },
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
        inviteToken: `pending-${stamp}`,
      },
      overrideAccess: true,
    })

    const error = validateRevokeInvite({
      actorRole: 'owner',
      targetMembership: pending,
      activeHouseholdId: household.id,
    })
    expect(error).toBeNull()

    await payload.delete({
      collection: 'memberships',
      id: pending.id,
      user: owner,
      overrideAccess: false,
    })

    const result = await payload.find({
      collection: 'memberships',
      where: { id: { equals: pending.id } },
      user: owner,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(0)
  })

  it('non-owner cannot revoke invites', async () => {
    const stamp = Date.now()
    const household = await payload.create({
      collection: 'households',
      data: { name: `No Revoke ${stamp}` },
      overrideAccess: true,
    })
    const pending = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: `member-pending-${stamp}`,
      },
      overrideAccess: true,
    })

    const error = validateRevokeInvite({
      actorRole: 'member',
      targetMembership: pending,
      activeHouseholdId: household.id,
    })
    expect(error).toBe('Only owners can revoke invites.')
  })

  it('owner cannot remove the last owner', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `last-owner-${stamp}@test.com`, password: 'testtest' },
      overrideAccess: true,
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: `Last Owner ${stamp}` },
      overrideAccess: true,
    })
    const ownerMembership = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: owner.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const error = validateRemoveMembership({
      actorRole: 'owner',
      targetMembership: ownerMembership,
      activeHouseholdId: household.id,
      ownerCount: 1,
    })
    expect(error).toBe('Households need at least one owner.')
  })

  it('owner can remove an accepted member', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `remove-owner-${stamp}@test.com`, password: 'testtest' },
      overrideAccess: true,
    })
    const member = await payload.create({
      collection: 'users',
      data: { email: `remove-member-${stamp}@test.com`, password: 'testtest' },
      overrideAccess: true,
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: `Remove Member ${stamp}` },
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
    const memberMembership = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: member.id,
        role: 'member',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const ownerCount = (
      await payload.find({
        collection: 'memberships',
        where: {
          and: [
            { household: { equals: household.id } },
            { inviteStatus: { equals: 'accepted' } },
            { role: { equals: 'owner' } },
          ],
        },
        user: owner,
        overrideAccess: false,
        limit: 1,
      })
    ).totalDocs

    const error = validateRemoveMembership({
      actorRole: 'owner',
      targetMembership: memberMembership,
      activeHouseholdId: household.id,
      ownerCount,
    })
    expect(error).toBeNull()

    await payload.delete({
      collection: 'memberships',
      id: memberMembership.id,
      user: owner,
      overrideAccess: false,
    })

    const result = await payload.find({
      collection: 'memberships',
      where: { id: { equals: memberMembership.id } },
      user: owner,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(0)
  })

  it('remove member returns not-found when membership is pending', async () => {
    const stamp = Date.now()
    const household = await payload.create({
      collection: 'households',
      data: { name: `Pending Remove ${stamp}` },
      overrideAccess: true,
    })
    const pendingMembership = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: `remove-pending-${stamp}`,
      },
      overrideAccess: true,
    })

    const error = validateRemoveMembership({
      actorRole: 'owner',
      targetMembership: pendingMembership,
      activeHouseholdId: household.id,
      ownerCount: 1,
    })
    expect(error).toBe('Member not found.')
  })
})
