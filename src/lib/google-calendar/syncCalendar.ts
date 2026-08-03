import type { Payload } from 'payload'

import {
  getAuthorizedCalendarClient,
  householdIdOf,
  listGoogleEvents,
  persistRefreshedTokens,
  profileIdOf,
  type GoogleCalendarApi,
} from '@/lib/google-calendar/client'
import { getGoogleOAuthConfig } from '@/lib/google-calendar/oauth'
import { mapGoogleEvent, toSyncedEventWriteData } from '@/lib/google-calendar/mapGoogleEvent'
import type { Profile, SyncedCalendar } from '@/payload-types'

export type SyncCalendarResult = {
  created: number
  updated: number
  deleted: number
  skipped: number
  fullSync: boolean
}

export type SyncCalendarDeps = {
  getCalendarClient?: (
    synced: SyncedCalendar,
  ) => Promise<{
    calendar: GoogleCalendarApi
    accessToken: string
    refreshToken: string | null
    tokenExpiresAt: string | null
  }>
}

async function findExistingByExternalId(
  payload: Payload,
  syncedCalendarId: string,
  externalId: string,
) {
  const { docs } = await payload.find({
    collection: 'events',
    where: {
      and: [
        { syncedCalendar: { equals: syncedCalendarId } },
        { externalId: { equals: externalId } },
        { source: { equals: 'synced' } },
      ],
    },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

async function deleteSyncedEvent(
  payload: Payload,
  syncedCalendarId: string,
  externalId: string,
): Promise<boolean> {
  const existing = await findExistingByExternalId(payload, syncedCalendarId, externalId)
  if (!existing) return false
  await payload.delete({
    collection: 'events',
    id: existing.id,
    overrideAccess: true,
  })
  return true
}

async function loadProfileColor(payload: Payload, profileId: string): Promise<string | null> {
  const profile = (await payload.findByID({
    collection: 'profiles',
    id: profileId,
    depth: 0,
    overrideAccess: true,
  })) as Profile
  return profile.color ?? null
}

/**
 * Syncs one Google synced-calendar into Events (inbound only).
 */
export async function syncGoogleCalendar(
  payload: Payload,
  syncedCalendarId: string,
  deps: SyncCalendarDeps = {},
): Promise<SyncCalendarResult> {
  const oauthConfig = getGoogleOAuthConfig()
  if (!oauthConfig && !deps.getCalendarClient) {
    throw new Error('Google OAuth is not configured.')
  }

  const synced = (await payload.findByID({
    collection: 'synced-calendars',
    id: syncedCalendarId,
    depth: 0,
    overrideAccess: true,
  })) as SyncedCalendar

  if (synced.provider !== 'google') {
    throw new Error('Not a Google calendar connection.')
  }
  if (!synced.active) {
    throw new Error('Calendar connection is inactive.')
  }

  const householdId = householdIdOf(synced)
  const profileId = profileIdOf(synced)
  const calendarId = synced.externalCalendarId?.trim() || 'primary'

  const ioJob = await payload.create({
    collection: 'io-jobs',
    data: {
      household: householdId,
      kind: 'calendar-sync',
      status: 'running',
      request: { syncedCalendarId, provider: 'google', calendarId },
    },
    overrideAccess: true,
    context: { skipHouseholdGuard: true },
  })

  const result: SyncCalendarResult = {
    created: 0,
    updated: 0,
    deleted: 0,
    skipped: 0,
    fullSync: false,
  }

  try {
    const getClient =
      deps.getCalendarClient ??
      ((doc: SyncedCalendar) => getAuthorizedCalendarClient(doc, oauthConfig!))

    const client = await getClient(synced)
    if (client.accessToken !== synced.oauth?.accessToken) {
      await persistRefreshedTokens(payload, synced.id, client)
    }

    const listed = await listGoogleEvents({
      calendar: client.calendar,
      calendarId,
      syncToken: synced.oauth?.syncToken ?? null,
    })
    result.fullSync = listed.fullSync

    const color = await loadProfileColor(payload, profileId)
    const seenExternalIds = new Set<string>()

    for (const item of listed.items) {
      const mapped = mapGoogleEvent(item)
      if (!mapped) {
        result.skipped += 1
        continue
      }

      seenExternalIds.add(mapped.externalId)

      if (mapped.cancelled) {
        if (await deleteSyncedEvent(payload, synced.id, mapped.externalId)) {
          result.deleted += 1
        } else {
          result.skipped += 1
        }
        continue
      }

      const data = toSyncedEventWriteData({
        mapped,
        householdId,
        syncedCalendarId: synced.id,
        profileId,
        color,
      })

      const existing = await findExistingByExternalId(payload, synced.id, mapped.externalId)
      if (existing) {
        await payload.update({
          collection: 'events',
          id: existing.id,
          data,
          overrideAccess: true,
        })
        result.updated += 1
      } else {
        await payload.create({
          collection: 'events',
          data,
          overrideAccess: true,
          context: { skipHouseholdGuard: true },
        })
        result.created += 1
      }
    }

    // Full sync: remove local synced events no longer present on Google.
    if (listed.fullSync) {
      const { docs: localSynced } = await payload.find({
        collection: 'events',
        where: {
          and: [
            { syncedCalendar: { equals: synced.id } },
            { source: { equals: 'synced' } },
          ],
        },
        depth: 0,
        limit: 1000,
        overrideAccess: true,
      })

      for (const doc of localSynced) {
        if (!doc.externalId || seenExternalIds.has(doc.externalId)) continue
        await payload.delete({
          collection: 'events',
          id: doc.id,
          overrideAccess: true,
        })
        result.deleted += 1
      }
    }

    await payload.update({
      collection: 'synced-calendars',
      id: synced.id,
      data: {
        lastSyncedAt: new Date().toISOString(),
        lastSyncError: null,
        oauth: {
          accessToken: client.accessToken,
          refreshToken: client.refreshToken,
          tokenExpiresAt: client.tokenExpiresAt,
          syncToken: listed.nextSyncToken ?? synced.oauth?.syncToken ?? null,
        },
      },
      overrideAccess: true,
    })

    await payload.update({
      collection: 'io-jobs',
      id: ioJob.id,
      data: {
        status: 'succeeded',
        result,
      },
      overrideAccess: true,
    })

    return result
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google Calendar sync failed.'

    await payload.update({
      collection: 'synced-calendars',
      id: synced.id,
      data: { lastSyncError: message },
      overrideAccess: true,
    })

    await payload.update({
      collection: 'io-jobs',
      id: ioJob.id,
      data: {
        status: 'failed',
        result: { error: message },
      },
      overrideAccess: true,
    })

    throw error
  }
}

export async function syncAllActiveGoogleCalendars(
  payload: Payload,
  deps: SyncCalendarDeps = {},
): Promise<{ synced: number; failed: number }> {
  const { docs } = await payload.find({
    collection: 'synced-calendars',
    where: {
      and: [{ provider: { equals: 'google' } }, { active: { equals: true } }],
    },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })

  let synced = 0
  let failed = 0
  for (const doc of docs) {
    try {
      await syncGoogleCalendar(payload, doc.id, deps)
      synced += 1
    } catch {
      failed += 1
    }
  }
  return { synced, failed }
}
