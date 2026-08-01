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
})
