import config from '@/payload.config'
import {
  createEventForUser,
  deleteEventForUser,
  updateEventForUser,
  validateEventWrite,
} from '@/lib/calendar/eventWrite'
import type { Household, User } from '@/payload-types'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

async function setupHousehold(stamp: number): Promise<{ user: User; household: Household }> {
  const user = await payload.create({
    collection: 'users',
    data: { email: `event-owner-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const household = await payload.create({
    collection: 'households',
    data: { name: `Events ${stamp}` },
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

  return { user, household }
}

describe('calendar event write helpers', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('create succeeds and persisted event has source local', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const event = await createEventForUser(payload, user, household.id, {
      title: 'Soccer practice',
      start: '2026-08-15T10:00:00.000Z',
      end: '2026-08-15T11:00:00.000Z',
    })

    expect(event.title).toBe('Soccer practice')

    const doc = await payload.findByID({
      collection: 'events',
      id: event.id,
      user,
      overrideAccess: false,
    })
    expect(doc.source).toBe('local')
  })

  it('rejects empty title', async () => {
    expect(
      validateEventWrite({
        title: '   ',
        start: '2026-08-15T10:00:00.000Z',
      }),
    ).toBe('Event title is required.')

    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    await expect(
      createEventForUser(payload, user, household.id, {
        title: '   ',
        start: '2026-08-15T10:00:00.000Z',
      }),
    ).rejects.toThrow('Event title is required.')
  })

  it('rejects end before start', async () => {
    expect(
      validateEventWrite({
        title: 'Bad range',
        start: '2026-08-15T12:00:00.000Z',
        end: '2026-08-15T10:00:00.000Z',
      }),
    ).toBe('End must be on or after start.')

    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    await expect(
      createEventForUser(payload, user, household.id, {
        title: 'Bad range',
        start: '2026-08-15T12:00:00.000Z',
        end: '2026-08-15T10:00:00.000Z',
      }),
    ).rejects.toThrow('End must be on or after start.')
  })

  it('update changes title', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const created = await createEventForUser(payload, user, household.id, {
      title: 'Original title',
      start: '2026-08-15T10:00:00.000Z',
    })

    const updated = await updateEventForUser(payload, user, household.id, created.id, {
      title: 'Updated title',
      start: '2026-08-15T10:00:00.000Z',
    })

    expect(updated.title).toBe('Updated title')

    const doc = await payload.findByID({
      collection: 'events',
      id: created.id,
      user,
      overrideAccess: false,
    })
    expect(doc.title).toBe('Updated title')
  })

  it('delete removes event', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const created = await createEventForUser(payload, user, household.id, {
      title: 'To delete',
      start: '2026-08-15T10:00:00.000Z',
    })

    await deleteEventForUser(payload, user, household.id, created.id)

    const result = await payload.find({
      collection: 'events',
      where: { id: { equals: created.id } },
      user,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(0)
  })

  it('user from another household cannot update event', async () => {
    const stamp = Date.now()
    const { user: owner, household } = await setupHousehold(stamp)
    const outsider = await payload.create({
      collection: 'users',
      data: { email: `event-outsider-${stamp}@test.com`, password: 'testtest' },
      overrideAccess: true,
    })
    const otherHousehold = await payload.create({
      collection: 'households',
      data: { name: `Other Events ${stamp}` },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: otherHousehold.id,
        user: outsider.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const created = await createEventForUser(payload, owner, household.id, {
      title: 'Household event',
      start: '2026-08-15T10:00:00.000Z',
    })

    await expect(
      updateEventForUser(payload, outsider, otherHousehold.id, created.id, {
        title: 'Hijacked title',
        start: '2026-08-15T10:00:00.000Z',
      }),
    ).rejects.toThrow()

    const doc = await payload.findByID({
      collection: 'events',
      id: created.id,
      user: owner,
      overrideAccess: false,
    })
    expect(doc.title).toBe('Household event')
  })
})
