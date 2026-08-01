import { getPayload, type Payload } from 'payload'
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
    })

    const found = await payload.find({
      collection: 'events',
      where: { id: { equals: event.id } },
      user: invitee,
      overrideAccess: false,
    })

    expect(found.docs).toHaveLength(0)
  })
})
