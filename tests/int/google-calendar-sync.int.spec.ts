import config from '@/payload.config'
import { syncGoogleCalendar } from '@/lib/google-calendar/syncCalendar'
import type { GoogleCalendarApi } from '@/lib/google-calendar/client'
import type { Household, Profile, User } from '@/payload-types'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

async function setupHousehold(stamp: number): Promise<{
  user: User
  household: Household
  profile: Profile
}> {
  const user = await payload.create({
    collection: 'users',
    data: { email: `gcal-owner-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const household = await payload.create({
    collection: 'households',
    data: { name: `GCal ${stamp}` },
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
    data: {
      household: household.id,
      name: `Kid ${stamp}`,
      color: '#7aa5d8',
    },
    overrideAccess: true,
    context: { skipHouseholdGuard: true },
  })

  return { user, household, profile }
}

function mockCalendar(items: Array<Record<string, unknown>>, nextSyncToken = 'sync-token-1'): GoogleCalendarApi {
  return {
    events: {
      list: async () => ({
        data: {
          items: items as never,
          nextSyncToken,
        },
      }),
    },
  }
}

describe('syncGoogleCalendar', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('creates synced events from Google and assigns the profile', async () => {
    const stamp = Date.now()
    const { household, profile } = await setupHousehold(stamp)

    const synced = await payload.create({
      collection: 'synced-calendars',
      data: {
        household: household.id,
        provider: 'google',
        label: 'Google test',
        profile: profile.id,
        externalCalendarId: 'primary',
        active: true,
        oauth: {
          accessToken: 'access',
          refreshToken: 'refresh',
          tokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
        },
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    const result = await syncGoogleCalendar(payload, synced.id, {
      getCalendarClient: async () => ({
        calendar: mockCalendar([
          {
            id: `google-evt-${stamp}`,
            summary: 'Soccer',
            start: { dateTime: '2026-09-01T15:00:00.000Z' },
            end: { dateTime: '2026-09-01T16:00:00.000Z' },
            location: 'Field',
          },
        ]),
        accessToken: 'access',
        refreshToken: 'refresh',
        tokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
      }),
    })

    expect(result.created).toBe(1)

    const { docs } = await payload.find({
      collection: 'events',
      where: {
        and: [
          { syncedCalendar: { equals: synced.id } },
          { externalId: { equals: `google-evt-${stamp}` } },
        ],
      },
      depth: 0,
      limit: 5,
      overrideAccess: true,
    })

    expect(docs).toHaveLength(1)
    expect(docs[0].source).toBe('synced')
    expect(docs[0].title).toBe('Soccer')
    expect(docs[0].assignees).toEqual([profile.id])
    expect(docs[0].color).toBe('#7aa5d8')

    const refreshed = await payload.findByID({
      collection: 'synced-calendars',
      id: synced.id,
      overrideAccess: true,
    })
    expect(refreshed.oauth?.syncToken).toBe('sync-token-1')
    expect(refreshed.lastSyncedAt).toBeTruthy()
  })

  it('updates existing and deletes cancelled events', async () => {
    const stamp = Date.now() + 1
    const { household, profile } = await setupHousehold(stamp)

    const synced = await payload.create({
      collection: 'synced-calendars',
      data: {
        household: household.id,
        provider: 'google',
        label: 'Google test 2',
        profile: profile.id,
        externalCalendarId: 'primary',
        active: true,
        oauth: {
          accessToken: 'access',
          refreshToken: 'refresh',
          tokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          syncToken: 'existing-sync',
        },
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    await payload.create({
      collection: 'events',
      data: {
        household: household.id,
        title: 'Old title',
        start: '2026-09-02T10:00:00.000Z',
        source: 'synced',
        externalId: `keep-${stamp}`,
        syncedCalendar: synced.id,
        assignees: [profile.id],
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    await payload.create({
      collection: 'events',
      data: {
        household: household.id,
        title: 'Will cancel',
        start: '2026-09-03T10:00:00.000Z',
        source: 'synced',
        externalId: `cancel-${stamp}`,
        syncedCalendar: synced.id,
        assignees: [profile.id],
      },
      overrideAccess: true,
      context: { skipHouseholdGuard: true },
    })

    const result = await syncGoogleCalendar(payload, synced.id, {
      getCalendarClient: async () => ({
        calendar: mockCalendar([
          {
            id: `keep-${stamp}`,
            summary: 'New title',
            start: { dateTime: '2026-09-02T11:00:00.000Z' },
            end: { dateTime: '2026-09-02T12:00:00.000Z' },
          },
          {
            id: `cancel-${stamp}`,
            status: 'cancelled',
          },
        ]),
        accessToken: 'access',
        refreshToken: 'refresh',
        tokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
      }),
    })

    expect(result.updated).toBe(1)
    expect(result.deleted).toBe(1)

    const kept = await payload.find({
      collection: 'events',
      where: { externalId: { equals: `keep-${stamp}` } },
      limit: 1,
      overrideAccess: true,
    })
    expect(kept.docs[0]?.title).toBe('New title')

    const cancelled = await payload.find({
      collection: 'events',
      where: { externalId: { equals: `cancel-${stamp}` } },
      limit: 1,
      overrideAccess: true,
    })
    expect(cancelled.docs).toHaveLength(0)
  })
})
