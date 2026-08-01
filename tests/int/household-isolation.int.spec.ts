import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('household isolation', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('user B cannot read household A events', async () => {
    const stamp = Date.now()
    const userA = await payload.create({
      collection: 'users',
      data: { email: `a-${stamp}@test.com`, password: 'testtest' },
    })
    const userB = await payload.create({
      collection: 'users',
      data: { email: `b-${stamp}@test.com`, password: 'testtest' },
    })

    const householdA = await payload.create({
      collection: 'households',
      data: { name: 'House A' },
      overrideAccess: true,
    })

    await payload.create({
      collection: 'memberships',
      data: {
        household: householdA.id,
        user: userA.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const event = await payload.create({
      collection: 'events',
      data: {
        household: householdA.id,
        title: 'Secret',
        start: new Date().toISOString(),
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    const found = await payload.find({
      collection: 'events',
      where: { id: { equals: event.id } },
      user: userB,
      overrideAccess: false,
    })

    expect(found.docs).toHaveLength(0)
  })

  it('completing a starred chore credits star ledger', async () => {
    const stamp = Date.now()
    const user = await payload.create({
      collection: 'users',
      data: { email: `c-${stamp}@test.com`, password: 'testtest' },
    })

    const household = await payload.create({
      collection: 'households',
      data: { name: 'Stars' },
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
      data: { household: household.id, name: 'Kid', starBalance: 0 },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    const task = await payload.create({
      collection: 'tasks',
      data: {
        household: household.id,
        kind: 'chore',
        title: 'Clean',
        starValue: 3,
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    await payload.create({
      collection: 'task-completions',
      data: {
        household: household.id,
        task: task.id,
        profile: profile.id,
        date: new Date().toISOString(),
        status: 'complete',
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    const ledger = await payload.find({
      collection: 'star-ledger',
      where: { profile: { equals: profile.id } },
      overrideAccess: true,
    })

    expect(ledger.docs.some((d) => d.delta === 3)).toBe(true)

    const updatedProfile = await payload.findByID({
      collection: 'profiles',
      id: profile.id,
      overrideAccess: true,
    })

    expect(updatedProfile.starBalance).toBe(3)
  })
})
